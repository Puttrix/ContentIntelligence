using ContentIntelligence.Application.Status;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Application.Insights;

/// <summary>One page's figures for a period, the earlier window's, and its status (US-1214, ADR-013).</summary>
public sealed record PageInsight(string Url, PageAnalytics? Current, PageAnalytics? Previous, PageStatus Status);

/// <summary>
/// The pages that need attention or are worth watching, and how many pages were considered.
/// <paramref name="LeftOut"/> of those weren't judged: their day-by-day visits weren't back within the
/// time budget (US-1484).
/// </summary>
public sealed record AttentionList(int Covered, IReadOnlyList<PageInsight> Pages, int LeftOut = 0);

/// <summary>
/// Page figures and status as the dashboard shows them, shared by the dashboard API (ADR-007) and the AI
/// assistant tools (ADR-018), so both give the same figures. Moved out of the API controller (US-1364).
/// </summary>
public static class PageInsights
{
    /// <summary>
    /// Pages whose day-by-day visits the attention list looks up at once. Few: on a busy Matomo each lookup
    /// takes seconds and Matomo serves them about one at a time, so more in parallel only makes every
    /// lookup wait longer (US-1484: 8 at once took 47 s each, one alone 2.7 s).
    /// </summary>
    public const int MaxParallelDailyLookups = 3;

    /// <summary>
    /// One page's figures, the earlier window's (null when it had no data or couldn't be fetched) and its
    /// status. Throws when the current figures can't be fetched; the comparisons are a nice-to-have.
    /// </summary>
    public static async Task<PageInsight> GetPageAsync(IAnalyticsProvider provider, string url, ReportPeriod period, PageStatusOptions options)
    {
        var previousTask = OrNullOnFailure(() => provider.GetPageAnalytics(url, period, PeriodWindow.Previous));
        var siteTask = OrNullOnFailure(() => provider.GetSiteSummary(period));
        var current = await provider.GetPageAnalytics(url, period);
        var previous = await previousTask;
        var status = await EvaluateAsync(provider, url, current, previous, await siteTask, period, options,
            await PreviousShareAsync(provider, period));
        return new PageInsight(current?.Url ?? url, current, previous, status);
    }

    /// <summary>
    /// The site's top <paramref name="count"/> pages now and before, judged, with those that need attention
    /// first and then those to watch, by visits. Throws when this period's pages can't be fetched.
    /// Day-by-day lookups get <see cref="PageStatusOptions.AttentionDailyLookupSeconds"/> (US-1484).
    /// </summary>
    public static Task<AttentionList> GetAttentionAsync(IAnalyticsProvider provider, ReportPeriod period, int count, PageStatusOptions options) =>
        GetAttentionAsync(provider, period, count, options, TimeSpan.FromSeconds(Math.Max(0, options.AttentionDailyLookupSeconds)));

    /// <summary>
    /// As above, with the day-by-day lookups' time budget given. Earlier top pages that this period's report
    /// folds away need their day-by-day visits (see EvaluateAsync); those with the most visits before are
    /// looked up first. A page whose lookup hasn't started or finished when the budget runs out isn't judged
    /// and is counted in <see cref="AttentionList.LeftOut"/>; a lookup already running is left to finish,
    /// so the cache has it for the next load.
    /// </summary>
    public static async Task<AttentionList> GetAttentionAsync(IAnalyticsProvider provider, ReportPeriod period, int count, PageStatusOptions options, TimeSpan dailyLookupBudget)
    {
        var previousTask = OrNullOnFailure(() => provider.GetPages(period, PeriodWindow.Previous, count));
        var siteTask = OrNullOnFailure(() => provider.GetSiteSummary(period));
        var share = await PreviousShareAsync(provider, period);
        var current = await provider.GetPages(period, PeriodWindow.Current);
        var previous = (await previousTask ?? []).ToDictionary(page => page.Url);
        var siteSummary = await siteTask;

        var paths = current.Take(count).Select(page => page.Url).Concat(previous.Keys).Distinct().ToList();
        var byPath = current.ToDictionary(page => page.Url);

        // Not disposed: a lookup still running after the budget releases its place when it finishes.
        var slots = new SemaphoreSlim(MaxParallelDailyLookups);
        using var budget = new CancellationTokenSource(dailyLookupBudget);
        var budgetOver = Task.Delay(Timeout.Infinite, budget.Token).ContinueWith(_ => { }, TaskScheduler.Default);
        async Task<(bool Done, PageAnalytics? Now)> LookUpAsync(string path)
        {
            try
            {
                await slots.WaitAsync(budget.Token);
            }
            catch (OperationCanceledException)
            {
                return (false, null);
            }
            var fetch = DailyFallbackAsync(provider, path, previous[path], period, options);
            _ = fetch.ContinueWith(_ => slots.Release(), TaskScheduler.Default);
            return await Task.WhenAny(fetch, budgetOver) == fetch ? (true, await fetch) : (false, null);
        }
        // Only pages that had enough visits before to judge a drop are looked up (DailyFallbackAsync).
        var lookups = paths
            .Where(path => !byPath.ContainsKey(path) && previous.TryGetValue(path, out var before) && before.Visits >= options.MinVisits)
            .OrderByDescending(path => previous[path].Visits)
            .ToDictionary(path => path, LookUpAsync);
        await Task.WhenAll(lookups.Values);
        budget.Cancel();

        var judged = new List<PageInsight>();
        var leftOut = 0;
        foreach (var path in paths)
        {
            var (now, before) = (byPath.GetValueOrDefault(path), previous.GetValueOrDefault(path));
            var fromDays = false;
            if (lookups.TryGetValue(path, out var lookup))
            {
                var (done, days) = await lookup;
                if (!done)
                {
                    leftOut++;
                    continue;
                }
                now = days;
                fromDays = days is not null;
            }
            // Day-by-day figures have no bounce or exit rate, so only the trend is judged for them.
            var status = PageStatusRules.Evaluate(now, before, fromDays ? null : siteSummary, period, options, share);
            judged.Add(new PageInsight(path, now, before, status));
        }
        var flagged = judged
            .Where(page => page.Status.Level is PageStatusLevel.NeedsAttention or PageStatusLevel.Watch)
            .OrderByDescending(page => page.Status.Level == PageStatusLevel.NeedsAttention)
            .ThenByDescending(page => Math.Max(page.Current?.Visits ?? 0, page.Previous?.Visits ?? 0))
            .ToList();
        return new AttentionList(paths.Count, flagged, leftOut);
    }

