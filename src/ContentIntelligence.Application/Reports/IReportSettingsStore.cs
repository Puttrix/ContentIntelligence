namespace ContentIntelligence.Application.Reports;

/// <summary>
/// Stores the settings screen's per-site visibility overrides (ADR-017, US-1314/US-1315): section or
/// report id to shown (true) or hidden (false). Each CMS adapter implements it with its built-in store
/// (Umbraco's key-value store, Optimizely's Dynamic Data Store). One set per site, for every user.
/// </summary>
public interface IReportSettingsStore
{
    /// <summary>The site's overrides; empty when none are saved.</summary>
    Task<IReadOnlyDictionary<string, bool>> GetAsync(string siteKey, CancellationToken cancellationToken = default);

    /// <summary>Replaces the site's overrides. An empty set removes them (back to the defaults).</summary>
    Task SaveAsync(string siteKey, IReadOnlyDictionary<string, bool> overrides, CancellationToken cancellationToken = default);
}

/// <summary>
/// Shared JSON form of the overrides for stores that keep a string per site, and a small cache in front
/// of a store (ADR-017): reads are served from memory for <see cref="CacheFor"/>, and a save on this
/// server replaces the cached value at once. The time limit lets a save on another server of a
/// load-balanced site take effect here too.
/// </summary>
public abstract class CachedReportSettingsStore : IReportSettingsStore
{
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, (IReadOnlyDictionary<string, bool> Value, DateTimeOffset Until)> _cache =
        new(StringComparer.OrdinalIgnoreCase);

    /// <summary>How long a site's overrides are served from memory.</summary>
    public static readonly TimeSpan CacheFor = TimeSpan.FromMinutes(1);

    /// <summary>The most ids a site's overrides may hold, so a client can't fill the store.</summary>
    public const int MaxOverrides = 500;

    public async Task<IReadOnlyDictionary<string, bool>> GetAsync(string siteKey, CancellationToken cancellationToken = default)
    {
        if (_cache.TryGetValue(siteKey, out var cached) && cached.Until > DateTimeOffset.UtcNow)
            return cached.Value;
        var json = await ReadAsync(Key(siteKey), cancellationToken);
        var overrides = Parse(json);
        _cache[siteKey] = (overrides, DateTimeOffset.UtcNow + CacheFor);
        return overrides;
    }

    public async Task SaveAsync(string siteKey, IReadOnlyDictionary<string, bool> overrides, CancellationToken cancellationToken = default)
    {
        if (overrides.Count > MaxOverrides)
            throw new ArgumentException($"At most {MaxOverrides} sections and reports can be set.", nameof(overrides));
        // Ids are case-insensitive: two that differ only in case (or surrounding spaces) are one, the last wins (US-1347).
        var clean = new Dictionary<string, bool>(StringComparer.OrdinalIgnoreCase);
        foreach (var (id, shown) in overrides)
            if (!string.IsNullOrWhiteSpace(id) && id.Length <= 300)
                clean[id.Trim()] = shown;
        await WriteAsync(Key(siteKey), clean.Count == 0 ? null : System.Text.Json.JsonSerializer.Serialize(clean), cancellationToken);
        _cache[siteKey] = (clean, DateTimeOffset.UtcNow + CacheFor);
    }

    /// <summary>The storage key of a site's overrides.</summary>
    public static string Key(string siteKey) => $"ContentIntelligence.Reports.{siteKey}";

    /// <summary>Reads the stored JSON; null when there is none.</summary>
    protected abstract Task<string?> ReadAsync(string key, CancellationToken cancellationToken);

    /// <summary>Writes the JSON, or removes the value when <paramref name="json"/> is null.</summary>
    protected abstract Task WriteAsync(string key, string? json, CancellationToken cancellationToken);

    public static IReadOnlyDictionary<string, bool> Parse(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
            return new Dictionary<string, bool>();
        try
        {
            return System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, bool>>(json) is { } parsed
                ? new Dictionary<string, bool>(parsed, StringComparer.OrdinalIgnoreCase)
                : new Dictionary<string, bool>();
        }
        catch (System.Text.Json.JsonException)
        {
            // A damaged value must not break the dashboard: fall back to the defaults.
            return new Dictionary<string, bool>();
        }
    }
}

/// <summary>Keeps overrides in memory only (tests, and hosts without a CMS store): lost on restart.</summary>
public sealed class InMemoryReportSettingsStore : CachedReportSettingsStore
{
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, string> _values = new();

    protected override Task<string?> ReadAsync(string key, CancellationToken cancellationToken) =>
        Task.FromResult(_values.TryGetValue(key, out var json) ? json : null);

    protected override Task WriteAsync(string key, string? json, CancellationToken cancellationToken)
    {
        if (json is null)
            _values.TryRemove(key, out _);
        else
            _values[key] = json;
        return Task.CompletedTask;
    }
}
