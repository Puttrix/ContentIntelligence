using System.Collections.Concurrent;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Cms.Optimizely.Mark;

/// <summary>Settings for the Mark tools, section <c>ContentIntelligence:Mark</c> (US-1372).</summary>
public sealed class MarkToolOptions
{
    public const string SectionName = "ContentIntelligence:Mark";

    /// <summary>
    /// Tool calls one editor may make in a minute; more get a short "try again" answer and no Matomo requests.
    /// A Mark question usually takes 1–4 calls. 0 or less turns the limit off.
    /// </summary>
    public int CallsPerMinute { get; set; } = 60;
}

/// <summary>
/// Limits each editor's tool calls per minute (US-1372), to protect Matomo from a chat that loops on tools.
/// A sliding one-minute window per user, in memory: each CMS instance counts its own calls.
/// </summary>
public sealed class MarkCallLimit(IOptions<MarkToolOptions> options, TimeProvider time)
{
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(1);
    private const int PruneAbove = 1000;
    private readonly ConcurrentDictionary<string, Queue<DateTimeOffset>> calls = new(StringComparer.Ordinal);

    /// <summary>Counts a call by <paramref name="user"/>; false, with when to try again, if they're over the limit.</summary>
    public bool TryCall(string user, out TimeSpan retryAfter)
    {
        retryAfter = TimeSpan.Zero;
        var limit = options.Value.CallsPerMinute;
        if (limit <= 0)
            return true;
        var now = time.GetUtcNow();
        if (calls.Count > PruneAbove)
            Prune(now);
        var times = calls.GetOrAdd(user, _ => new Queue<DateTimeOffset>());
        lock (times)
        {
            while (times.Count > 0 && now - times.Peek() >= Window)
                times.Dequeue();
            if (times.Count >= limit)
            {
                retryAfter = times.Peek() + Window - now;
                return false;
            }
            times.Enqueue(now);
            return true;
        }
    }

    private void Prune(DateTimeOffset now)
    {
        foreach (var (user, times) in calls)
        {
            lock (times)
            {
                if (times.Count == 0 || now - times.Last() >= Window)
                    calls.TryRemove(user, out _);
            }
        }
    }
}
