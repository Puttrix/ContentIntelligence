using System.Collections.Concurrent;
using ContentIntelligence.Application.Insights;
using ContentIntelligence.Application.Status;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Application.Tests;

/// <summary>US-1484: the attention list's day-by-day lookups run against a time budget.</summary>
public class PageInsightsAttentionTests
{
    private static PageAnalytics Page(string url, int visits) => new(url, visits * 2, visits, 30, 60, 20);

    /// <summary>
    /// This period lists /now; the earlier window also had /a../e (100..60 visits) and /tiny (5), which this
    /// period's report folds away. Day-by-day lookups wait for <paramref name="release"/> when given.
    /// </summary>
    private sealed class Provider(Task? release = null) : IAnalyticsProvider
    {
        public ConcurrentQueue<string> Lookups { get; } = new();

        public Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null) =>
            Task.FromResult<IReadOnlyList<PageAnalytics>>(window == PeriodWindow.Current
                ? [Page("/now", 100)]
                : [Page("/now", 100), Page("/c", 80), Page("/a", 100), Page("/e", 60), Page("/b", 90), Page("/d", 70), Page("/tiny", 5)]);

        public Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            Task.FromResult(new SiteSummary(1000, 2000, null, 30, 60, 0));

        public async Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period)
        {
            Lookups.Enqueue(url);
            if (release is not null)
                await release;
            // A third of the earlier visits: needs attention.
            var visits = url switch { "/a" => 33, "/b" => 30, "/c" => 26, "/d" => 23, _ => 20 };
            return new VisitsOverTime(TimeInterval.Day, [new VisitsPoint(new DateTime(2026, 11, 1), visits, visits * 2)]);
        }

        public Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period) => throw new NotSupportedException();
        public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count) => throw new NotSupportedException();
        public Task<int> GetLiveVisitorCount() => throw new NotSupportedException();
    }

    private static readonly ReportPeriod LastMonth = ReportPeriod.Preset(AnalyticsPeriod.LastMonth);

    [Fact]
    public async Task Within_the_budget_every_folded_away_page_is_judged_on_its_day_by_day_visits()
    {
        var list = await PageInsights.GetAttentionAsync(new Provider(), LastMonth, 50, new PageStatusOptions(), TimeSpan.FromSeconds(30));

        Assert.Equal(7, list.Covered);
        Assert.Equal(0, list.LeftOut);
        // /tiny had too few visits before to judge (Not enough data), so it isn't listed either way.
        Assert.Equal(["/a", "/b", "/c", "/d", "/e"], list.Pages.Select(p => p.Url).OrderBy(u => u));
        Assert.Equal(33, list.Pages.Single(p => p.Url == "/a").Current!.Visits);
    }

    [Fact]
    public async Task Pages_with_the_most_visits_before_are_looked_up_first()
    {
        var provider = new Provider();
        await PageInsights.GetAttentionAsync(provider, LastMonth, 50, new PageStatusOptions(), TimeSpan.FromSeconds(30));

        // The first lookups start in order of earlier visits; later ones start as places free up, which happens on
        // other threads, so only their set is fixed. /tiny had fewer than MinVisits visits before: no lookup.
        Assert.Equal(["/a", "/b", "/c"], provider.Lookups.Take(PageInsights.MaxParallelDailyLookups));
        Assert.Equal(["/a", "/b", "/c", "/d", "/e"], provider.Lookups.Order());
    }

    [Fact]
    public async Task When_the_budget_runs_out_the_pages_not_looked_up_are_left_out_and_counted()
    {
        var never = new TaskCompletionSource();
        var provider = new Provider(never.Task);
        var started = DateTime.UtcNow;

        var list = await PageInsights.GetAttentionAsync(provider, LastMonth, 50, new PageStatusOptions(), TimeSpan.FromMilliseconds(200));

        Assert.True(DateTime.UtcNow - started < TimeSpan.FromSeconds(5), "the list doesn't wait past its budget");
        Assert.Equal(7, list.Covered);
        Assert.Equal(5, list.LeftOut);
        // Only as many lookups started as run at once; the rest never did.
        Assert.Equal(PageInsights.MaxParallelDailyLookups, provider.Lookups.Count);
        // /now and /tiny are still judged on their monthly figures (neither is flagged); the rest aren't listed.
        Assert.Empty(list.Pages);
        never.SetResult();
    }

    [Fact]
    public async Task A_zero_budget_skips_the_lookups()
    {
        var provider = new Provider();
        var list = await PageInsights.GetAttentionAsync(provider, LastMonth, 50, new PageStatusOptions { AttentionDailyLookupSeconds = 0 });

        Assert.Empty(provider.Lookups);
        Assert.Equal(5, list.LeftOut);
    }

    [Fact]
    public void The_default_budget_is_20_seconds() => Assert.Equal(20, new PageStatusOptions().AttentionDailyLookupSeconds);
}
