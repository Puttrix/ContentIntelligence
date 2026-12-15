using System.Globalization;
using System.Text.Json;
using ContentIntelligence.Application.Events;
using ContentIntelligence.Application.Reports;
using ContentIntelligence.Application.Status;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.AspNetCore.Controllers;

/// <summary>
/// CMS-neutral Dashboard API shared by every CMS adapter (ADR-007).
/// Keeps the Matomo token server-side; the Lit element fetches from here.
/// Subclasses supply only the CMS-specific <see cref="RouteAttribute"/> prefix
/// (and any CMS authorization policy) - action routes are inherited.
/// <paramref name="pageStatusOptions"/> are the page status thresholds (US-1214); defaults when null.
/// <paramref name="editLinks"/> links pages to the CMS editor (US-1215); no links when null.
/// <paramref name="sites"/> serves the other sites (ADR-012, US-1212): every endpoint takes an
/// optional <c>site</c> key; without it, <paramref name="analyticsProvider"/> (the default site) answers.
/// <paramref name="eventsOptions"/> are the event settings (US-1218); none highlighted when null.
/// </summary>
[ApiController]
public abstract class ContentIntelligenceApiControllerBase(
    IAnalyticsProvider analyticsProvider,
    IOptions<PageStatusOptions>? pageStatusOptions = null,
    IContentEditLinks? editLinks = null,
    IAnalyticsProviderFactory? sites = null,
    IOptions<EventsOptions>? eventsOptions = null) : ControllerBase
{
    private PageStatusOptions StatusOptions => pageStatusOptions?.Value ?? new PageStatusOptions();

    /// <summary>
    /// Site summary for the period, with the comparable earlier window as <c>previous</c>
    /// (US-1145; null when that comparison couldn't be fetched).
    /// </summary>
    [HttpGet("analytics")]
    public async Task<IActionResult> GetAnalytics(
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        try
        {
            var previous = OrNullOnFailure(() => provider.GetSiteSummary(period, PeriodWindow.Previous));
            var s = await provider.GetSiteSummary(period);
            var p = await previous;
            return Ok(new
            {
                visits = s.Visits,
                pageViews = s.PageViews,
                uniqueVisitors = s.UniqueVisitors,
                bounceRate = s.BounceRate,
                avgTimeOnSiteSeconds = s.AvgTimeOnSiteSeconds,
                goalsConverted = s.GoalsConverted,
                previous = p is null ? null : new
                {
                    visits = p.Visits,
                    pageViews = p.PageViews,
                    uniqueVisitors = p.UniqueVisitors,
                    bounceRate = p.BounceRate,
                    avgTimeOnSiteSeconds = p.AvgTimeOnSiteSeconds,
                    goalsConverted = p.GoalsConverted,
                },
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>The most rows <c>top-pages</c> returns (US-1347, review S2); <c>count</c> is clamped to 1–100.</summary>
    public const int MaxTopPages = 100;

    [HttpGet("top-pages")]
    public async Task<IActionResult> GetTopPages(
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] int count = 10,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        try
        {
            var pages = await provider.GetTopPages(period, Math.Clamp(count, 1, MaxTopPages));
            return Ok(pages.Select(p => new
            {
                url = p.Url,
                pageViews = p.PageViews,
                uniqueVisitors = p.UniqueVisitors,
                bounceRate = p.BounceRate,
            }));
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// One page's figures for the Insights panel (US-671), matched by URL (ADR-009).
    /// <c>hasData: false</c> when the analytics tool has nothing for the page in that period.
    /// <c>previous</c> holds the comparable earlier window (US-1145); null when it had no data
    /// or couldn't be fetched. <c>status</c> judges the page with plain-language reasons
    /// (US-1214, ADR-013), against the previous window and the site's own rates.
    /// </summary>
    [HttpGet("page")]
    public async Task<IActionResult> GetPage(
        [FromQuery] string? url,
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        if (string.IsNullOrWhiteSpace(url) || url.Length > MaxPageUrlLength)
            return BadRequest(new { error = $"url is required (at most {MaxPageUrlLength} characters)" });

        try
        {
            var previousTask = OrNullOnFailure(() => provider.GetPageAnalytics(url, period, PeriodWindow.Previous));
            var siteTask = OrNullOnFailure(() => provider.GetSiteSummary(period));
            var p = await provider.GetPageAnalytics(url, period);
            var previous = await previousTask;
            var status = await EvaluateAsync(provider, url, p, previous, await siteTask, period, StatusOptions,
                await PreviousShareAsync(provider, period));
            return Ok(new
            {
                url = p?.Url ?? url,
                hasData = p is not null,
                pageViews = p?.PageViews ?? 0,
                visits = p?.Visits ?? 0,
                bounceRate = p?.BounceRate ?? 0,
                avgTimeOnPageSeconds = p?.AvgTimeOnPageSeconds ?? 0,
                exitRate = p?.ExitRate ?? 0,
                previous = previous is null ? null : new
                {
                    pageViews = previous.PageViews,
                    visits = previous.Visits,
                    bounceRate = previous.BounceRate,
                    avgTimeOnPageSeconds = previous.AvgTimeOnPageSeconds,
                    exitRate = previous.ExitRate,
                },
                status = StatusJson(status),
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// Visits and page views over time for the chart (US-1148): the whole site, or one page
    /// when <c>url</c> is given (always daily for a page). <c>start</c> is the hour/day's start
    /// in the analytics site's time zone, without an offset.
    /// </summary>
    [HttpGet("visits-over-time")]
    public async Task<IActionResult> GetVisitsOverTime(
        [FromQuery] string? url,
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        if (url is not null && (string.IsNullOrWhiteSpace(url) || url.Length > MaxPageUrlLength))
            return BadRequest(new { error = $"url must not be empty (at most {MaxPageUrlLength} characters)" });

        try
        {
            var series = url is null
                ? await provider.GetSiteVisitsOverTime(period)
                : await provider.GetPageVisitsOverTime(url, period);
            return Ok(new
            {
                interval = series.Interval == TimeInterval.Hour ? "hour" : "day",
                points = series.Points.Select(p => new
                {
                    start = p.Start.ToString("yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture),
                    visits = p.Visits,
                    pageViews = p.PageViews,
                }),
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// Traffic sources (US-1151): the whole site, or the visits that landed on one page when
    /// <c>url</c> is given. <c>share</c> is the channel's percentage of <c>totalVisits</c>.
    /// AI assistants (US-1216) are a channel (<c>aiassistants</c>) and a top list when the analytics tool reports them.
    /// </summary>
    [HttpGet("sources")]
    public async Task<IActionResult> GetSources(
        [FromQuery] string? url,
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        if (url is not null && (string.IsNullOrWhiteSpace(url) || url.Length > MaxPageUrlLength))
            return BadRequest(new { error = $"url must not be empty (at most {MaxPageUrlLength} characters)" });

        try
        {
            var sources = url is null
                ? await provider.GetSiteTrafficSources(period)
                : await provider.GetPageTrafficSources(url, period);
            var total = sources.Channels.Sum(c => c.Visits);
            return Ok(new
            {
                totalVisits = total,
                channels = sources.Channels.Select(c => new
                {
                    channel = c.Channel.ToString().ToLowerInvariant(),
                    visits = c.Visits,
                    share = total > 0 ? Math.Round(c.Visits * 100.0 / total, 1) : 0.0,
                }),
                websites = sources.TopWebsites.Select(w => new { name = w.Name, visits = w.Visits }),
                campaigns = sources.TopCampaigns.Select(c => new { name = c.Name, visits = c.Visits }),
                // US-1216: false when the analytics tool can't report AI assistants (unknown, not zero).
                aiAssistants = sources.TopAiAssistants.Select(a => new { name = a.Name, visits = a.Visits }),
                aiAssistantsAvailable = sources.AiAssistantsAvailable,
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// Goal conversions (US-1217): the site's, or those of the visits that viewed one page when
    /// <c>url</c> is given (a conversion counts for every page its visit viewed). Each goal carries
    /// <c>previousConversions</c>, and <c>previous</c> the totals, from the comparable earlier window
    /// (US-1145; null when it couldn't be fetched). <c>configured</c> is false when no goals are set
    /// up in the analytics tool.
    /// </summary>
    [HttpGet("goals")]
    public async Task<IActionResult> GetGoals(
        [FromQuery] string? url,
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        if (url is not null && (string.IsNullOrWhiteSpace(url) || url.Length > MaxPageUrlLength))
            return BadRequest(new { error = $"url must not be empty (at most {MaxPageUrlLength} characters)" });

        try
        {
            var previousTask = OrNullOnFailure(() => url is null
                ? provider.GetSiteGoals(period, PeriodWindow.Previous)
                : provider.GetPageGoals(url, period, PeriodWindow.Previous));
            var goals = url is null ? await provider.GetSiteGoals(period) : await provider.GetPageGoals(url, period);
            var previous = await previousTask;
            var before = previous?.Goals.ToDictionary(g => g.Id, g => g.Conversions);
            return Ok(new
            {
                configured = goals.GoalsConfigured,
                conversions = goals.Conversions,
                conversionRate = goals.ConversionRate,
                revenue = goals.Revenue,
                goals = goals.Goals.Select(g => new
                {
                    id = g.Id,
                    name = g.Name,
                    conversions = g.Conversions,
                    conversionRate = g.ConversionRate,
                    revenue = g.Revenue,
                    previousConversions = before is null ? (int?)null : before.GetValueOrDefault(g.Id),
                }),
                previous = previous is null ? null : new
                {
                    conversions = previous.Conversions,
                    conversionRate = previous.ConversionRate,
                    revenue = previous.Revenue,
                },
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>Event rows returned by <c>events</c> (US-1218), besides highlighted ones further down.</summary>
    public const int EventRows = 10;

    /// <summary>Event rows fetched for <c>events</c>, so highlighted categories below the top are found and totalled.</summary>
    public const int EventRowsFetched = 100;

    /// <summary>
    /// Tracked events (US-1218): the site's, or those sent from one page when <c>url</c> is given.
    /// <c>events</c> lists the top categories and actions plus any highlighted ones below them
    /// (<c>ContentIntelligence:Events:HighlightCategories</c>), each with <c>previousEvents</c> from the
    /// comparable earlier window (US-1145; null when it couldn't be fetched); <c>highlightedEvents</c>
    /// totals the highlighted rows. <c>total</c> 0 means no events were recorded.
    /// </summary>
    [HttpGet("events")]
    public async Task<IActionResult> GetEvents(
        [FromQuery] string? url,
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        if (url is not null && (string.IsNullOrWhiteSpace(url) || url.Length > MaxPageUrlLength))
            return BadRequest(new { error = $"url must not be empty (at most {MaxPageUrlLength} characters)" });

        try
        {
            var previousTask = OrNullOnFailure(() => url is null
                ? provider.GetSiteEvents(period, PeriodWindow.Previous, EventRowsFetched)
                : provider.GetPageEvents(url, period, PeriodWindow.Previous, EventRowsFetched));
            var report = url is null
                ? await provider.GetSiteEvents(period, top: EventRowsFetched)
                : await provider.GetPageEvents(url, period, top: EventRowsFetched);
            var previous = await previousTask;

            var options = eventsOptions?.Value ?? new EventsOptions();
            var before = previous?.TopEvents
                .GroupBy(e => (e.Category, e.Action))
                .ToDictionary(g => g.Key, g => g.Sum(e => e.Events));
            int? Highlighted(EventsReport? r) => r?.TopEvents.Where(e => options.IsHighlighted(e.Category)).Sum(e => e.Events);
            return Ok(new
            {
                total = report.Events,
                highlightCategories = options.HighlightCategories.Select(c => c.Trim()).Where(c => c != ""),
                highlightedEvents = Highlighted(report),
                events = report.TopEvents
                    .Where((e, i) => i < EventRows || options.IsHighlighted(e.Category))
                    .Select(e => new
                    {
                        category = e.Category,
                        action = e.Action,
                        events = e.Events,
                        visits = e.Visits,
                        value = e.Value,
                        highlighted = options.IsHighlighted(e.Category),
                        previousEvents = before is null ? (int?)null : before.GetValueOrDefault((e.Category, e.Action)),
                    }),
                names = report.TopNames.Take(EventRows).Select(n => new { name = n.Name, events = n.Events }),
                previous = previous is null ? null : new
                {
                    total = previous.Events,
                    highlightedEvents = Highlighted(previous),
                },
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// Visits by device type, browser, operating system, country and region (US-1221): the site's, or
    /// those that viewed one page when <c>url</c> is given. Each row has its <c>share</c> (percent) of
    /// <c>visits</c>; <c>visits</c> 0 means none in the period, and <c>regions</c> is empty when the
    /// analytics tool can't place visits in regions.
    /// </summary>
    [HttpGet("audience")]
    public async Task<IActionResult> GetAudience(
        [FromQuery] string? url,
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        if (url is not null && (string.IsNullOrWhiteSpace(url) || url.Length > MaxPageUrlLength))
            return BadRequest(new { error = $"url must not be empty (at most {MaxPageUrlLength} characters)" });

        try
        {
            var a = url is null ? await provider.GetSiteAudience(period) : await provider.GetPageAudience(url, period);
            double Share(int visits) => a.Visits > 0 ? Math.Round(visits * 100.0 / a.Visits, 1) : 0.0;
            object Rows(IReadOnlyList<DimensionVisits> rows) => rows.Select(r => new { label = r.Label, visits = r.Visits, share = Share(r.Visits) });
            return Ok(new
            {
                visits = a.Visits,
                deviceTypes = Rows(a.DeviceTypes),
                browsers = Rows(a.Browsers),
                operatingSystems = Rows(a.OperatingSystems),
                countries = a.Countries.Select(c => new { code = c.Code, name = c.Name, visits = c.Visits, share = Share(c.Visits) }),
                regions = Rows(a.Regions),
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// Where a page's visitors came from and went next (US-1220, Matomo Transitions): the previous
    /// pages, how visitors entered from outside (<c>entrySources</c>, by channel) and searches, then
    /// the following pages, searches, outlinks, downloads and <c>exits</c>; aggregates only.
    /// <c>hasData</c> is false when the page had no views in the period. Slow the first time for a
    /// period (Matomo reads raw visit data), so the Insights panel asks for it on demand.
    /// </summary>
    [HttpGet("page-flow")]
    public async Task<IActionResult> GetPageFlow(
        [FromQuery] string? url,
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        if (string.IsNullOrWhiteSpace(url) || url.Length > MaxPageUrlLength)
            return BadRequest(new { error = $"url is required (at most {MaxPageUrlLength} characters)" });

        try
        {
            var flow = await provider.GetPageFlow(url, period);
            if (flow is null)
                return Ok(new { hasData = false });
            static object Steps(IReadOnlyList<FlowStep> steps) => steps.Select(s => new { label = s.Label, count = s.Count });
            return Ok(new
            {
                hasData = true,
                pageViews = flow.PageViews,
                entries = flow.Entries,
                exits = flow.Exits,
                loops = flow.Loops,
                previousPages = Steps(flow.PreviousPages),
                entrySources = flow.EntrySources.Select(s => new { channel = s.Channel.ToString().ToLowerInvariant(), visits = s.Visits }),
                previousSiteSearches = Steps(flow.PreviousSiteSearches),
                followingPages = Steps(flow.FollowingPages),
                followingSiteSearches = Steps(flow.FollowingSiteSearches),
                outlinks = Steps(flow.Outlinks),
                downloads = Steps(flow.Downloads),
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// The site's internal search (US-1219): <c>searches</c>, the top <c>keywords</c>, the keywords that
    /// found nothing (<c>noResultKeywords</c>, possible content gaps) and their <c>noResultSearches</c>,
    /// and <c>pagesAfterSearch</c> by title (null when the analytics tool couldn't report them). Each keyword has
    /// its <c>exitRate</c>; <c>previous</c> has the earlier window's totals (US-1145; null when it
    /// couldn't be fetched). <c>enabled</c> is false when site search tracking is off.
    /// </summary>
    [HttpGet("site-search")]
    public async Task<IActionResult> GetSiteSearch(
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        try
        {
            // The earlier window only gives the trends: its totals, without the (slow) lists.
            var previousTask = OrNullOnFailure(() => provider.GetSiteSearch(period, PeriodWindow.Previous, top: 0));
            var search = await provider.GetSiteSearch(period);
            var previous = await previousTask;
            static object Keyword(SearchKeyword k) => new { keyword = k.Keyword, searches = k.Searches, exitRate = k.ExitRate };
            return Ok(new
            {
                enabled = search.Enabled,
                searches = search.Searches,
                keywords = search.TopKeywords.Select(Keyword),
                noResultSearches = search.NoResultSearches,
                noResultKeywords = search.NoResultKeywords.Select(Keyword),
                pagesAfterSearch = search.PagesAfterSearch?.Select(p => new { title = p.Title, visits = p.Visits }),
                previous = previous is null || !previous.Enabled ? null : new
                {
                    searches = previous.Searches,
                    noResultSearches = previous.NoResultSearches,
                },
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// Pages that need attention (US-1215): the <c>count</c> most visited pages in the period and in
    /// the earlier window (so a page that lost its traffic is still judged), each judged as in
    /// <c>page</c>. Current figures come from every page the analytics tool reports for the period,
    /// so an earlier top page that has slipped down the list is judged on its real visits; one that
    /// isn't reported at all is judged as having none, as the Insights panel would show it.
    /// Only Watch and NeedsAttention pages are returned, worst first; <c>covered</c> is how many
    /// pages were judged. <c>editUrl</c> links to the page in the CMS when the adapter can resolve it.
    /// </summary>
    [HttpGet("attention")]
    public async Task<IActionResult> GetAttention(
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] int? count = null,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryProvider(site, out var provider, out invalid))
            return invalid;
        var options = StatusOptions;
        var n = Math.Clamp(count ?? options.AttentionPages, 1, PageStatusOptions.MaxAttentionPages);
        try
        {
            var previousTask = OrNullOnFailure(() => provider.GetPages(period, PeriodWindow.Previous, n));
            var siteTask = OrNullOnFailure(() => provider.GetSiteSummary(period));
            var share = await PreviousShareAsync(provider, period);
            var current = await provider.GetPages(period, PeriodWindow.Current);
            var previous = (await previousTask ?? []).ToDictionary(page => page.Url);
            var siteSummary = await siteTask;

            var paths = current.Take(n).Select(page => page.Url).Concat(previous.Keys).Distinct().ToList();
            var byPath = current.ToDictionary(page => page.Url);

            // Earlier top pages that this period's report doesn't list need their day-by-day visits (see EvaluateAsync).
            using var lookups = new SemaphoreSlim(MaxParallelDailyLookups);
            var judged = await Task.WhenAll(paths.Select(async path =>
            {
                var (now, before) = (byPath.GetValueOrDefault(path), previous.GetValueOrDefault(path));
                var fromDays = false;
                if (now is null && before is not null)
                {
                    await lookups.WaitAsync();
                    try
                    {
                        now = await DailyFallbackAsync(provider, path, before, period, options);
                        fromDays = now is not null;
                    }
                    finally
                    {
                        lookups.Release();
                    }
                }
                // Day-by-day figures have no bounce or exit rate, so only the trend is judged for them.
                var status = PageStatusRules.Evaluate(now, before, fromDays ? null : siteSummary, period, options, share);
                return (Path: path, Current: now, Previous: before, Status: status);
            }));
            var flagged = judged
                .Where(page => page.Status.Level is PageStatusLevel.NeedsAttention or PageStatusLevel.Watch)
                .OrderByDescending(page => page.Status.Level == PageStatusLevel.NeedsAttention)
                .ThenByDescending(page => Math.Max(page.Current?.Visits ?? 0, page.Previous?.Visits ?? 0))
                .ToList();

            return Ok(new
            {
                covered = paths.Count,
                pages = flagged.Select(page => new
                {
                    url = page.Path,
                    visits = page.Current?.Visits ?? 0,
                    previousVisits = page.Previous?.Visits,
                    editUrl = editLinks?.EditUrlFor(page.Path),
                    status = StatusJson(page.Status),
                }),
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>Lookups of day-by-day visits the attention list runs at once against the analytics tool.</summary>
    private const int MaxParallelDailyLookups = 8;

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
    internal static async Task<double?> PreviousShareAsync(IAnalyticsProvider provider, ReportPeriod period)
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

    private static object StatusJson(PageStatus status) => new
    {
        level = JsonName(status.Level),
        reasons = status.Reasons.Select(r => new { code = r.Code, level = JsonName(r.Level), text = r.Text }),
    };

    /// <summary>
    /// Whether analytics is set up (US-1222): <c>configured</c>, and the settings to fix when not
    /// (setting keys only, never values). Makes no call to the analytics service, so the dashboard
    /// can ask first and show one "not configured" message instead of an error in every section.
    /// </summary>
    /// <remarks>
    /// <c>warnings</c> (US-1231): setup that works but is unwise, such as a Matomo token that can change
    /// settings. Asked of Matomo once per app start (normally already at startup), then remembered.
    /// </remarks>
    [HttpGet("setup")]
    public async Task<IActionResult> GetSetup(CancellationToken cancellationToken = default)
    {
        var problems = sites?.SetupProblems ?? (analyticsProvider as NotConfiguredAnalyticsProvider)?.Problems ?? [];
        IReadOnlyList<string> warnings = [];
        if (problems.Count == 0 && HttpContext?.RequestServices.GetService(typeof(IAnalyticsSetupWarnings)) is IAnalyticsSetupWarnings setupWarnings)
        {
            try { warnings = await setupWarnings.GetWarningsAsync(cancellationToken).WaitAsync(TimeSpan.FromSeconds(15), cancellationToken); }
            catch (TimeoutException) { }
        }
        return Ok(new { configured = problems.Count == 0, problems, warnings });
    }

    /// <summary>What the browser is told about a failure that isn't the analytics service's own error (US-1349).</summary>
    internal const string GenericUnavailableDetail =
        "The analytics service could not be reached or gave an unexpected answer. The site log has the details.";

    /// <summary>
    /// 503 for a failed analytics call; when the settings are missing or invalid (US-1222), with
    /// <c>notConfigured</c> and the settings to fix, so a client can say so instead of showing an error.
    /// Only the analytics service's own error message reaches the browser; anything else (a network
    /// error naming the host, a parse error) gets a generic text, and its details go to the log (US-1349).
    /// </summary>
    private ObjectResult Unavailable(Exception ex)
    {
        if (ex is AnalyticsNotConfiguredException notConfigured)
            return StatusCode(503, new { error = "Analytics is not configured", notConfigured = true, problems = notConfigured.Problems });
        // US-1382: the provider has logged which report and period; no stack trace needed.
        if (ex is AnalyticsTimeLimitException)
            return StatusCode(503, new { error = "Analytics unavailable", code = AnalyticsTimeLimitException.Code, detail = ex.Message });
        (HttpContext?.RequestServices.GetService(typeof(ILoggerFactory)) as ILoggerFactory)
            ?.CreateLogger(GetType())
            .LogWarning(ex, "Content Intelligence: an analytics request failed.");
        return StatusCode(503, new { error = "Analytics unavailable", detail = ex is AnalyticsProviderException ? ex.Message : GenericUnavailableDetail });
    }

    /// <summary>The configured sites for the dashboard's site selector (ADR-012, US-1212), the default first.</summary>
    [HttpGet("sites")]
    public async Task<IActionResult> GetSites(CancellationToken cancellationToken = default)
    {
        var all = sites?.Sites ?? [];
        var names = await SiteNamesAsync(cancellationToken);
        return Ok(all.Select((s, i) => new { key = s.Key, name = names.GetValueOrDefault(s.Key, s.Name), isDefault = i == 0 }));
    }

    /// <summary>
    /// Names from the analytics service for sites without a configured name (US-1232); empty when
    /// there is no such service or it doesn't answer within 15 s (the site's own name is used then).
    /// </summary>
    protected async Task<IReadOnlyDictionary<string, string>> SiteNamesAsync(CancellationToken cancellationToken)
    {
        if ((sites?.SetupProblems.Count ?? 0) > 0
            || HttpContext?.RequestServices.GetService(typeof(IAnalyticsSiteNames)) is not IAnalyticsSiteNames siteNames)
            return new Dictionary<string, string>();
        try { return await siteNames.GetNamesAsync(cancellationToken).WaitAsync(TimeSpan.FromSeconds(15), cancellationToken); }
        catch (TimeoutException) { return new Dictionary<string, string>(); }
    }

    /// <summary>The provider for <paramref name="site"/>, or the default site's without one; 400 for an unknown key.</summary>
    private bool TryProvider(string? site, out IAnalyticsProvider provider, out IActionResult invalid)
    {
        provider = analyticsProvider;
        invalid = null!;
        if (site is null)
            return true;
        if (sites?.Sites.FirstOrDefault(s => s.Key == site) is not { } match)
        {
            invalid = BadRequest(new { error = $"unknown site: {site}" });
            return false;
        }
        provider = sites.For(match);
        return true;
    }

    private const int MaxPageUrlLength = 2048;

    /// <summary>
    /// The period asked for (ADR-012): the <paramref name="preset"/>, or a custom range when
    /// <paramref name="from"/> and <paramref name="to"/> are given (US-1211). A range must not start
    /// after it ends, end in the future, or be longer than <see cref="ReportPeriod.MaxCustomDays"/>
    /// days. "The future" is judged against the UTC date plus a day, since the API doesn't know the
    /// analytics site's time zone. Dates that aren't yyyy-MM-dd already fail model binding (400).
    /// </summary>
    private bool TryReadPeriod(AnalyticsPeriod preset, DateOnly? from, DateOnly? to, out ReportPeriod period, out IActionResult invalid)
    {
        period = preset;
        invalid = null!;
        if (from is null && to is null)
            return true;

        string? error = (from, to) switch
        {
            (null, _) or (_, null) => "from and to must be given together (yyyy-MM-dd)",
            var (f, t) when f > t => "from must not be after to",
            var (_, t) when t > DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1) => "to must not be in the future",
            var (f, t) when t.Value.DayNumber - f!.Value.DayNumber + 1 > ReportPeriod.MaxCustomDays =>
                $"a custom range covers at most {ReportPeriod.MaxCustomDays} days",
            _ => null,
        };
        if (error is not null)
        {
            invalid = BadRequest(new { error });
            return false;
        }
        period = ReportPeriod.Custom(from!.Value, to!.Value);
        return true;
    }

    /// <summary>"needsAttention", "notEnoughData", … as the client reads them.</summary>
    private static string JsonName(PageStatusLevel level) => JsonNamingPolicy.CamelCase.ConvertName(level.ToString());

    /// <summary>The comparison is a nice-to-have: if it fails, the current figures still go out.</summary>
    private static async Task<T?> OrNullOnFailure<T>(Func<Task<T>> fetch)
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

    /// <summary>
    /// Whether the signed-in user may change the report settings (ADR-017: administrators). The CMS
    /// adapters override this; nobody can by default.
    /// </summary>
    protected virtual bool CanEditReportSettings => false;

    /// <summary>
    /// The report sections the dashboard shows as tabs (ADR-017, US-1312/US-1313): the site's catalogue
    /// with hidden sections and reports left out. <c>canEditSettings</c> tells the dashboard whether to
    /// offer the settings screen. Empty <c>sections</c> when the analytics tool has no report catalogue.
    /// </summary>
    [HttpGet("reports/catalog")]
    public async Task<IActionResult> GetReportCatalog([FromQuery] string? site = null, CancellationToken cancellationToken = default)
    {
        if (!TryReports(site, out var siteKey, out var reports, out var invalid))
            return invalid;
        try
        {
            var resolved = await ResolveVisibilityAsync(siteKey, reports, cancellationToken);
            var visible = ReportVisibility.Visible(resolved);
            return Ok(new
            {
                site = siteKey,
                canEditSettings = CanEditReportSettings,
                sections = visible.Sections.Select(section => new
                {
                    id = section.Id,
                    name = section.Name,
                    reports = section.Reports.Select(ReportJson),
                }),
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>Most rows <c>reports/report</c> returns (the dashboard's Show more).</summary>
    public const int MaxReportRows = 100;

    /// <summary>
    /// One report's figures for the period (ADR-017, US-1334): <c>rows</c> (top <c>limit</c>, each with
    /// its <c>share</c> of the main figure and, for page reports, <c>editUrl</c> to the CMS page),
    /// <c>totals</c>, and with <c>compare=true</c> the comparable earlier window's <c>previousTotals</c>
    /// (US-1145; null when it couldn't be fetched). Only visible reports of the site's catalogue can be
    /// fetched: anything else is 404, so hidden reports are never requested from the analytics tool.
    /// </summary>
    [HttpGet("reports/report")]
    public async Task<IActionResult> GetReport(
        [FromQuery] string? id,
        [FromQuery(Name = "period")] AnalyticsPeriod preset = AnalyticsPeriod.Today,
        [FromQuery] DateOnly? from = null,
        [FromQuery] DateOnly? to = null,
        [FromQuery] string? site = null,
        [FromQuery] int limit = 10,
        [FromQuery] bool compare = false,
        CancellationToken cancellationToken = default)
    {
        if (!TryReadPeriod(preset, from, to, out var period, out var invalid)
            || !TryReports(site, out var siteKey, out var reports, out invalid))
            return invalid;
        if (string.IsNullOrWhiteSpace(id) || id.Length > 300)
            return BadRequest(new { error = "id is required" });
        if (reports is null)
            return NotFound(new { error = $"unknown report: {id}" });
        var rows = Math.Clamp(limit, 1, MaxReportRows);
        try
        {
            var resolved = await ResolveVisibilityAsync(siteKey, reports, cancellationToken);
            if (!ReportVisibility.IsVisible(resolved, id))
                return NotFound(new { error = $"unknown or hidden report: {id}" });

            var previousTask = compare
                ? OrNullOnFailure(() => reports.GetReportAsync(id, period, PeriodWindow.Previous, rows, cancellationToken))
                : Task.FromResult<ReportData?>(null);
            var data = await reports.GetReportAsync(id, period, PeriodWindow.Current, rows, cancellationToken);
            var previous = await previousTask;
            var links = data.Report.LinksToPages ? editLinks : null;
            return Ok(new
            {
                report = ReportJson(data.Report),
                currency = data.Currency,
                hasMore = data.HasMore,
                totals = data.Totals,
                previousTotals = previous?.Totals,
                rows = data.Rows.Select(r => new
                {
                    label = r.Label,
                    values = r.Values,
                    share = r.Share,
                    editUrl = links is not null && r.Label.StartsWith('/') ? links.EditUrlFor(r.Label) : null,
                }),
            });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>
    /// The settings screen (ADR-017, US-1316/US-1317): every section and report of the site's catalogue,
    /// shown or not, and where that comes from (<c>default</c>, <c>config</c>, <c>siteConfig</c>,
    /// <c>settings</c>). <c>canEdit</c> is false for users who aren't administrators, and when no store
    /// for settings is registered.
    /// </summary>
    [HttpGet("reports/settings")]
    public async Task<IActionResult> GetReportSettings([FromQuery] string? site = null, CancellationToken cancellationToken = default)
    {
        if (!TryReports(site, out var siteKey, out var reports, out var invalid))
            return invalid;
        try
        {
            return Ok(await SettingsJsonAsync(siteKey, reports, cancellationToken));
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>The body of <c>PUT reports/settings</c>: section or report id to shown (true) or hidden (false).</summary>
    public sealed record ReportSettingsRequest(Dictionary<string, bool>? Overrides);

    /// <summary>
    /// Saves the site's overrides (ADR-017), replacing earlier ones: administrators only (403 otherwise).
    /// Ids that aren't in the site's catalogue are ignored. An empty set goes back to the defaults.
    /// </summary>
    [HttpPut("reports/settings")]
    public async Task<IActionResult> PutReportSettings([FromBody] ReportSettingsRequest? body, [FromQuery] string? site = null,
        CancellationToken cancellationToken = default)
    {
        if (!TryReports(site, out var siteKey, out var reports, out var invalid))
            return invalid;
        if (!CanEditReportSettings)
            return StatusCode(403, new { error = "Only administrators can change the report settings" });
        if (SettingsStore is not { } store)
            return StatusCode(501, new { error = "No store for report settings is registered" });
        if (body?.Overrides is { Count: > CachedReportSettingsStore.MaxOverrides })
            return BadRequest(new { error = $"At most {CachedReportSettingsStore.MaxOverrides} sections and reports can be set." });
        try
        {
            var catalog = reports is null ? ReportCatalog.Empty : await reports.GetCatalogAsync(cancellationToken);
            var known = catalog.Sections.Select(s => s.Id).Concat(catalog.Sections.SelectMany(s => s.Reports).Select(r => r.Id))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            var overrides = (body?.Overrides ?? []).Where(o => known.Contains(o.Key)).ToDictionary(o => o.Key, o => o.Value);
            await store.SaveAsync(siteKey, overrides, cancellationToken);
            return Ok(await SettingsJsonAsync(siteKey, reports, cancellationToken));
        }
        catch (ArgumentException ex)
        {
            // The store's own checks (US-1347, review C6): the request is wrong, Matomo isn't unavailable.
            return BadRequest(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    /// <summary>Removes the site's overrides (ADR-017): back to the config and built-in defaults. Administrators only.</summary>
    [HttpDelete("reports/settings")]
    public async Task<IActionResult> DeleteReportSettings([FromQuery] string? site = null, CancellationToken cancellationToken = default)
    {
        if (!TryReports(site, out var siteKey, out var reports, out var invalid))
            return invalid;
        if (!CanEditReportSettings)
            return StatusCode(403, new { error = "Only administrators can change the report settings" });
        if (SettingsStore is not { } store)
            return StatusCode(501, new { error = "No store for report settings is registered" });
        try
        {
            await store.SaveAsync(siteKey, new Dictionary<string, bool>(), cancellationToken);
            return Ok(await SettingsJsonAsync(siteKey, reports, cancellationToken));
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }

    private IReportSettingsStore? SettingsStore =>
        HttpContext?.RequestServices.GetService(typeof(IReportSettingsStore)) as IReportSettingsStore;

    private ReportVisibilityOptions? VisibilityOptions =>
        (HttpContext?.RequestServices.GetService(typeof(IOptions<ReportVisibilityOptions>)) as IOptions<ReportVisibilityOptions>)?.Value;

    private async Task<IReadOnlyList<SectionVisibility>> ResolveVisibilityAsync(string siteKey, IAnalyticsReports? reports, CancellationToken cancellationToken)
    {
        if (reports is null)
            return [];
        var catalogTask = reports.GetCatalogAsync(cancellationToken);
        var overrides = SettingsStore is { } store ? await store.GetAsync(siteKey, cancellationToken) : null;
        return ReportVisibility.Resolve(await catalogTask, VisibilityOptions, siteKey, overrides);
    }

    private async Task<object> SettingsJsonAsync(string siteKey, IAnalyticsReports? reports, CancellationToken cancellationToken)
    {
        var resolved = await ResolveVisibilityAsync(siteKey, reports, cancellationToken);
        static string Source(VisibilitySource source) => JsonNamingPolicy.CamelCase.ConvertName(source.ToString());
        return new
        {
            site = siteKey,
            canEdit = CanEditReportSettings && SettingsStore is not null,
            sections = resolved.Select(s => new
            {
                id = s.Section.Id,
                name = s.Section.Name,
                visible = s.State.Visible,
                source = Source(s.State.Source),
                reports = s.Reports.Select(r => new
                {
                    id = r.Report.Id,
                    name = r.Report.Name,
                    originalName = r.Report.OriginalName,
                    group = r.Report.Group,
                    description = r.Report.Description,
                    visible = r.State.Visible,
                    source = Source(r.State.Source),
                    hiddenByDefault = r.Report.HiddenByDefault,
                    hiddenReason = r.Report.HiddenReason,
                }),
            }),
        };
    }

    private static object ReportJson(ReportInfo r) => new
    {
        id = r.Id,
        sectionId = r.SectionId,
        group = r.Group,
        name = r.Name,
        originalName = r.OriginalName,
        description = r.Description,
        single = r.Single,
        dimension = r.Dimension,
        linksToPages = r.LinksToPages,
        metrics = r.Metrics.Select(m => new { id = m.Id, name = m.Name, kind = m.Kind.ToString().ToLowerInvariant(), description = m.Description }),
    };

    /// <summary>
    /// The site's key and its report sections; <paramref name="reports"/> is null when the analytics tool
    /// has no report catalogue (or isn't configured). 400 for an unknown site key.
    /// </summary>
    private bool TryReports(string? site, out string siteKey, out IAnalyticsReports? reports, out IActionResult invalid)
    {
        invalid = null!;
        reports = null;
        var all = sites?.Sites ?? [];
        var match = site is null ? all.FirstOrDefault() : all.FirstOrDefault(s => s.Key == site);
        if (site is not null && match is null)
        {
            siteKey = site;
            invalid = BadRequest(new { error = $"unknown site: {site}" });
            return false;
        }
        siteKey = match?.Key ?? "default";
        reports = match is null ? null : sites!.ReportsFor(match);
        return true;
    }

    /// <summary>
    /// Visitors in the last 30 minutes (US-698). Not period-aware, and never cached:
    /// no-store keeps browsers/proxies from caching it, and a future server-side
    /// cache (US-672) must skip it too.
    /// </summary>
    [HttpGet("live")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> GetLive([FromQuery] string? site = null)
    {
        if (!TryProvider(site, out var provider, out var invalid))
            return invalid;
        try
        {
            var visitors = await provider.GetLiveVisitorCount();
            return Ok(new { visitors, lastMinutes = 30 });
        }
        catch (Exception ex)
        {
            return Unavailable(ex);
        }
    }
}
