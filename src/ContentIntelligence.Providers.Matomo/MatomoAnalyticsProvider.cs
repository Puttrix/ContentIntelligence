using System.Globalization;
using System.Text.Json;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// Implements IAnalyticsProvider against the Matomo Reporting API (TRD
/// section 6-7): site-wide totals for the Dashboard (US-670, PRD-v1 section 8)
/// and per-page figures for the Insights panel (US-671), matched by URL path,
/// each also for the comparable earlier window (US-1145) and over time (US-1148).
/// </summary>
public sealed class MatomoAnalyticsProvider(
    HttpClient httpClient,
    IOptions<MatomoOptions> options,
    MatomoSiteClock siteClock,
    ILogger<MatomoAnalyticsProvider> logger) : IAnalyticsProvider
{
    public async Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
    {
        var path = ToPath(url);
        var (matomoPeriod, matomoDate) = await ResolvePeriodAsync(period, window);
        var forms = await FindPageFormsAsync(path, matomoPeriod, matomoDate);
        if (forms.Count == 0)
            return null;

        // US-1233: every form of the page counted; rates weighted by visits, time on page by views.
        var visits = forms.Sum(f => f.NbVisits);
        var hits = forms.Sum(f => f.NbHits);
        return new PageAnalytics(
            Url: path,
            PageViews: hits,
            Visits: visits,
            BounceRate: Weighted(forms.Select(f => (ParsePercent(f.BounceRate), f.NbVisits))),
            AvgTimeOnPageSeconds: hits == 0 ? 0 : (int)Math.Round(forms.Sum(f => (double)f.AvgTimeOnPage * f.NbHits) / hits),
            ExitRate: Weighted(forms.Select(f => (ParsePercent(f.ExitRate), f.NbVisits))));
    }

    /// <summary>The average of <paramref name="rates"/> weighted by <c>Weight</c>; a plain first value when all weights are 0.</summary>
    private static double Weighted(IEnumerable<(double Rate, int Weight)> rates)
    {
        var list = rates.ToList();
        var total = list.Sum(r => r.Weight);
        return total == 0 ? list.FirstOrDefault().Rate : Math.Round(list.Sum(r => r.Rate * r.Weight) / total, 1);
    }

    /// <summary>
    /// Every form of the page Matomo has data for (US-1233, GitHub issue #6), most viewed first, asked
    /// in parallel. With <see cref="MatomoOptions.MergeUrlForms"/> off, only the first form found, as before.
    /// </summary>
    private async Task<IReadOnlyList<MatomoPageUrlEntry>> FindPageFormsAsync(string path, string matomoPeriod, string matomoDate)
    {
        if (!options.Value.MergeUrlForms)
            return await FindPageAsync(path, matomoPeriod, matomoDate) is { } entry ? [entry] : [];
        var found = await Task.WhenAll(PathCandidates(path).Select(c => FetchPageUrlAsync(c, matomoPeriod, matomoDate)));
        // "/about/" and "/about/index" can find the same row; count it once.
        return found.OfType<MatomoPageUrlEntry>().DistinctBy(e => e.Url).OrderByDescending(e => e.NbHits).ToList();
    }

    /// <summary>A Matomo segment matching any of the page's forms (a comma is "or" in Matomo segments).</summary>
    private static string? SegmentFor(string dimension, IReadOnlyList<MatomoPageUrlEntry> forms) =>
        forms.Count == 0 || forms.Any(f => f.Url is null)
            ? null
            : string.Join(",", forms.Select(f => dimension + "==" + Uri.EscapeDataString(f.Url!)));

    /// <summary>
    /// The key that makes URL forms of one page equal (US-1233): "/about", "/about/" and "/about/index"
    /// all become "/about"; the root stays "/". Case and query string are left alone.
    /// </summary>
    internal static string UrlFormKey(string path)
    {
        var key = path.EndsWith("/index", StringComparison.Ordinal) ? path[..^"index".Length] : path;
        key = key.TrimEnd('/');
        return key.Length == 0 ? "/" : key;
    }

    /// <summary>The URL's path: absolute URLs lose scheme and host; query and fragment are dropped.</summary>
    private static string ToPath(string url)
    {
        var path = Uri.TryCreate(url, UriKind.Absolute, out var absolute) && absolute.Scheme is "http" or "https"
            ? absolute.AbsolutePath
            : url.Split('?', '#')[0];
        return path.StartsWith('/') ? path : "/" + path;
    }

    /// <summary>
    /// Matomo matches Actions.getPageUrl on the path (scheme and host are ignored), but
    /// "/about" and "/about/" are different pages to it, and CMSes and tracked URLs
    /// don't always agree on the trailing slash. Matomo also files a URL ending in a slash
    /// under an "index" page ("/about/" is "/about/index"), which only that form finds.
    /// So try each candidate in turn until one has data.
    /// </summary>
    private async Task<MatomoPageUrlEntry?> FindPageAsync(string path, string matomoPeriod, string matomoDate)
    {
        foreach (var candidate in PathCandidates(path))
        {
            if (await FetchPageUrlAsync(candidate, matomoPeriod, matomoDate) is { } entry)
                return entry;
        }
        return null;
    }

    /// <summary>The path as given, its "/index" form, then the other trailing-slash form (the root has no other form).</summary>
    private static IEnumerable<string> PathCandidates(string path)
    {
        yield return path;
        yield return path.EndsWith('/') ? path + "index" : path + "/index";
        if (path != "/")
            yield return path.EndsWith('/') ? path.TrimEnd('/') : path + "/";
    }

    private async Task<MatomoPageUrlEntry?> FetchPageUrlAsync(string path, string matomoPeriod, string matomoDate)
    {
        var matomoOptions = options.Value;

        using var request = new HttpRequestMessage(HttpMethod.Post, "index.php")
        {
            Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["module"] = "API",
                ["method"] = "Actions.getPageUrl",
                ["idSite"] = matomoOptions.SiteId.ToString(),
                ["period"] = matomoPeriod,
                ["date"] = matomoDate,
                ["pageUrl"] = path,
                ["format"] = "JSON",
                ["token_auth"] = matomoOptions.ApiToken,
            }),
        };

        logger.LogInformation(
            "Requesting Matomo Actions.getPageUrl for site {SiteId}, period {Period}/{Date}, page {Path}",
            matomoOptions.SiteId, matomoPeriod, matomoDate, path);

        using var response = await httpClient.SendAsync(request);
        using var document = await ReadMatomoJsonAsync(response, "Actions.getPageUrl", matomoPeriod, matomoDate);

        // An array (empty when Matomo has no row for the page); errors come back as a
        // {"result":"error","message":...} object instead.
        if (document.RootElement.ValueKind == JsonValueKind.Object)
        {
            var message = document.RootElement.TryGetProperty("message", out var messageProp)
                ? messageProp.GetString()
                : null;
            throw new MatomoApiException($"Matomo API error: {message}");
        }

        var entries = document.RootElement.Deserialize<List<MatomoPageUrlEntry>>() ?? [];
        return entries.FirstOrDefault(IsPage);
    }

    public async Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
    {
        var summary = await FetchVisitsSummaryAsync(period, window);

        var bounceRate = summary.NbVisits > 0
            ? Math.Round((double)summary.BounceCount / summary.NbVisits * 100, 1)
            : 0.0;

        return new SiteSummary(
            Visits: summary.NbVisits,
            PageViews: summary.NbActions,
            UniqueVisitors: summary.NbUniqVisitors,
            BounceRate: bounceRate,
            AvgTimeOnSiteSeconds: summary.AvgTimeOnSite,
            GoalsConverted: summary.NbVisitsConverted);
    }

    public async Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period)
    {
        var now = await siteClock.NowAsync(FetchSiteTimeZoneAsync);
        var (from, to) = MatomoSiteClock.Days(period, DateOnly.FromDateTime(now));

        if (from == to)
        {
            // One day: per hour. Labels are the hour ("00".."23") in the site's time zone;
            // Matomo leaves out hours without visits, and today's series stops at this hour.
            using var hours = await FetchReportAsync("VisitTime.getVisitInformationPerServerTime", new()
            {
                ["period"] = "day",
                ["date"] = MatomoSiteClock.Format(from),
                ["hideFutureHoursWhenToday"] = "1",
                ["filter_limit"] = "-1",
            });
            var byHour = hours.RootElement.EnumerateArray()
                .ToDictionary(row => int.Parse(row.GetProperty("label").GetString()!, CultureInfo.InvariantCulture));
            var lastHour = from == DateOnly.FromDateTime(now) ? now.Hour : 23;
            return new VisitsOverTime(TimeInterval.Hour, Enumerable.Range(0, lastHour + 1)
                .Select(hour => byHour.TryGetValue(hour, out var row)
                    ? new VisitsPoint(from.ToDateTime(new TimeOnly(hour, 0)), ReadInt(row, "nb_visits"), ReadInt(row, "nb_actions"))
                    : new VisitsPoint(from.ToDateTime(new TimeOnly(hour, 0)), 0, 0))
                .ToList());
        }

        // Several days: one VisitsSummary row per day, keyed by date ([] for a day without visits).
        using var days = await FetchReportAsync("VisitsSummary.get", new()
        {
            ["period"] = "day",
            ["date"] = $"{MatomoSiteClock.Format(from)},{MatomoSiteClock.Format(to)}",
        });
        return Daily(from, to, days.RootElement, day =>
            day.ValueKind == JsonValueKind.Object ? (ReadInt(day, "nb_visits"), ReadInt(day, "nb_actions")) : (0, 0));
    }

    public async Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period)
    {
        var path = ToPath(url);
        var (from, to) = MatomoSiteClock.Days(period, await siteClock.TodayAsync(FetchSiteTimeZoneAsync));

        if (options.Value.MergeUrlForms)
        {
            // US-1233: every form's daily figures added up ("/about/" and "/about/index" are the same
            // Matomo row, so the "/index" form is left out when the plain slash form has data).
            var all = await Task.WhenAll(PathCandidates(path).Select(c => FetchPageDailyAsync(c, from, to)));
            var candidates = PathCandidates(path).ToList();
            var withData = all.Select((s, i) => (Series: s, Path: candidates[i]))
                .Where(x => x.Series.Points.Any(p => p.Visits > 0 || p.PageViews > 0))
                .ToList();
            var paths = withData.Select(x => x.Path).ToHashSet();
            withData = withData.Where(x => !(x.Path.EndsWith("/index", StringComparison.Ordinal) && paths.Contains(x.Path[..^"index".Length]))).ToList();
            if (withData.Count == 0)
                return all[0];
            return new VisitsOverTime(TimeInterval.Day, withData[0].Series.Points
                .Select((point, i) => point with
                {
                    Visits = withData.Sum(x => x.Series.Points[i].Visits),
                    PageViews = withData.Sum(x => x.Series.Points[i].PageViews),
                })
                .ToList());
        }

        // As in GetPageAnalytics: try each path form until one has data.
        var series = await FetchPageDailyAsync(path, from, to);
        foreach (var candidate in PathCandidates(path).Skip(1))
        {
            if (series.Points.Any(p => p.Visits > 0 || p.PageViews > 0))
                break;
            var other = await FetchPageDailyAsync(candidate, from, to);
            if (other.Points.Any(p => p.Visits > 0 || p.PageViews > 0))
                return other;
        }
        return series;
    }

    private async Task<VisitsOverTime> FetchPageDailyAsync(string path, DateOnly from, DateOnly to)
    {
        // Keyed by date: [] for a day without the page, else a one-row array.
        using var days = await FetchReportAsync("Actions.getPageUrl", new()
        {
            ["period"] = "day",
            ["date"] = $"{MatomoSiteClock.Format(from)},{MatomoSiteClock.Format(to)}",
            ["pageUrl"] = path,
        });
        return Daily(from, to, days.RootElement, day =>
            day.ValueKind == JsonValueKind.Array && day.EnumerateArray().FirstOrDefault(row => row.TryGetProperty("url", out _)) is
                { ValueKind: JsonValueKind.Object } row
                ? (ReadInt(row, "nb_visits"), ReadInt(row, "nb_hits"))
                : (0, 0));
    }

    /// <summary>One point per day from..to, read from Matomo's {"yyyy-MM-dd": ...} object; missing days are zeros.</summary>
    private static VisitsOverTime Daily(DateOnly from, DateOnly to, JsonElement byDate, Func<JsonElement, (int Visits, int PageViews)> read)
    {
        var points = new List<VisitsPoint>();
        for (var day = from; day <= to; day = day.AddDays(1))
        {
            var (visits, pageViews) = byDate.TryGetProperty(MatomoSiteClock.Format(day), out var row) ? read(row) : (0, 0);
            points.Add(new VisitsPoint(day.ToDateTime(TimeOnly.MinValue), visits, pageViews));
        }
        return new VisitsOverTime(TimeInterval.Day, points);
    }

    public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5) =>
        FetchTrafficSourcesAsync(period, segment: null, top);

    public async Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5)
    {
        // The entryPageUrl segment compares whole tracked URLs, host included, while pages are
        // matched by path (ADR-009) - so look up the URL Matomo tracked for this path first.
        var (matomoPeriod, matomoDate) = await ResolvePeriodAsync(period, PeriodWindow.Current);
        var segment = SegmentFor("entryPageUrl", await FindPageFormsAsync(ToPath(url), matomoPeriod, matomoDate));
        if (segment is null)
            return TrafficSources.Empty;

        // Segment values are URL-encoded inside the segment definition (Matomo's segment syntax).
        return await FetchTrafficSourcesAsync(period, segment, top);
    }

    private async Task<TrafficSources> FetchTrafficSourcesAsync(ReportPeriod period, string? segment, int top)
    {
        var (matomoPeriod, matomoDate) = await ResolvePeriodAsync(period, PeriodWindow.Current);
        Dictionary<string, string> Parameters(int limit)
        {
            var parameters = new Dictionary<string, string>
            {
                ["period"] = matomoPeriod,
                ["date"] = matomoDate,
                ["filter_limit"] = limit.ToString(CultureInfo.InvariantCulture),
            };
            if (segment is not null)
                parameters["segment"] = segment;
            return parameters;
        }

        // Matomo sorts each report by visits, most first.
        var typesTask = FetchReportAsync("Referrers.getReferrerType", Parameters(-1));
        var websitesTask = FetchReportAsync("Referrers.getWebsites", Parameters(top));
        var campaignsTask = FetchReportAsync("Referrers.getCampaigns", Parameters(top));
        var assistantsTask = FetchAiAssistantsAsync(Parameters(top));
        using var types = await typesTask;
        using var websites = await websitesTask;
        using var campaigns = await campaignsTask;
        var assistants = await assistantsTask;

        var byChannel = types.RootElement.EnumerateArray()
            .GroupBy(ToChannel)
            .ToDictionary(g => g.Key, g => g.Sum(row => ReadInt(row, "nb_visits")));
        var channels = Enum.GetValues<TrafficChannel>()
            .Where(c => c switch
            {
                TrafficChannel.Other => byChannel.ContainsKey(c),
                TrafficChannel.AiAssistants => assistants is not null || byChannel.ContainsKey(c),
                _ => true,
            })
            .Select(c => new ChannelVisits(c, byChannel.GetValueOrDefault(c)))
            .ToList();

        return new TrafficSources(channels, Referrers(websites), Referrers(campaigns), assistants ?? [], AiAssistantsAvailable: assistants is not null);

        static List<ReferrerVisits> Referrers(JsonDocument report) => report.RootElement.EnumerateArray()
            .Select(row => new ReferrerVisits(row.GetProperty("label").GetString()!, ReadInt(row, "nb_visits")))
            .ToList();
    }

    /// <summary>
    /// The top AI assistants (Referrers.getAIAssistants, US-1216), or null when this Matomo has no such
    /// report: it came with Matomo 5.5, and older versions answer "method does not exist".
    /// </summary>
    private async Task<List<ReferrerVisits>?> FetchAiAssistantsAsync(Dictionary<string, string> parameters)
    {
        try
        {
            using var report = await FetchReportAsync("Referrers.getAIAssistants", parameters);
            return report.RootElement.EnumerateArray()
                .Select(row => new ReferrerVisits(row.GetProperty("label").GetString()!, ReadInt(row, "nb_visits")))
                .ToList();
        }
        catch (MatomoApiException ex) when (ex.Message.Contains("does not exist", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }
    }

    /// <summary>
    /// A channel row's channel, by the segment Matomo names it with (referrerType==search, …==ai for AI
    /// assistants, US-1216); rows without one by their referrer_type id. Types Matomo adds later count as Other.
    /// </summary>
    private static TrafficChannel ToChannel(JsonElement row) =>
        row.TryGetProperty("segment", out var segment) && segment.GetString() is { } s && s.StartsWith("referrerType==", StringComparison.Ordinal)
            ? ToChannel(s["referrerType==".Length..])
            : ToChannel(ReadInt(row, "referrer_type"));

    /// <summary>Matomo's referrer type names, as in its segments (referrerType==search) and Transitions' shortName.</summary>
    private static TrafficChannel ToChannel(string name) => name switch
    {
        "direct" => TrafficChannel.Direct,
        "search" => TrafficChannel.Search,
        "website" => TrafficChannel.Websites,
        "campaign" => TrafficChannel.Campaigns,
        "social" => TrafficChannel.Social,
        "ai" => TrafficChannel.AiAssistants,
        _ => TrafficChannel.Other,
    };

    /// <summary>Matomo's referrer_type ids (Referrers plugin), for rows that don't name their segment.</summary>
    private static TrafficChannel ToChannel(int referrerType) => referrerType switch
    {
        1 => TrafficChannel.Direct,
        2 => TrafficChannel.Search,
        3 => TrafficChannel.Websites,
        6 => TrafficChannel.Campaigns,
        7 => TrafficChannel.Social,
        _ => TrafficChannel.Other,
    };

    /// <summary>Matomo has returned counters both as numbers and as numeric strings (e.g. hourly nb_actions).</summary>
    private static int ReadInt(JsonElement row, string name) =>
        !row.TryGetProperty(name, out var value) ? 0
        : value.ValueKind == JsonValueKind.String ? int.Parse(value.GetString()!, CultureInfo.InvariantCulture)
        : value.GetInt32();

    /// <summary>
    /// Whether a Matomo answer is PHP's time-limit error (US-1382): HTTP 500 with an HTML page, or
    /// text where JSON should be, saying "Maximum execution time of N seconds exceeded".
    /// </summary>
    internal static bool IsTimeLimit(string body) => body.Contains("Maximum execution time", StringComparison.OrdinalIgnoreCase);

    /// <summary>
    /// Matomo's JSON answer. Matomo's time limit becomes <see cref="AnalyticsTimeLimitException"/>,
    /// with a warning naming the method and period (never the token); any other HTTP error throws
    /// as before. The client buffers responses, so the body can be read again after a failed parse.
    /// </summary>
    private async Task<JsonDocument> ReadMatomoJsonAsync(HttpResponseMessage response, string method, string? period, string? date)
    {
        if (!response.IsSuccessStatusCode)
        {
            if (IsTimeLimit(await response.Content.ReadAsStringAsync()))
                throw TimeLimit(method, period, date, null);
            response.EnsureSuccessStatusCode();
        }
        try
        {
            return JsonDocument.Parse(await response.Content.ReadAsStreamAsync());
        }
        catch (JsonException ex)
        {
            if (IsTimeLimit(await response.Content.ReadAsStringAsync()))
                throw TimeLimit(method, period, date, ex);
            throw;
        }
    }

    private AnalyticsTimeLimitException TimeLimit(string method, string? period, string? date, Exception? inner)
    {
        logger.LogWarning(
            "Matomo ran out of time building {Method} for site {SiteId}, period {Period}/{Date}; processing reports by cron avoids this",
            method, options.Value.SiteId, period ?? "-", date ?? "-");
        return new AnalyticsTimeLimitException(inner);
    }

    /// <summary>POSTs a Reporting API call (token kept out of URLs) and throws on Matomo's error object.</summary>
    internal async Task<JsonDocument> FetchReportAsync(string method, Dictionary<string, string> parameters)
    {
        var matomoOptions = options.Value;
        parameters["module"] = "API";
        parameters["method"] = method;
        parameters["idSite"] = matomoOptions.SiteId.ToString();
        parameters["format"] = "JSON";

        logger.LogInformation(
            "Requesting Matomo {Method} for site {SiteId}, period {Period}/{Date}",
            method, matomoOptions.SiteId, parameters.GetValueOrDefault("period"), parameters.GetValueOrDefault("date"));

        parameters["token_auth"] = matomoOptions.ApiToken;
        using var request = new HttpRequestMessage(HttpMethod.Post, "index.php") { Content = new FormUrlEncodedContent(parameters) };
        using var response = await httpClient.SendAsync(request);
        var document = await ReadMatomoJsonAsync(response, method, parameters.GetValueOrDefault("period"), parameters.GetValueOrDefault("date"));
        if (document.RootElement.ValueKind == JsonValueKind.Object
            && document.RootElement.TryGetProperty("result", out var result) && result.GetString() == "error")
        {
            var message = document.RootElement.TryGetProperty("message", out var messageProp) ? messageProp.GetString() : null;
            document.Dispose();
            throw new MatomoApiException($"Matomo API error: {message}");
        }
        return document;
    }

    public async Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count)
    {
        var matomoOptions = options.Value;
        var (matomoPeriod, matomoDate) = await ResolvePeriodAsync(period, PeriodWindow.Current);

        using var request = new HttpRequestMessage(HttpMethod.Post, "index.php")
        {
            Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["module"] = "API",
                ["method"] = "Actions.getPageUrls",
                ["idSite"] = matomoOptions.SiteId.ToString(),
                ["period"] = matomoPeriod,
                ["date"] = matomoDate,
                ["flat"] = "1",
                // Real pages only (US-1155): Matomo folds low-traffic pages into "<path> - Others"
                // summary rows, which have no url and would otherwise top the list.
                ["filter_column"] = "url",
                ["filter_pattern"] = ".",
                ["filter_sort_column"] = "nb_hits",
                ["filter_sort_order"] = "desc",
                // Merging URL forms (US-1233) turns several rows into one, so ask for more.
                ["filter_limit"] = (options.Value.MergeUrlForms ? count * 3 + 10 : count).ToString(CultureInfo.InvariantCulture),
                ["format"] = "JSON",
                ["token_auth"] = matomoOptions.ApiToken,
            }),
        };

        logger.LogInformation(
            "Requesting Matomo Actions.getPageUrls for site {SiteId}, period {Period}/{Date}, top {Count}",
            matomoOptions.SiteId, matomoPeriod, matomoDate, count);

        using var response = await httpClient.SendAsync(request);
        using var document = await ReadMatomoJsonAsync(response, "Actions.getPageUrls", matomoPeriod, matomoDate);

        // Matomo returns a JSON array on success; an error comes back as a
        // {"result":"error","message":...} object instead of an array.
        if (document.RootElement.ValueKind == JsonValueKind.Object)
        {
            var message = document.RootElement.TryGetProperty("message", out var messageProp)
                ? messageProp.GetString()
                : null;
            throw new MatomoApiException($"Matomo API error: {message}");
        }

        var entries = document.RootElement.Deserialize<List<MatomoPageUrlEntry>>() ?? [];

        var pages = entries.Where(IsPage).ToList();
        if (!options.Value.MergeUrlForms)
            return pages.Take(count).Select(e => new PageTrafficSummary(e.Url!, e.NbHits, e.NbUniqVisitors, ParsePercent(e.BounceRate))).ToList();

        // US-1233: forms of one page on one host ("/about", "/about/", "/about/index") are one row,
        // shown with the most viewed form's URL. Unique visitors are added up, so a visitor who
        // saw two forms counts twice; Matomo can't say how many saw both.
        return pages
            .GroupBy(e => UrlFormGroup(e.Url!))
            .Select(g =>
            {
                var forms = g.OrderByDescending(e => e.NbHits).ToList();
                return new PageTrafficSummary(
                    Url: forms[0].Url!,
                    PageViews: forms.Sum(e => e.NbHits),
                    UniqueVisitors: forms.All(e => e.NbUniqVisitors is not null) ? forms.Sum(e => e.NbUniqVisitors!.Value) : null,
                    BounceRate: forms.Count == 1 ? ParsePercent(forms[0].BounceRate) : Weighted(forms.Select(e => (ParsePercent(e.BounceRate), e.NbVisits))));
            })
            .OrderByDescending(p => p.PageViews)
            .Take(count)
            .ToList();
    }

    /// <summary>
    /// Host, <see cref="UrlFormKey"/> and query: forms of one page on one host share it. A query string
    /// (e.g. "?pk_medium=email") keeps a row apart, as the Insights tab's lookup by path doesn't count it.
    /// </summary>
    internal static string UrlFormGroup(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var absolute)
            ? absolute.Host.ToLowerInvariant() + UrlFormKey(absolute.AbsolutePath) + absolute.Query
            : url;

    /// <summary>
    /// Without a <paramref name="count"/>, every page Matomo reports: its archives keep a few hundred
    /// rows per period (datatable_archiving_maximum_rows_actions) and fold the rest into "Others".
    /// </summary>
    public async Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null)
    {
        var (matomoPeriod, matomoDate) = await ResolvePeriodAsync(period, window);
        using var report = await FetchReportAsync("Actions.getPageUrls", new()
        {
            ["period"] = matomoPeriod,
            ["date"] = matomoDate,
            ["flat"] = "1",
            // Real pages only, as in GetTopPages (US-1155); most visits first.
            ["filter_column"] = "url",
            ["filter_pattern"] = ".",
            ["filter_sort_column"] = "nb_visits",
            ["filter_sort_order"] = "desc",
            ["filter_limit"] = count is { } n ? (options.Value.MergeUrlForms ? n * 3 + 10 : n).ToString(CultureInfo.InvariantCulture) : "-1",
        });

        // One row per path: the same page tracked on another host (e.g. a staging domain) counts once, first wins.
        var pages = report.RootElement.EnumerateArray()
            .Where(row => row.TryGetProperty("url", out var url) && url.ValueKind == JsonValueKind.String)
            .Select(row => new PageAnalytics(
                Url: ToPath(row.GetProperty("url").GetString()!),
                PageViews: ReadInt(row, "nb_hits"),
                Visits: ReadInt(row, "nb_visits"),
                BounceRate: ParsePercent(row.TryGetProperty("bounce_rate", out var bounce) ? bounce.GetString() : null),
                AvgTimeOnPageSeconds: ReadInt(row, "avg_time_on_page"),
                ExitRate: ParsePercent(row.TryGetProperty("exit_rate", out var exit) ? exit.GetString() : null)))
            .DistinctBy(page => page.Url);
        if (!options.Value.MergeUrlForms)
            return pages.Take(count ?? int.MaxValue).ToList();

        // US-1233: forms of one page ("/about", "/about/", "/about/index") are one page, under the
        // most visited form's path; views and visits added up, rates weighted by visits.
        return pages
            .GroupBy(page => UrlFormKey(page.Url))
            .Select(g =>
            {
                var forms = g.OrderByDescending(p => p.Visits).ToList();
                if (forms.Count == 1)
                    return forms[0];
                var hits = forms.Sum(p => p.PageViews);
                return forms[0] with
                {
                    PageViews = hits,
                    Visits = forms.Sum(p => p.Visits),
                    BounceRate = Weighted(forms.Select(p => (p.BounceRate, p.Visits))),
                    AvgTimeOnPageSeconds = hits == 0 ? 0 : (int)Math.Round(forms.Sum(p => (double)p.AvgTimeOnPageSeconds * p.PageViews) / hits),
                    ExitRate = Weighted(forms.Select(p => (p.ExitRate, p.Visits))),
                };
            })
            .OrderByDescending(p => p.Visits)
            .Take(count ?? int.MaxValue)
            .ToList();
    }

    public async Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
        await FetchGoalsAsync(await ResolvePeriodAsync(period, window), segment: null);

    public async Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
    {
        // As for traffic sources: the pageUrl segment compares whole tracked URLs, so find the one Matomo tracked.
        var resolved = await ResolvePeriodAsync(period, window);
        var segment = SegmentFor("pageUrl", await FindPageFormsAsync(ToPath(url), resolved.Period, resolved.Date));
        if (segment is null)
        {
            var (_, configured) = await FetchGoalDefinitionsAsync();
            return GoalsReport.None with { GoalsConfigured = configured };
        }
        return await FetchGoalsAsync(resolved, segment);
    }

    /// <summary>
    /// The totals (Goals.get) and each goal's figures (Goals.get with idGoal; a shop's orders as
    /// "ecommerceOrder"), fetched in parallel. Matomo processes a new segment once, which can take a while.
    /// </summary>
    private async Task<GoalsReport> FetchGoalsAsync((string Period, string Date) resolved, string? segment)
    {
        Dictionary<string, string> Parameters(string? idGoal)
        {
            var parameters = new Dictionary<string, string> { ["period"] = resolved.Period, ["date"] = resolved.Date };
            if (idGoal is not null)
                parameters["idGoal"] = idGoal;
            if (segment is not null)
                parameters["segment"] = segment;
            return parameters;
        }

        var (definitions, configured) = await FetchGoalDefinitionsAsync();
        var totalsTask = FetchReportAsync("Goals.get", Parameters(null));
        var goalTasks = definitions.Select(async d =>
        {
            using var report = await FetchReportAsync("Goals.get", Parameters(d.Id));
            return GoalFrom(d.Id, d.Name, report.RootElement);
        }).ToList();
        using var totals = await totalsTask;
        var goals = await Task.WhenAll(goalTasks);

        return new GoalsReport(
            Conversions: ReadInt(totals.RootElement, "nb_conversions"),
            ConversionRate: ParsePercent(ReadString(totals.RootElement, "conversion_rate")),
            Revenue: ReadDouble(totals.RootElement, "revenue"),
            Goals: goals.OrderByDescending(g => g.Conversions).ToList(),
            GoalsConfigured: configured);
    }

    private static GoalConversions GoalFrom(string id, string name, JsonElement row) =>
        new(id, name, ReadInt(row, "nb_conversions"), ParsePercent(ReadString(row, "conversion_rate")), ReadDouble(row, "revenue"));

    /// <summary>The site's goals (Goals.getGoals), plus its ecommerce orders when it is a shop; and whether any goal is set up.</summary>
    private async Task<(List<(string Id, string Name)> Goals, bool Configured)> FetchGoalDefinitionsAsync()
    {
        var goalsTask = FetchReportAsync("Goals.getGoals", []);
        var siteTask = FetchReportAsync("SitesManager.getSiteFromId", []);
        using var goals = await goalsTask;
        using var site = await siteTask;

        // An object keyed by idgoal on some Matomo versions, an array on others.
        var rows = goals.RootElement.ValueKind switch
        {
            JsonValueKind.Array => goals.RootElement.EnumerateArray().ToList(),
            JsonValueKind.Object => goals.RootElement.EnumerateObject().Select(p => p.Value).ToList(),
            _ => [],
        };
        var list = rows
            .Select(g => (Id: ReadString(g, "idgoal") ?? "", Name: ReadString(g, "name") ?? ""))
            .Where(g => g.Id != "")
            .ToList();
        var configured = list.Count > 0;
        if (ReadString(site.RootElement, "ecommerce") == "1") // "1" or 1, depending on the Matomo version
            list.Add(("ecommerceOrder", "Ecommerce orders"));
        return (list, configured);
    }

    public async Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
        await FetchEventsAsync(await ResolvePeriodAsync(period, window), segment: null, top);

    public async Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10)
    {
        // The eventUrl segment (the page an event was sent from) compares whole URLs, as pageUrl
        // does, so use the URL Matomo tracked for the page. Unlike pageUrl it doesn't count the
        // events a visit sent from its other pages.
        var resolved = await ResolvePeriodAsync(period, window);
        var segment = SegmentFor("eventUrl", await FindPageFormsAsync(ToPath(url), resolved.Period, resolved.Date));
        if (segment is null)
            return EventsReport.None;
        return await FetchEventsAsync(resolved, segment, top);
    }

    /// <summary>
    /// Every category and action (Events.getCategory, flattened with the action as its second
    /// dimension), for the total and the top ones, and the top names (Events.getName), in parallel.
    /// </summary>
    private async Task<EventsReport> FetchEventsAsync((string Period, string Date) resolved, string? segment, int top)
    {
        Dictionary<string, string> Parameters(params (string Key, string Value)[] extra)
        {
            var parameters = new Dictionary<string, string> { ["period"] = resolved.Period, ["date"] = resolved.Date };
            foreach (var (key, value) in extra)
                parameters[key] = value;
            if (segment is not null)
                parameters["segment"] = segment;
            return parameters;
        }

        var categoriesTask = FetchReportAsync("Events.getCategory",
            Parameters(("secondaryDimension", "eventAction"), ("flat", "1"), ("filter_limit", "-1")));
        var namesTask = FetchReportAsync("Events.getName",
            Parameters(("filter_sort_column", "nb_events"), ("filter_limit", top.ToString(CultureInfo.InvariantCulture))));
        using var categories = await categoriesTask;
        using var names = await namesTask;

        var events = Rows(categories.RootElement)
            .Select(r => new EventCount(
                Category: ReadString(r, "Events_EventCategory") ?? ReadString(r, "label") ?? "",
                Action: ReadString(r, "Events_EventAction") ?? "",
                Events: ReadInt(r, "nb_events"),
                Visits: ReadInt(r, "nb_visits"),
                Value: ReadDouble(r, "sum_event_value")))
            .ToList();
        if (events.Count == 0)
            return EventsReport.None;

        return new EventsReport(
            Events: events.Sum(e => e.Events),
            TopEvents: events.OrderByDescending(e => e.Events).Take(top).ToList(),
            TopNames: Rows(names.RootElement)
                .Select(r => new EventNameCount(ReadString(r, "label") ?? "", ReadInt(r, "nb_events")))
                .OrderByDescending(n => n.Events)
                .Take(top)
                .ToList());

    }

    public async Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) =>
        await FetchAudienceAsync(await ResolvePeriodAsync(period, PeriodWindow.Current), segment: null, top);

    public async Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5)
    {
        // As for goals: the visits that viewed the page, by the pageUrl segment on the URL Matomo tracked.
        var resolved = await ResolvePeriodAsync(period, PeriodWindow.Current);
        var segment = SegmentFor("pageUrl", await FindPageFormsAsync(ToPath(url), resolved.Period, resolved.Date));
        return segment is null
            ? AudienceReport.None
            : await FetchAudienceAsync(resolved, segment, top);
    }

    /// <summary>
    /// Device types (every one, for the total), browsers, operating system families, countries and
    /// regions, in parallel. Rows without visits are left out (Matomo lists every device type).
    /// </summary>
    private async Task<AudienceReport> FetchAudienceAsync((string Period, string Date) resolved, string? segment, int top)
    {
        Task<JsonDocument> Report(string method, bool all = false)
        {
            var parameters = new Dictionary<string, string>
            {
                ["period"] = resolved.Period,
                ["date"] = resolved.Date,
                ["filter_sort_column"] = "nb_visits",
                ["filter_limit"] = all ? "-1" : top.ToString(CultureInfo.InvariantCulture),
            };
            if (segment is not null)
                parameters["segment"] = segment;
            return FetchReportAsync(method, parameters);
        }

        var typesTask = Report("DevicesDetection.getType", all: true);
        var browsersTask = Report("DevicesDetection.getBrowsers");
        var osTask = Report("DevicesDetection.getOsFamilies");
        var countriesTask = Report("UserCountry.getCountry");
        var regionsTask = Report("UserCountry.getRegion");
        using var types = await typesTask;
        using var browsers = await browsersTask;
        using var os = await osTask;
        using var countries = await countriesTask;
        using var regions = await regionsTask;

        List<DimensionVisits> Dimension(JsonDocument report, int take) => Rows(report.RootElement)
            .Select(r => new DimensionVisits(ReadString(r, "label") ?? "", ReadInt(r, "nb_visits")))
            .Where(d => d.Visits > 0)
            .OrderByDescending(d => d.Visits)
            .Take(take)
            .ToList();

        var deviceTypes = Dimension(types, int.MaxValue);
        var regionRows = Dimension(regions, top);
        var visits = deviceTypes.Sum(d => d.Visits); // every visit has a device type, "Unknown" included
        if (visits == 0)
            return AudienceReport.None;
        return new AudienceReport(
            Visits: visits,
            DeviceTypes: deviceTypes,
            Browsers: Dimension(browsers, top),
            OperatingSystems: Dimension(os, top),
            Countries: Rows(countries.RootElement)
                .Select(r => new CountryVisits(ReadString(r, "code") ?? "xx", ReadString(r, "label") ?? "", ReadInt(r, "nb_visits")))
                .Where(c => c.Visits > 0)
                .OrderByDescending(c => c.Visits)
                .Take(top)
                .ToList(),
            // Without a location database Matomo puts every visit in "Unknown"; that says nothing.
            Regions: regionRows.All(r => r.Label == "Unknown") ? [] : regionRows);
    }

    public async Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5)
    {
        // Transitions needs the exact URL Matomo tracked ("/about" and "/about/" differ), and takes one
        // URL only: with several forms of the page (US-1233), the most viewed one.
        var (matomoPeriod, matomoDate) = await ResolvePeriodAsync(period, PeriodWindow.Current);
        var entry = (await FindPageFormsAsync(ToPath(url), matomoPeriod, matomoDate)).FirstOrDefault();
        if (entry?.Url is null)
            return null;

        JsonDocument report;
        try
        {
            report = await FetchReportAsync("Transitions.getTransitionsForPageUrl", new Dictionary<string, string>
            {
                ["pageUrl"] = entry.Url,
                ["period"] = matomoPeriod,
                ["date"] = matomoDate,
                ["limitBeforeGrouping"] = top.ToString(CultureInfo.InvariantCulture),
            });
        }
        catch (MatomoApiException ex) when (ex.Message.Contains("NoDataForAction", StringComparison.Ordinal))
        {
            return null; // no page views of this URL in the period
        }
        catch (JsonException ex)
        {
            // Other text where JSON should be (Matomo's time limit is AnalyticsTimeLimitException, US-1382).
            throw new MatomoApiException("Matomo couldn't build the page flow for this period in time; a shorter period may work.", ex);
        }

        using (report)
        {
            var root = report.RootElement;
            var metrics = root.TryGetProperty("pageMetrics", out var m) ? m : default;
            List<FlowStep> Steps(string name, bool pages = false) =>
                root.TryGetProperty(name, out var list) && list.ValueKind == JsonValueKind.Array
                    ? list.EnumerateArray()
                        .Select(r => new FlowStep(pages ? FlowPath(ReadString(r, "label") ?? "") : ReadString(r, "label") ?? "", ReadInt(r, "referrals")))
                        .Where(s => s.Count > 0)
                        .ToList()
                    : [];
            int Metric(string name) => metrics.ValueKind == JsonValueKind.Object ? ReadInt(metrics, name) : 0;

            return new PageFlow(
                PageViews: Metric("pageviews"),
                Entries: Metric("entries"),
                Exits: Metric("exits"),
                Loops: Metric("loops"),
                PreviousPages: Steps("previousPages", pages: true),
                EntrySources: root.TryGetProperty("referrers", out var referrers) && referrers.ValueKind == JsonValueKind.Array
                    ? referrers.EnumerateArray()
                        .Select(r => new FlowEntrySource(ToChannel(ReadString(r, "shortName") ?? ""), ReadInt(r, "visits")))
                        .Where(s => s.Visits > 0)
                        .OrderByDescending(s => s.Visits)
                        .ToList()
                    : [],
                PreviousSiteSearches: Steps("previousSiteSearches"),
                FollowingPages: Steps("followingPages", pages: true),
                FollowingSiteSearches: Steps("followingSiteSearches"),
                Outlinks: Steps("outlinks"),
                Downloads: Steps("downloads"));
        }

        // Transitions labels pages without the scheme ("example.test/about"); "Others" groups the rest.
        static string FlowPath(string label)
        {
            if (label == "Others")
                return label;
            var slash = label.IndexOf('/');
            return slash < 0 ? "/" : label[slash..];
        }
    }

    public async Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10)
    {
        // Matomo's site search tracking is a per-site setting (Websites > Manage > Site search).
        using (var site = await FetchReportAsync("SitesManager.getSiteFromId", []))
        {
            if (ReadString(site.RootElement, "sitesearch") == "0")
                return SiteSearchReport.Disabled;
        }

        var (matomoPeriod, matomoDate) = await ResolvePeriodAsync(period, window);
        Dictionary<string, string> Parameters(params (string Key, string Value)[] extra)
        {
            var parameters = new Dictionary<string, string> { ["period"] = matomoPeriod, ["date"] = matomoDate };
            foreach (var (key, value) in extra)
                parameters[key] = value;
            return parameters;
        }
        var count = top.ToString(CultureInfo.InvariantCulture);

        var totalsTask = FetchReportAsync("Actions.get", Parameters());
        // Every no-result keyword, for their total; few on most sites.
        var noResultTask = FetchReportAsync("Actions.getSiteSearchNoResultKeywords",
            Parameters(("filter_sort_column", "nb_hits"), ("filter_limit", "-1")));
        var keywordsTask = top > 0
            ? FetchReportAsync("Actions.getSiteSearchKeywords", Parameters(("filter_sort_column", "nb_hits"), ("filter_limit", count)))
            : null;
        var pagesTask = top > 0
            ? FetchPagesAfterSearchAsync(Parameters(("flat", "1"), ("filter_sort_column", "nb_hits_following_search"), ("filter_limit", count)))
            : Task.FromResult<IReadOnlyList<PageAfterSearch>?>(null);
        using var totals = await totalsTask;
        using var noResult = await noResultTask;
        using var keywords = keywordsTask is null ? null : await keywordsTask;
        var pages = await pagesTask;

        var noResultKeywords = Rows(noResult.RootElement).Select(Keyword).ToList();
        return new SiteSearchReport(
            Enabled: true,
            Searches: ReadInt(totals.RootElement, "nb_searches"),
            TopKeywords: keywords is null ? [] : Rows(keywords.RootElement).Select(Keyword).OrderByDescending(k => k.Searches).Take(top).ToList(),
            NoResultSearches: noResultKeywords.Sum(k => k.Searches),
            NoResultKeywords: noResultKeywords.OrderByDescending(k => k.Searches).Take(top).ToList(),
            PagesAfterSearch: pages);

        static SearchKeyword Keyword(JsonElement r) =>
            new(ReadString(r, "label") ?? "", ReadInt(r, "nb_hits"), ParsePercent(ReadString(r, "exit_rate")));
    }

    /// <summary>
    /// The pages opened after a search, by title (Actions.getPageTitlesFollowingSiteSearch). Not by URL:
    /// flattening that report for a month of the Demo's ~217,000 page views exceeds Matomo's 30-second
    /// limit, while titles take under a second. Null when Matomo doesn't offer or can't build the report,
    /// so the rest of the site search still shows.
    /// </summary>
    private async Task<IReadOnlyList<PageAfterSearch>?> FetchPagesAfterSearchAsync(Dictionary<string, string> parameters)
    {
        try
        {
            using var report = await FetchReportAsync("Actions.getPageTitlesFollowingSiteSearch", parameters);
            return Rows(report.RootElement)
                .Select(r => new PageAfterSearch((ReadString(r, "label") ?? "").Trim(), ReadInt(r, "nb_hits_following_search")))
                .Where(p => p.Title != "" && p.Visits > 0)
                .OrderByDescending(p => p.Visits)
                .ToList();
        }
        catch (Exception ex) when (ex is MatomoApiException or AnalyticsTimeLimitException or JsonException) // an error object, or Matomo's time limit
        {
            logger.LogWarning(ex, "Matomo couldn't report the pages opened after a site search");
            return null;
        }
    }

    private static IEnumerable<JsonElement> Rows(JsonElement root) =>
        root.ValueKind == JsonValueKind.Array ? root.EnumerateArray() : [];

    private static string? ReadString(JsonElement row, string name) =>
        row.TryGetProperty(name, out var value) ? value.ValueKind == JsonValueKind.String ? value.GetString() : value.ToString() : null;

    private static double ReadDouble(JsonElement row, string name) =>
        !row.TryGetProperty(name, out var value) ? 0
        : value.ValueKind == JsonValueKind.String ? double.TryParse(value.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d : 0
        : value.ValueKind == JsonValueKind.Number ? value.GetDouble() : 0;

    /// <summary>Minutes Matomo's Live.getCounters looks back for "live" visitors (US-698).</summary>
    public const int LiveWindowMinutes = 30;

    public Task<DateTime> GetSiteNow() => siteClock.NowAsync(FetchSiteTimeZoneAsync);

    public async Task<int> GetLiveVisitorCount()
    {
        var matomoOptions = options.Value;

        using var request = new HttpRequestMessage(HttpMethod.Post, "index.php")
        {
            Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["module"] = "API",
                ["method"] = "Live.getCounters",
                ["idSite"] = matomoOptions.SiteId.ToString(),
                ["lastMinutes"] = LiveWindowMinutes.ToString(),
                ["format"] = "JSON",
                ["token_auth"] = matomoOptions.ApiToken,
            }),
        };

        logger.LogInformation(
            "Requesting Matomo Live.getCounters for site {SiteId}, last {Minutes} minutes",
            matomoOptions.SiteId, LiveWindowMinutes);

        using var response = await httpClient.SendAsync(request);
        using var document = await ReadMatomoJsonAsync(response, "Live.getCounters", null, null);

        // Success is a one-element array: [{"visits":42,"actions":165,"visitors":36,"visitsConverted":1}];
        // an error comes back as a {"result":"error","message":...} object instead.
        if (document.RootElement.ValueKind == JsonValueKind.Object)
        {
            var message = document.RootElement.TryGetProperty("message", out var messageProp)
                ? messageProp.GetString()
                : null;
            throw new MatomoApiException($"Matomo API error: {message}");
        }

        if (document.RootElement.GetArrayLength() == 0
            || !document.RootElement[0].TryGetProperty("visitors", out var visitors))
        {
            return 0;
        }

        // Matomo has returned these counters both as numbers and as numeric strings.
        return visitors.ValueKind == JsonValueKind.String
            ? int.Parse(visitors.GetString()!, CultureInfo.InvariantCulture)
            : visitors.GetInt32();
    }

    /// <summary>
    /// A real page, not a "&lt;path&gt; - Others" summary row (US-1155): Matomo's archives fold
    /// low-traffic pages into those, and they carry no url.
    /// </summary>
    private static bool IsPage(MatomoPageUrlEntry entry) => entry.Url is not null;

    private static double ParsePercent(string? percent)
    {
        if (string.IsNullOrEmpty(percent))
            return 0.0;

        return double.TryParse(percent.TrimEnd('%'), NumberStyles.Float, CultureInfo.InvariantCulture, out var value)
            ? value
            : 0.0;
    }

    private async Task<MatomoVisitsSummaryResponse> FetchVisitsSummaryAsync(ReportPeriod period, PeriodWindow window)
    {
        var matomoOptions = options.Value;
        var (matomoPeriod, matomoDate) = await ResolvePeriodAsync(period, window);

        // POSTed, not query-string, so the token never ends up in web server
        // access logs (Matomo's own documented recommendation for token_auth).
        using var request = new HttpRequestMessage(HttpMethod.Post, "index.php")
        {
            Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["module"] = "API",
                ["method"] = "VisitsSummary.get",
                ["idSite"] = matomoOptions.SiteId.ToString(),
                ["period"] = matomoPeriod,
                ["date"] = matomoDate,
                ["format"] = "JSON",
                ["token_auth"] = matomoOptions.ApiToken,
            }),
        };

        logger.LogInformation(
            "Requesting Matomo VisitsSummary for site {SiteId}, period {Period}/{Date}",
            matomoOptions.SiteId, matomoPeriod, matomoDate);

        using var response = await httpClient.SendAsync(request);
        using var document = await ReadMatomoJsonAsync(response, "VisitsSummary.get", matomoPeriod, matomoDate);
        var summary = document.RootElement.Deserialize<MatomoVisitsSummaryResponse>(JsonSerializerOptions.Web)
            ?? throw new MatomoApiException("Matomo returned an empty response body.");

        if (summary.Result == "error")
            throw new MatomoApiException($"Matomo API error: {summary.Message}");

        return summary;
    }

    /// <summary>
    /// Matomo period/date for a window (US-1145): the current period uses Matomo's magic dates;
    /// earlier windows, Last week and Last month (US-1381) need explicit dates, computed from today
    /// in the site's time zone.
    /// </summary>
    internal async Task<(string Period, string Date)> ResolvePeriodAsync(ReportPeriod period, PeriodWindow window)
    {
        if (window == PeriodWindow.Current && !MatomoSiteClock.IsCalendar(period))
            return ToMatomoPeriod(period);
        var today = await siteClock.TodayAsync(FetchSiteTimeZoneAsync);
        return window == PeriodWindow.Current
            ? MatomoSiteClock.CalendarWindow(period.PresetPeriod!.Value, today)
            : MatomoSiteClock.PreviousWindow(period, today);
    }

    /// <summary>
    /// The site's time zone, or null when Matomo has none set. Throws (MatomoApiException) on
    /// Matomo's error object, so the clock doesn't cache UTC after a failed lookup (US-1355, C4).
    /// </summary>
    private async Task<string?> FetchSiteTimeZoneAsync()
    {
        using var document = await FetchReportAsync("SitesManager.getSiteFromId", []);
        return document.RootElement.ValueKind == JsonValueKind.Object
            && document.RootElement.TryGetProperty("timezone", out var zone) && zone.ValueKind == JsonValueKind.String
            ? zone.GetString()
            : null;
    }

    /// <summary>
    /// Maps a dashboard date range preset to Matomo's period/date query params.
    /// Last7Days/Last30Days use period=range so VisitsSummary.get returns one aggregated
    /// row instead of per-day rows, with Matomo's "previousN" magic date: the N days
    /// ending yesterday ("lastN" would include today - Putte, 2026-11-04, US-1144).
    /// A custom range (US-1211, ADR-012) is a day, or a range of explicit dates.
    /// Last week and Last month need the site's today, so <see cref="ResolvePeriodAsync"/> handles them.
    /// </summary>
    private static (string Period, string Date) ToMatomoPeriod(ReportPeriod period) => period.PresetPeriod switch
    {
        null => period.From == period.To
            ? ("day", MatomoSiteClock.Format(period.From))
            : ("range", $"{MatomoSiteClock.Format(period.From)},{MatomoSiteClock.Format(period.To)}"),
        AnalyticsPeriod.Today => ("day", "today"),
        AnalyticsPeriod.Yesterday => ("day", "yesterday"),
        AnalyticsPeriod.Last7Days => ("range", "previous7"),
        AnalyticsPeriod.Last30Days => ("range", "previous30"),
        AnalyticsPeriod.ThisMonth => ("month", "today"),
        _ => throw new ArgumentOutOfRangeException(nameof(period), period, "Unknown AnalyticsPeriod."),
    };
}