    /// <summary>
    /// Judges a page (US-1214). Matomo folds low-traffic pages into "Others" rows in range reports, so a
    /// page with no row may still have had visits: when it had enough before to judge a drop, its
    /// day-by-day visits (as in the chart, US-1148) give the real number instead of "down 100%".
    /// </summary>
    private static async Task<PageStatus> EvaluateAsync(
        IAnalyticsProvider provider,
        string url, PageAnalytics? page, PageAnalytics? previous, SiteSummary? site, ReportPeriod period, PageStatusOptions options,
        double? previousShare)
    {
        var fromDays = false;
        if (page is null && previous is not null)
        {
            page = await DailyFallbackAsync(provider, url, previous, period, options);
            fromDays = page is not null;
        }
        // Day-by-day figures have no bounce or exit rate, so only the trend is judged for them.
        return PageStatusRules.Evaluate(page, previous, fromDays ? null : site, period, options, previousShare);
    }

    /// <summary>
    /// For a period that includes the site's unfinished today (US-1353, review C2): the share of the earlier
    /// window it has had time to match (full days plus the part of today gone, over the period's days),
    /// or 0 when it started today. Null for a finished period, or when the site's clock can't be read.
    /// Last 7/30 days and Yesterday end yesterday, so they are always finished.
    /// </summary>
    public static async Task<double?> PreviousShareAsync(IAnalyticsProvider provider, ReportPeriod period)
    {
        if (period.PresetPeriod is not (null or AnalyticsPeriod.Today or AnalyticsPeriod.ThisMonth))
            return null;
        DateTime now;
        try
        {
            now = await provider.GetSiteNow();
        }
        catch (Exception)
        {
            return null; // as before US-1353: compared with the whole earlier window
        }
        var today = DateOnly.FromDateTime(now);
        var (from, to) = period.PresetPeriod switch
        {
            AnalyticsPeriod.Today => (today, today),
            AnalyticsPeriod.ThisMonth => (new DateOnly(today.Year, today.Month, 1), today),
            _ => (period.From, period.To),
        };
        if (to < today)
            return null;
        if (from >= today)
            return 0;
        var days = to.DayNumber - from.DayNumber + 1;
        return (today.DayNumber - from.DayNumber + now.TimeOfDay.TotalDays) / days;
    }

    /// <summary>
    /// The page's visits and page views summed day by day (rates unknown, left at 0), when it had
    /// enough visits before for a drop to matter; null when it had none.
    /// </summary>
    private static async Task<PageAnalytics?> DailyFallbackAsync(IAnalyticsProvider provider, string url, PageAnalytics previous, ReportPeriod period, PageStatusOptions options)
    {
        if (previous.Visits < options.MinVisits)
            return null;
        var days = await OrNullOnFailure(() => provider.GetPageVisitsOverTime(url, period));
        var visits = days?.Points.Sum(p => p.Visits) ?? 0;
        return visits == 0
            ? null
            : new PageAnalytics(url, PageViews: days!.Points.Sum(p => p.PageViews), Visits: visits,
                BounceRate: 0, AvgTimeOnPageSeconds: 0, ExitRate: 0);
    }

    /// <summary>The comparison is a nice-to-have: if it fails, the current figures still go out.</summary>
    public static async Task<T?> OrNullOnFailure<T>(Func<Task<T>> fetch)
    {
        try
        {
            return await fetch();
        }
        catch (Exception)
        {
            return default;
        }
    }
}
