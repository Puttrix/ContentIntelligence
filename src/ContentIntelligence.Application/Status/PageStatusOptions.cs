namespace ContentIntelligence.Application.Status;

/// <summary>
/// Thresholds for <see cref="PageStatusRules"/> (US-1214), from the <c>ContentIntelligence:PageStatus</c>
/// config section. The defaults are a starting point, not a standard: sites differ, so tune them.
/// </summary>
public sealed class PageStatusOptions
{
    public const string SectionName = "ContentIntelligence:PageStatus";

    /// <summary>Below this many visits in the period the status is NotEnoughData.</summary>
    public int MinVisits { get; set; } = 20;

    /// <summary>A drop in visits (percent) against the previous period that makes the page Watch.</summary>
    public double VisitsDropWatchPercent { get; set; } = 15;

    /// <summary>A drop in visits (percent) against the previous period that makes the page NeedsAttention.</summary>
    public double VisitsDropAttentionPercent { get; set; } = 30;

    /// <summary>Percentage points above the site's bounce rate that make the page Watch.</summary>
    public double BounceAboveSiteWatchPoints { get; set; } = 10;

    /// <summary>Percentage points above the site's bounce rate that make the page NeedsAttention.</summary>
    public double BounceAboveSiteAttentionPoints { get; set; } = 20;

    /// <summary>Percentage points above the site's average exit rate that make the page Watch.</summary>
    public double ExitAboveSiteWatchPoints { get; set; } = 15;

    /// <summary>Percentage points above the site's average exit rate that make the page NeedsAttention.</summary>
    public double ExitAboveSiteAttentionPoints { get; set; } = 30;

    /// <summary>
    /// How many of the most visited pages the "needs attention" list judges (US-1215), from the
    /// period and from the earlier window each. Capped at <see cref="MaxAttentionPages"/>.
    /// </summary>
    public int AttentionPages { get; set; } = 50;

    public const int MaxAttentionPages = 200;

    /// <summary>
    /// Seconds the "needs attention" list waits for day-by-day visits of earlier top pages that this
    /// period's report folds into "Others" (US-1484). Pages not looked up in time aren't judged, and the
    /// list says how many. 0 skips the lookups.
    /// </summary>
    public int AttentionDailyLookupSeconds { get; set; } = 20;
}
