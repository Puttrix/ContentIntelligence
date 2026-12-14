using System.Globalization;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Infrastructure.Caching;

/// <summary>
/// Caches any <see cref="IAnalyticsProvider"/>'s responses (US-672, ADR-004), so providers
/// contain no caching code. The live visitor count is passed straight through: it must
/// always be real-time (US-698). <paramref name="keyPrefix"/> keeps sites apart in the shared cache
/// (ADR-012, US-1212): one provider per site, each with its own prefix. Per-page entries are keyed on
/// the page's path (<see cref="PageKey"/>, US-1346).
/// </summary>
public sealed class CachingAnalyticsProvider(
    IAnalyticsProvider inner,
    ProviderResponseCache cache,
    IOptions<ProviderCacheOptions> options,
    string keyPrefix = "") : IAnalyticsProvider
{
    /// <summary>The wrapped provider (for tests and diagnostics).</summary>
    public IAnalyticsProvider Inner => inner;

    public Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:page:{period}:{window}:{PageKey(url)}", Ttl(period, window), () => inner.GetPageAnalytics(url, period, window));

    public Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:site-summary:{period}:{window}", Ttl(period, window), () => inner.GetSiteSummary(period, window));

    public Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:site-visits-over-time:{period}", Ttl(period, PeriodWindow.Current), () => inner.GetSiteVisitsOverTime(period));

    public Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:page-visits-over-time:{period}:{PageKey(url)}", Ttl(period, PeriodWindow.Current), () => inner.GetPageVisitsOverTime(url, period));

    public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:site-sources:{period}:{top}", Ttl(period, PeriodWindow.Current), () => inner.GetSiteTrafficSources(period, top));

    public Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:page-sources:{period}:{top}:{PageKey(url)}", Ttl(period, PeriodWindow.Current), () => inner.GetPageTrafficSources(url, period, top));

    public Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:pages:{period}:{window}:{count?.ToString(CultureInfo.InvariantCulture) ?? "all"}", Ttl(period, window),
            () => inner.GetPages(period, window, count));

    public Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:site-goals:{period}:{window}", Ttl(period, window), () => inner.GetSiteGoals(period, window));

    public Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:page-goals:{period}:{window}:{PageKey(url)}", Ttl(period, window), () => inner.GetPageGoals(url, period, window));

    public Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:site-audience:{period}:{top}", Ttl(period, PeriodWindow.Current), () => inner.GetSiteAudience(period, top));

    public Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:page-audience:{period}:{top}:{PageKey(url)}", Ttl(period, PeriodWindow.Current), () => inner.GetPageAudience(url, period, top));

    public Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:page-flow:{period}:{top}:{PageKey(url)}", Ttl(period, PeriodWindow.Current), () => inner.GetPageFlow(url, period, top));

    public Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:site-search:{period}:{window}:{top}", Ttl(period, window), () => inner.GetSiteSearch(period, window, top));

    public Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:site-events:{period}:{window}:{top}", Ttl(period, window), () => inner.GetSiteEvents(period, window, top));

    public Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:page-events:{period}:{window}:{top}:{PageKey(url)}", Ttl(period, window), () => inner.GetPageEvents(url, period, window, top));

    public Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count) =>
        cache.GetOrFetchAsync($"{keyPrefix}analytics:top-pages:{period}:{count}", Ttl(period, PeriodWindow.Current), () => inner.GetTopPages(period, count));

    public Task<int> GetLiveVisitorCount() => inner.GetLiveVisitorCount();

    /// <summary>Never cached: the clock changes; the provider keeps the site's time zone itself.</summary>
    public Task<DateTime> GetSiteNow() => inner.GetSiteNow();

    private TimeSpan Ttl(ReportPeriod period, PeriodWindow window) => options.Value.TtlFor(period, window);

    /// <summary>
    /// The page's cache key (US-1346, review S1): its path, as providers match pages on it. Scheme, host,
    /// query and fragment are dropped, so "/about?x=1" and "/about?x=2" share one entry instead of each
    /// adding an entry and new calls to the analytics tool. The trailing slash stays: "/about" and
    /// "/about/" can be different pages.
    /// </summary>
    internal static string PageKey(string url)
    {
        var path = Uri.TryCreate(url, UriKind.Absolute, out var absolute) && absolute.Scheme is "http" or "https"
            ? absolute.AbsolutePath
            : url.Split('?', '#')[0];
        return path.StartsWith('/') ? path : "/" + path;
    }
}
