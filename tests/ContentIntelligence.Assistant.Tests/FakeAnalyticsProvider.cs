using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Assistant.Tests;

/// <summary>Fixed figures for the tools' tests. <see cref="Failure"/>, when set, is thrown by every call.</summary>
internal sealed class FakeAnalyticsProvider : IAnalyticsProvider
{
    public Exception? Failure { get; init; }
    public string? LastUrl { get; private set; }
    public ReportPeriod? LastPeriod { get; private set; }
    public int? LastCount { get; private set; }

    public IReadOnlyList<PageAnalytics> CurrentPages { get; init; } =
    [
        new("/home", 900, 600, 30, 60, 35),
        new("/falling", 120, 40, 50, 30, 60),
        new("/steady", 300, 200, 35, 70, 40),
    ];

    public IReadOnlyList<PageAnalytics> PreviousPages { get; init; } =
    [
        new("/home", 880, 590, 31, 61, 36),
        new("/falling", 400, 200, 40, 40, 45),
        new("/steady", 290, 195, 35, 70, 40),
    ];

    public IReadOnlyList<PageTrafficSummary> TopPages { get; init; } =
        [new("/home", 900, 500, 30), new("/steady", 300, null, 35)];

    private void Check(ReportPeriod period, string? url = null)
    {
        (LastPeriod, LastUrl) = (period, url ?? LastUrl);
        if (Failure is not null) throw Failure;
    }

    public Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
    {
        Check(period, url);
        var list = window == PeriodWindow.Current ? CurrentPages : PreviousPages;
        return Task.FromResult(list.FirstOrDefault(p => p.Url == url));
    }

    public Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
    {
        Check(period);
        return Task.FromResult(window == PeriodWindow.Current
            ? new SiteSummary(1234, 4321, null, 42.5, 95, 7)
            : new SiteSummary(1000, 4000, 800, 40, 100, 5));
    }

    public Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period) => Task.FromResult(new VisitsOverTime(TimeInterval.Day, []));
    public Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period) => Task.FromResult(new VisitsOverTime(TimeInterval.Day, []));

    public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5)
    {
        Check(period);
        return Task.FromResult(new TrafficSources(
            [new(TrafficChannel.Search, 600), new(TrafficChannel.Direct, 300), new(TrafficChannel.Websites, 100), new(TrafficChannel.Social, 0),
             new(TrafficChannel.AiAssistants, 34), new(TrafficChannel.Campaigns, 0)],
            [new("example.org", 60)], [], [new("ChatGPT", 30)]));
    }

    public Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5)
    {
        Check(period, url);
        return Task.FromResult(TrafficSources.Empty with { Channels = [new(TrafficChannel.Search, 10), new(TrafficChannel.Direct, 5)] });
    }

    public Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null)
    {
        Check(period);
        var list = window == PeriodWindow.Current ? CurrentPages : PreviousPages;
        return Task.FromResult<IReadOnlyList<PageAnalytics>>(count is { } n ? list.Take(n).ToList() : list);
    }

    public Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count)
    {
        (LastCount) = count;
        Check(period);
        return Task.FromResult<IReadOnlyList<PageTrafficSummary>>(TopPages.Take(count).ToList());
    }

    public Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => Task.FromResult(GoalsReport.None);
    public Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => Task.FromResult(GoalsReport.None);
    public Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
    public Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
    public Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) => throw new NotSupportedException();
    public Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
    public Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
    public Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
    public Task<int> GetLiveVisitorCount() => Task.FromResult(0);
}

/// <summary>Two sites: "main" (the default) and "shop".</summary>
internal sealed class FakeSites(FakeAnalyticsProvider main, FakeAnalyticsProvider shop) : IAnalyticsProviderFactory
{
    public IReadOnlyList<AnalyticsSite> Sites { get; } = [new("main", "Main site"), new("shop", "Shop")];
    public IAnalyticsProvider For(AnalyticsSite site) => site.Key == "shop" ? shop : main;
}
