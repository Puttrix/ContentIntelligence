using System.Collections.Concurrent;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Infrastructure.Caching;

/// <summary>
/// In-memory cache for provider responses with stale-while-revalidate (US-672, ADR-004).
/// Singleton: shared by every request, so one Matomo call serves all editors for a while.
/// <list type="bullet">
/// <item>Fresh (younger than the TTL): served from the cache.</item>
/// <item>Stale (up to <see cref="ProviderCacheOptions.StaleFor"/> past the TTL): served from the
/// cache while one background refresh runs; a failed refresh keeps the old value.</item>
/// <item>Missing or older: the caller waits for the provider. Failures are never cached.</item>
/// </list>
/// The entries live in a memory cache of its own, capped at <see cref="ProviderCacheOptions.MaxEntries"/>
/// (US-1346, review S1): the host's shared <see cref="IMemoryCache"/> can't take a size limit without
/// breaking the CMS's own entries, which have no size.
/// </summary>
public sealed class ProviderResponseCache(
    IOptions<ProviderCacheOptions> options,
    TimeProvider time,
    ILogger<ProviderResponseCache> logger) : IDisposable
{
    private sealed record Entry(object? Value, DateTimeOffset FreshUntil, DateTimeOffset StaleUntil);

    private readonly MemoryCache cache = new(new MemoryCacheOptions
    {
        SizeLimit = Math.Max(1, options.Value.MaxEntries),
        // When full, drop a quarter (oldest and least used first) rather than refuse every new entry.
        CompactionPercentage = 0.25,
    });

    /// <summary>How many responses the cache holds now (for tests and diagnostics).</summary>
    internal int Count => cache.Count;

    public void Dispose() => cache.Dispose();

    private readonly ConcurrentDictionary<string, Task> _refreshing = new();

    public async Task<T> GetOrFetchAsync<T>(string key, TimeSpan ttl, Func<Task<T>> fetch)
    {
        var now = time.GetUtcNow();
        if (cache.TryGetValue(key, out Entry? entry) && entry is not null && now < entry.StaleUntil)
        {
            if (now >= entry.FreshUntil)
                StartRefresh(key, ttl, fetch);
            return (T)entry.Value!;
        }

        var value = await fetch();
        Store(key, ttl, value);
        return value;
    }

    /// <summary>The background refresh running for <paramref name="key"/>, if any (for tests).</summary>
    internal Task? RefreshFor(string key) => _refreshing.TryGetValue(key, out var task) ? task : null;

    private void StartRefresh<T>(string key, TimeSpan ttl, Func<Task<T>> fetch)
    {
        // One refresh per key at a time; everyone else keeps getting the stale value.
        if (_refreshing.ContainsKey(key))
            return;

        var refresh = new Task<Task>(async () =>
        {
            try
            {
                Store(key, ttl, await fetch());
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Background refresh of {CacheKey} failed; serving the stale value", key);
            }
            finally
            {
                _refreshing.TryRemove(key, out _);
            }
        });
        if (_refreshing.TryAdd(key, refresh.Unwrap()))
            refresh.Start(TaskScheduler.Default);
    }

    private void Store<T>(string key, TimeSpan ttl, T value)
    {
        var now = time.GetUtcNow();
        var staleFor = options.Value.StaleFor;
        cache.Set(key, new Entry(value, now + ttl, now + ttl + staleFor),
            new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = ttl + staleFor, Size = 1 });
    }
}
