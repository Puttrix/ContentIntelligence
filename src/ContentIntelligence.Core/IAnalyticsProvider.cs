using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core;

/// <summary>
/// Provides Performance/analytics data for pages and the whole site. TRD section 4.
/// The first implementation is Providers.Matomo (US-669); this interface
/// must not depend on Matomo, or any other vendor or CMS, types.
/// </summary>
public interface IAnalyticsProvider
{
    /// <summary>
    /// Gets analytics for one page for the given date range preset (US-671). The page is
    /// matched by its URL path (ADR-009); scheme, host, query string and fragment are
    /// ignored. Returns null when there is no data for the page in that period.
    /// <paramref name="window"/> selects the comparable earlier window (US-1145).
    /// </summary>
    Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current);

    /// <summary>
    /// Gets site-wide analytics summary for the given date range preset (US-695, US-696).
    /// <paramref name="window"/> selects the comparable earlier window (US-1145).
    /// </summary>
    Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current);

    /// <summary>
    /// Gets site-wide visits over time (US-1148): hourly for Today/Yesterday, daily for
    /// multi-day periods.
    /// </summary>
    Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period);

    /// <summary>
    /// Gets one page's visits over time (US-1148), always daily: per-hour figures for a page
    /// would need slow segmented queries. The page is matched as in <see cref="GetPageAnalytics"/>.
    /// </summary>
    Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period);

    /// <summary>Gets site-wide traffic sources: channels, top websites and campaigns (US-1151).</summary>
    Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5);

    /// <summary>
    /// Gets the traffic sources of the visits that landed on one page (US-1151), matched as in
    /// <see cref="GetPageAnalytics"/>. <see cref="TrafficSources.Empty"/> when the page had none.
    /// </summary>
    Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5);

    /// <summary>
    /// Gets the figures of the site's most visited pages (US-1215): up to <paramref name="count"/>
    /// real pages, or every page the analytics tool reports when it is null, most visits first,
    /// each with the same figures as <see cref="GetPageAnalytics"/> and its URL path. For judging
    /// many pages at once without a call per page.
    /// </summary>
    Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null);

    /// <summary>Gets the site's goal conversions (US-1217), per goal; <paramref name="window"/> as in <see cref="GetSiteSummary"/>.</summary>
    Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current);

    /// <summary>
    /// Gets the goal conversions of the visits that viewed one page (US-1217), matched as in
    /// <see cref="GetPageAnalytics"/>. Conversions are attributed to every page a converting visit viewed.
    /// </summary>
    Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current);

    /// <summary>
    /// Gets the site's tracked events (US-1218): the <paramref name="top"/> categories and actions and
    /// names, and the total; <paramref name="window"/> as in <see cref="GetSiteSummary"/>.
    /// </summary>
    Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10);

    /// <summary>
    /// Gets the events sent from one page (US-1218), matched as in <see cref="GetPageAnalytics"/>.
    /// Unlike goals, an event counts only for the page it was sent from.
    /// </summary>
    Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10);

    /// <summary>Gets the site's visits by device type, browser, operating system, country and region (US-1221), the <paramref name="top"/> of each.</summary>
    Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5);

    /// <summary>
    /// Gets the same for the visits that viewed one page (US-1221), matched as in <see cref="GetPageAnalytics"/>;
    /// <see cref="AudienceReport.None"/> when it had none.
    /// </summary>
    Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5);

    /// <summary>
    /// Gets where a page's visitors came from and went next in the period (US-1220), matched as in
    /// <see cref="GetPageAnalytics"/>, with the <paramref name="top"/> steps of each kind (the rest
    /// grouped as "Others"); null when the page had no views. Can be slow: Matomo reads raw visit data
    /// on every call (about 20 s for 30 days of a busy site), so cache it and fetch it on demand.
    /// </summary>
    Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5);

    /// <summary>
    /// Gets the site's internal search (US-1219): the searches, the <paramref name="top"/> keywords, the
    /// keywords with no results and the pages opened after searching; <paramref name="window"/> as in
    /// <see cref="GetSiteSummary"/>. A <paramref name="top"/> of 0 gets the totals only, without the
    /// lists: the pages after a search are a slow report the first time for a period.
    /// </summary>
    Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10);

    /// <summary>Gets the top pages by traffic for the given date range preset (US-697).</summary>
    Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count);

    /// <summary>
    /// Gets the number of visitors in the last 30 minutes (US-698). Always real-time:
    /// there is deliberately no period parameter, and implementations and any future
    /// caching layer (US-672) must never cache this value.
    /// </summary>
    Task<int> GetLiveVisitorCount();

    /// <summary>
    /// The analytics site's wall-clock time now, in its own time zone (US-1353): a period that ends today
    /// has only had part of today, so the page status compares it with the matching part of the earlier
    /// window. Never cached. Defaults to UTC for a provider that knows no time zone.
    /// </summary>
    Task<DateTime> GetSiteNow() => Task.FromResult(DateTime.UtcNow);
}
