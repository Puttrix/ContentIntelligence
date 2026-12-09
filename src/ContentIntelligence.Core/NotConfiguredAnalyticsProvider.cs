using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core;

/// <summary>
/// Stands in for a provider whose settings are missing or invalid (US-1222): it can be created, so
/// the API and the CMS adapter still start, and every call throws
/// <see cref="AnalyticsNotConfiguredException"/>, which the API turns into a "not configured" answer.
/// </summary>
public sealed class NotConfiguredAnalyticsProvider(IReadOnlyList<string> problems) : IAnalyticsProvider
{
    public IReadOnlyList<string> Problems { get; } = problems;

    /// <summary>A faulted task rather than a synchronous throw, so a call started before a try still faults there.</summary>
    private Task<T> Fail<T>() => Task.FromException<T>(new AnalyticsNotConfiguredException(Problems));

    public Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => Fail<PageAnalytics?>();
    public Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => Fail<SiteSummary>();
    public Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period) => Fail<VisitsOverTime>();
    public Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period) => Fail<VisitsOverTime>();
    public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5) => Fail<TrafficSources>();
    public Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5) => Fail<TrafficSources>();
    public Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null) => Fail<IReadOnlyList<PageAnalytics>>();
    public Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => Fail<GoalsReport>();
    public Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => Fail<GoalsReport>();
    public Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => Fail<EventsReport>();
    public Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => Fail<EventsReport>();
    public Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) => Fail<AudienceReport>();
    public Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5) => Fail<AudienceReport>();
    public Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5) => Fail<PageFlow?>();
    public Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => Fail<SiteSearchReport>();
    public Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count) => Fail<IReadOnlyList<PageTrafficSummary>>();
    public Task<int> GetLiveVisitorCount() => Fail<int>();
}
