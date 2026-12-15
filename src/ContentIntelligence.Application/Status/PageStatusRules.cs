using System.Globalization;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Application.Status;

/// <summary>
/// Turns a page's figures into a <see cref="PageStatus"/> with plain-language reasons
/// (US-1214, ADR-013). Pure: no I/O, no CMS, no clock.
/// Signals: visits against the comparable previous period (US-1145), and the page's bounce and
/// exit rates against the site's. The site's average exit rate is approximated as visits per page
/// view, since every visit exits exactly once and Matomo has no site-wide exit rate.
/// </summary>
public static class PageStatusRules
{
    /// <param name="current">The page in the period; null when the analytics tool has no data for it.</param>
    /// <param name="previous">The page in the comparable earlier window; null when unknown.</param>
    /// <param name="site">The whole site in the period, for the rate comparisons; null when unknown.</param>
    /// <param name="previousShare">
    /// For a period that includes the unfinished current day (US-1353): the share of the earlier window it
    /// has had time to match, e.g. 9.4 of 10 days; the earlier visits are scaled by it. 0 when the period
    /// started today: no visits comparison until the day is over. Null for a finished period.
    /// </param>
    public static PageStatus Evaluate(
        PageAnalytics? current, PageAnalytics? previous, SiteSummary? site, ReportPeriod period, PageStatusOptions options,
        double? previousShare = null)
    {
        var visits = current?.Visits ?? 0;
        var unfinished = previousShare is not null;
        var started = previousShare is not <= 0;
        // The earlier visits to compare with: all of them, or the part the current period has had time to match.
        double? before = previous is null ? null : previous.Visits * (previousShare ?? 1);
        if (visits < options.MinVisits)
        {
            // Too thin to judge, unless it used to have traffic and has lost most of it (US-1215):
            // a page that collapsed is exactly the one that needs attention.
            if (started && before is > 0 && before >= options.MinVisits
                && Trend(visits, before.Value, period, options, unfinished) is { Level: PageStatusLevel.NeedsAttention } collapse)
                return new(PageStatusLevel.NeedsAttention, [collapse]);
            return visits == 0
                ? new(PageStatusLevel.NotEnoughData, [new("no-visits", PageStatusLevel.NotEnoughData, "No visits in this period.")])
                : new(PageStatusLevel.NotEnoughData,
                [
                    new("few-visits", PageStatusLevel.NotEnoughData,
                        $"Only {Count(visits)} in this period: too few to judge (at least {options.MinVisits} needed)."),
                ]);
        }
        if (current is null) // only with MinVisits set to 0
            return new(PageStatusLevel.NotEnoughData, [new("no-visits", PageStatusLevel.NotEnoughData, "No visits in this period.")]);

        var reasons = new List<PageStatusReason>
        {
            !started ? new("no-comparison", PageStatusLevel.Healthy, $"No comparison yet: {NotOver(period)}.")
            : before is null ? new("no-comparison", PageStatusLevel.Healthy, $"No comparison: no figures for {Window(period)}.")
            : before <= 0 ? new("no-comparison", PageStatusLevel.Healthy, $"No comparison: {Window(period)} had no visits.")
            : before < options.MinVisits ? new("no-comparison", PageStatusLevel.Healthy, $"No comparison: {Window(period)} had too few visits.")
            : Trend(current.Visits, before.Value, period, options, unfinished),
        };

        if (site is { Visits: > 0 })
        {
            if (Above("bounce-rate", "Bounce rate", current.BounceRate, site.BounceRate, "the site's",
                    options.BounceAboveSiteWatchPoints, options.BounceAboveSiteAttentionPoints) is { } bounce)
                reasons.Add(bounce);

            if (site.PageViews > 0
                && Above("exit-rate", "Exit rate", current.ExitRate, 100.0 * site.Visits / site.PageViews, "the site average",
                    options.ExitAboveSiteWatchPoints, options.ExitAboveSiteAttentionPoints) is { } exit)
                reasons.Add(exit);
        }

        var ordered = reasons.OrderByDescending(r => Severity(r.Level)).ToList();
        return new(ordered[0].Level, ordered);
    }

    /// <summary>
    /// Visits now against the earlier window's (scaled when the period isn't over), which is above zero
    /// and had enough visits to compare with.
    /// </summary>
    private static PageStatusReason Trend(int visits, double previousVisits, ReportPeriod period, PageStatusOptions options, bool unfinished)
    {
        var change = 100.0 * (visits - previousVisits) / previousVisits;
        var rounded = Math.Round(Math.Abs(change), MidpointRounding.AwayFromZero).ToString(CultureInfo.InvariantCulture);
        var vs = Comparison(period) + (unfinished ? ", allowing for today not being over" : "");
        if (change <= -options.VisitsDropAttentionPercent)
            return new("visits-down", PageStatusLevel.NeedsAttention, $"Visits down {rounded}% {vs}.");
        if (change <= -options.VisitsDropWatchPercent)
            return new("visits-down", PageStatusLevel.Watch, $"Visits down {rounded}% {vs}.");
        if (change >= options.VisitsDropWatchPercent)
            return new("visits-up", PageStatusLevel.Healthy, $"Visits up {rounded}% {vs}.");
        return new("visits-steady", PageStatusLevel.Healthy, $"Visits steady {vs} ({(change < 0 ? "-" : "+")}{rounded}%).");
    }

    /// <summary>Why a period that started today has no visits comparison yet.</summary>
    private static string NotOver(ReportPeriod period) =>
        period.PresetPeriod == AnalyticsPeriod.Today ? "today isn't over" : "the period started today";

    /// <summary>A rate that is <paramref name="watch"/> or more points above the site's; null when it isn't.</summary>
    private static PageStatusReason? Above(
        string code, string name, double page, double site, string siteLabel, double watch, double attention)
    {
        var points = page - site;
        if (points < watch)
            return null;
        var level = points >= attention ? PageStatusLevel.NeedsAttention : PageStatusLevel.Watch;
        return new(code, level,
            $"{name} {Percent(page)} is {Number(points)} points above {siteLabel} {Percent(site)}.");
    }

    /// <summary>The comparable earlier window, as the client's trend notes name it (US-1145).</summary>
    private static string Window(ReportPeriod period) => period.PresetPeriod switch
    {
        null when period.Days == 1 => "the day before",
        null => $"the previous {period.Days} days",
        AnalyticsPeriod.Today => "the same weekday last week",
        AnalyticsPeriod.Yesterday => "the day before",
        AnalyticsPeriod.Last7Days => "the previous 7 days",
        AnalyticsPeriod.Last30Days => "the previous 30 days",
        AnalyticsPeriod.ThisMonth => "the same days last month",
        AnalyticsPeriod.LastWeek => "the week before",
        AnalyticsPeriod.LastMonth => "the month before",
        _ => "the previous period",
    };

    private static string Comparison(ReportPeriod period) => "vs " + Window(period);

    private static int Severity(PageStatusLevel level) => level switch
    {
        PageStatusLevel.NeedsAttention => 2,
        PageStatusLevel.Watch => 1,
        _ => 0,
    };

    private static string Count(int visits) => visits == 1 ? "1 visit" : $"{visits.ToString("N0", CultureInfo.InvariantCulture)} visits";

    private static string Number(double value) => Math.Round(value, 1, MidpointRounding.AwayFromZero).ToString("0.#", CultureInfo.InvariantCulture);

    private static string Percent(double value) => Number(value) + "%";
}
