using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Infrastructure.Caching;

/// <summary>
/// Provider response caching (US-672, TRD section 8, ADR-004). Config section
/// <c>ContentIntelligence:Cache</c>, e.g. <c>"Ttl": { "Today": "00:05:00" }</c>.
/// </summary>
public sealed class ProviderCacheOptions
{
    public const string SectionName = "ContentIntelligence:Cache";

    /// <summary>
    /// How long a response counts as fresh, per period. Defaults agreed with Putte on
    /// 2026-11-04: 10 minutes while the period is still filling up (it includes today), an
    /// hour for periods that end yesterday (Last 7/30 days do, US-1144; Last week/month too, US-1381).
    /// Periods missing here use <see cref="DefaultTtl"/>.
    /// </summary>
    public Dictionary<AnalyticsPeriod, TimeSpan> Ttl { get; set; } = new()
    {
        [AnalyticsPeriod.Today] = TimeSpan.FromMinutes(10),
        [AnalyticsPeriod.ThisMonth] = TimeSpan.FromMinutes(10),
        [AnalyticsPeriod.Yesterday] = TimeSpan.FromMinutes(60),
        [AnalyticsPeriod.Last7Days] = TimeSpan.FromMinutes(60),
        [AnalyticsPeriod.Last30Days] = TimeSpan.FromMinutes(60),
        [AnalyticsPeriod.LastWeek] = TimeSpan.FromMinutes(60),
        [AnalyticsPeriod.LastMonth] = TimeSpan.FromMinutes(60),
    };

    public TimeSpan DefaultTtl { get; set; } = TimeSpan.FromMinutes(10);

    /// <summary>
    /// How long after going stale a response may still be served while one background
    /// refresh runs (stale-while-revalidate). After that the next caller waits for the provider.
    /// </summary>
    public TimeSpan StaleFor { get; set; } = TimeSpan.FromHours(1);

    /// <summary>
    /// The most responses kept at once, for all sites together (US-1346). Past it, the least recently
    /// used are dropped and fetched again when asked for. Each is small (a page's figures or a report's
    /// top rows), so the default holds every page of a large site for every period.
    /// </summary>
    public int MaxEntries { get; set; } = 20_000;

    /// <summary>
    /// TTL for earlier comparison windows (US-1145). They are already complete, so they
    /// don't need the short TTL of a period that includes today.
    /// </summary>
    public TimeSpan PreviousWindowTtl { get; set; } = TimeSpan.FromMinutes(60);

    /// <summary>
    /// The TTL for a period. A custom range (US-1211) that ends today or yesterday may still be filling
    /// up, so it gets Today's TTL; an older one is complete and gets <see cref="PreviousWindowTtl"/>.
    /// Without the site's time zone, "today" is the UTC date, with a day's margin either side.
    /// </summary>
    public TimeSpan TtlFor(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, DateOnly? utcToday = null)
    {
        if (window == PeriodWindow.Previous)
            return PreviousWindowTtl;
        if (period.PresetPeriod is { } preset)
            return Ttl.TryGetValue(preset, out var ttl) ? ttl : DefaultTtl;
        var today = utcToday ?? DateOnly.FromDateTime(DateTime.UtcNow);
        return period.To >= today.AddDays(-2) ? TtlFor(AnalyticsPeriod.Today) : PreviousWindowTtl;
    }
}
