using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core.Tests;

/// <summary>
/// US-667 acceptance criterion: each provider interface can be implemented
/// in test code with no CMS or HTTP dependency. These fakes only ever
/// reference System types and ContentIntelligence.Core.Models - proving the
/// contracts themselves don't drag in any infrastructure.
/// </summary>
public class ProviderContractsAreMockableTests
{
    private sealed class FakeAnalyticsProvider : IAnalyticsProvider
    {
        public Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            Task.FromResult<PageAnalytics?>(new PageAnalytics(url, PageViews: 12, Visits: 9, BounceRate: 30, AvgTimeOnPageSeconds: 45, ExitRate: 20));

        public Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            Task.FromResult(new SiteSummary(
                Visits: 10, PageViews: 30, UniqueVisitors: 8,
                BounceRate: 25.0, AvgTimeOnSiteSeconds: 120, GoalsConverted: 2));

        public Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count) =>
            Task.FromResult<IReadOnlyList<PageTrafficSummary>>(
                [new PageTrafficSummary("/home", PageViews: 300, UniqueVisitors: 150, BounceRate: 25.0)]);

        public Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null) =>
            Task.FromResult<IReadOnlyList<PageAnalytics>>(
                [new PageAnalytics("/home", PageViews: 300, Visits: 200, BounceRate: 25, AvgTimeOnPageSeconds: 60, ExitRate: 30)]);

        public Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            Task.FromResult(new GoalsReport(3, 1.5, 0, [new GoalConversions("1", "Contact form", 3, 1.5, 0)], true));

        public Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            Task.FromResult(GoalsReport.None);

        public Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
            Task.FromResult(new EventsReport(5, [new EventCount("Form", "Submit", 5, 4, 0)], [new EventNameCount("Contact", 5)]));

        public Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) => Task.FromResult(AudienceReport.None);

        public Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5) => Task.FromResult(AudienceReport.None);

        public Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5) => Task.FromResult<PageFlow?>(null);

        public Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
            Task.FromResult(SiteSearchReport.Disabled);

        public Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
            Task.FromResult(EventsReport.None);

        public Task<int> GetLiveVisitorCount() => Task.FromResult(7);

        public Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period) =>
            Task.FromResult(new VisitsOverTime(TimeInterval.Hour, [new VisitsPoint(new DateTime(2026, 11, 5, 9, 0, 0), Visits: 4, PageViews: 9)]));

        public Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period) =>
            Task.FromResult(new VisitsOverTime(TimeInterval.Day, [new VisitsPoint(new DateTime(2026, 11, 4), Visits: 2, PageViews: 3)]));

        public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5) =>
            Task.FromResult(new TrafficSources([new ChannelVisits(TrafficChannel.Search, 5)], [new ReferrerVisits("medium.com", 2)], []));

        public Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5) =>
            Task.FromResult(TrafficSources.Empty);
    }

    private sealed class FakeSeoProvider : ISeoProvider
    {
        public Task<SeoReport> Analyze(Guid contentId) =>
            Task.FromResult(new SeoReport(contentId));
    }

    private sealed class FakeAccessibilityProvider : IAccessibilityProvider
    {
        public Task<AccessibilityReport> Analyze(Guid contentId) =>
            Task.FromResult(new AccessibilityReport(contentId));
    }

    private sealed class FakeAiProvider : IAiProvider
    {
        public Task<AiInsights> GenerateInsights(PageReport report) =>
            Task.FromResult(new AiInsights($"Insights for {report.ContentId}"));
    }

    [Fact]
    public async Task IAnalyticsProvider_can_be_implemented_without_infrastructure()
    {
        IAnalyticsProvider provider = new FakeAnalyticsProvider();

        var result = await provider.GetPageAnalytics("/about/", AnalyticsPeriod.Today);

        Assert.Equal("/about/", result?.Url);
    }

    [Fact]
    public async Task IAnalyticsProvider_GetSiteSummary_can_be_implemented_without_infrastructure()
    {
        IAnalyticsProvider provider = new FakeAnalyticsProvider();

        var result = await provider.GetSiteSummary(AnalyticsPeriod.Today);

        Assert.Equal(10, result.Visits);
        Assert.Equal(30, result.PageViews);
        Assert.Equal(8, result.UniqueVisitors);
        Assert.Equal(25.0, result.BounceRate);
        Assert.Equal(120, result.AvgTimeOnSiteSeconds);
        Assert.Equal(2, result.GoalsConverted);
    }

    [Fact]
    public async Task IAnalyticsProvider_GetTopPages_can_be_implemented_without_infrastructure()
    {
        IAnalyticsProvider provider = new FakeAnalyticsProvider();

        var result = await provider.GetTopPages(AnalyticsPeriod.Today, 10);

        var page = Assert.Single(result);
        Assert.Equal("/home", page.Url);
        Assert.Equal(300, page.PageViews);
    }

    [Fact]
    public async Task IAnalyticsProvider_GetLiveVisitorCount_can_be_implemented_without_infrastructure()
    {
        IAnalyticsProvider provider = new FakeAnalyticsProvider();

        Assert.Equal(7, await provider.GetLiveVisitorCount());
    }

    [Fact]
    public async Task ISeoProvider_can_be_implemented_without_infrastructure()
    {
        ISeoProvider provider = new FakeSeoProvider();
        var contentId = Guid.NewGuid();

        var result = await provider.Analyze(contentId);

        Assert.Equal(contentId, result.ContentId);
    }

    [Fact]
    public async Task IAccessibilityProvider_can_be_implemented_without_infrastructure()
    {
        IAccessibilityProvider provider = new FakeAccessibilityProvider();
        var contentId = Guid.NewGuid();

        var result = await provider.Analyze(contentId);

        Assert.Equal(contentId, result.ContentId);
    }

    [Fact]
    public async Task IAiProvider_can_be_implemented_without_infrastructure()
    {
        IAiProvider provider = new FakeAiProvider();
        var contentId = Guid.NewGuid();
        var report = new PageReport(contentId, null, null, null);

        var result = await provider.GenerateInsights(report);

        Assert.Contains(contentId.ToString(), result.Summary);
    }

    [Fact]
    public async Task IAnalyticsProvider_visits_over_time_can_be_implemented_without_infrastructure()
    {
        IAnalyticsProvider provider = new FakeAnalyticsProvider();

        var site = await provider.GetSiteVisitsOverTime(AnalyticsPeriod.Today);
        var page = await provider.GetPageVisitsOverTime("/about/", AnalyticsPeriod.Last7Days);

        Assert.Equal(TimeInterval.Hour, site.Interval);
        Assert.Equal(4, Assert.Single(site.Points).Visits);
        Assert.Equal(TimeInterval.Day, page.Interval);
    }

    [Fact]
    public async Task IAnalyticsProvider_traffic_sources_can_be_implemented_without_infrastructure()
    {
        IAnalyticsProvider provider = new FakeAnalyticsProvider();

        var site = await provider.GetSiteTrafficSources(AnalyticsPeriod.Last7Days);
        var page = await provider.GetPageTrafficSources("/about/", AnalyticsPeriod.Last7Days);

        Assert.Equal("medium.com", Assert.Single(site.TopWebsites).Name);
        Assert.Equal(6, page.Channels.Count); // every channel but Other, AI assistants included (US-1216)
        Assert.All(page.Channels, c => Assert.Equal(0, c.Visits));
    }
}
