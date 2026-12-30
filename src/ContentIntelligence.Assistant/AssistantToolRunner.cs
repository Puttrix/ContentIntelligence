using System.Globalization;
using System.Text;
using ContentIntelligence.Application.Insights;
using ContentIntelligence.Application.Status;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Assistant;

/// <summary>
/// Runs the assistant tools (ADR-018, US-1364) with the same services as the dashboard: the (cached) analytics
/// provider per site and the page-status rules, so the figures match. Every answer is short labelled text that
/// names its period and site, and never more than <see cref="MaxLength"/> characters. Tools never throw:
/// a problem (not configured, page unknown, Matomo down) comes back as a one-line explanation.
/// </summary>
public sealed class AssistantToolRunner(
    IAnalyticsProvider analyticsProvider,
    IAnalyticsProviderFactory? sites = null,
    IOptions<PageStatusOptions>? pageStatusOptions = null,
    IAssistantPageResolver? pageResolver = null,
    ILogger<AssistantToolRunner>? logger = null,
    IAnalyticsSiteNames? siteNames = null)
{
    /// <summary>The longest answer, in characters: enough for the figures, small enough for a model's context.</summary>
    public const int MaxLength = 2000;

    /// <summary>The most pages <see cref="TopPagesAsync"/> lists.</summary>
    public const int MaxTopPages = 20;

    private const int MaxUrlLength = 2048;
    private const string Footer = "Source: Matomo, via Content Intelligence. Quote figures with their period; don't estimate figures that aren't listed.";

    private readonly ILogger log = logger ?? NullLogger<AssistantToolRunner>.Instance;
    private PageStatusOptions StatusOptions => pageStatusOptions?.Value ?? new PageStatusOptions();

    /// <summary>Runs a tool by id with its arguments (an instance of the tool's <see cref="AssistantToolDefinition.ArgsType"/>).</summary>
    public Task<string> RunAsync(string toolId, object? args, AssistantToolContext context, CancellationToken cancellationToken = default) => toolId switch
    {
        AssistantToolIds.PageInsights => PageInsightsAsync(args as PageInsightsArgs ?? new(), context, cancellationToken),
        AssistantToolIds.SiteOverview => SiteOverviewAsync(args as SiteOverviewArgs ?? new(), context, cancellationToken),
        AssistantToolIds.PagesNeedingAttention => PagesNeedingAttentionAsync(args as PagesNeedingAttentionArgs ?? new(), context, cancellationToken),
        AssistantToolIds.TopPages => TopPagesAsync(args as TopPagesArgs ?? new(), context, cancellationToken),
        AssistantToolIds.TrafficSources => TrafficSourcesAsync(args as TrafficSourcesArgs ?? new(), context, cancellationToken),
        _ => Task.FromResult($"Unknown Content Intelligence tool: {toolId}."),
    };

    public async Task<string> PageInsightsAsync(PageInsightsArgs args, AssistantToolContext context, CancellationToken cancellationToken = default)
    {
        if (!AssistantPeriod.TryParse(args.Period, out var period, out var periodError))
            return periodError;

        // Which page: the URL given, else the content id, else the page the editor has open.
        var url = Blank(args.Url);
        string? name = null;
        var siteKey = Blank(args.Site);
        if (url is null && Blank(args.ContentId) is { } contentId)
        {
            if (pageResolver is null)
                return "Content ids can't be looked up here. Give the page's URL path instead, for example /about.";
            var page = await pageResolver.ResolveAsync(contentId, cancellationToken);
            if (page is null)
                return $"No page with content id {contentId} was found, or you may not read it.";
            if (page.Url is null)
                return $"\"{page.Name ?? contentId}\" has no public URL yet (it may be unpublished), so Matomo has no figures for it.";
            (url, name, siteKey) = (page.Url, page.Name, siteKey ?? page.SiteKey);
        }
        if (url is null)
        {
            if (context.OpenPageName is not null && context.OpenPageUrl is null)
                return $"\"{context.OpenPageName}\" has no public URL yet (it may be unpublished), so Matomo has no figures for it yet.";
            (url, name) = (context.OpenPageUrl, context.OpenPageName);
        }
        if (url is null)
            return "No page given: open a page in the CMS, or give the page's URL path, for example /about.";
        if (url.Length > MaxUrlLength)
            return $"That URL is too long (at most {MaxUrlLength} characters).";
        string? note = null;
        if (name is null && Blank(args.Url) is not null)
        {
            var (matched, refusal) = await MatchUrlAsync(url, cancellationToken);
            if (refusal is not null)
                return refusal;
            if (matched is not null)
                (url, name, siteKey) = (matched.Url!, matched.Name, siteKey ?? matched.SiteKey);
            else if (pageResolver?.ResolvesUrls == true)
                note = $"No page in the CMS has the URL {url}; these are Matomo's figures for that address as given.";
        }
        if (!TryProvider(siteKey ?? context.SiteKey, out var provider, out var siteName, out var siteKeyUsed, out var siteError))
            return siteError;
        siteName = await SiteLabelAsync(siteKeyUsed, siteName, cancellationToken);

        return await Guard(async () =>
        {
            var insight = await PageInsights.GetPageAsync(provider, url, period, StatusOptions);
            var title = name is null ? insight.Url : $"\"{name}\" ({insight.Url})";
            var text = new StringBuilder();
            text.AppendLine($"Page {title}, site {siteName}, period {AssistantPeriod.Describe(period)}.");
            if (note is not null)
                text.AppendLine(note);
            if (insight.Current is null && insight.Previous is null)
            {
                text.AppendLine("No figures: Matomo recorded no visits to this page in this period or the earlier one. It may be new, rarely visited, or not tracked.");
                return Finish(text);
            }
            var (now, before) = (insight.Current, insight.Previous);
            text.AppendLine($"Visits: {Number(now?.Visits ?? 0)}{Compare(now?.Visits ?? 0, before?.Visits)}");
            text.AppendLine($"Page views: {Number(now?.PageViews ?? 0)}{Compare(now?.PageViews ?? 0, before?.PageViews)}");
            if (now is not null && (now.BounceRate > 0 || now.ExitRate > 0 || now.AvgTimeOnPageSeconds > 0))
            {
                text.AppendLine($"Bounce rate: {Percent(now.BounceRate)}{Earlier(before is null ? null : Percent(before.BounceRate))}");
                text.AppendLine($"Average time on page: {Duration(now.AvgTimeOnPageSeconds)}{Earlier(before is null ? null : Duration(before.AvgTimeOnPageSeconds))}");
                text.AppendLine($"Exit rate: {Percent(now.ExitRate)}{Earlier(before is null ? null : Percent(before.ExitRate))}");
            }
            AppendStatus(text, insight.Status);
            return Finish(text);
        }, "page figures");
    }

    public async Task<string> SiteOverviewAsync(SiteOverviewArgs args, AssistantToolContext context, CancellationToken cancellationToken = default)
    {
        if (!AssistantPeriod.TryParse(args.Period, out var period, out var periodError))
            return periodError;
        if (!TryProvider(Blank(args.Site) ?? context.SiteKey, out var provider, out var siteName, out var siteKeyUsed, out var siteError))
            return siteError;
        siteName = await SiteLabelAsync(siteKeyUsed, siteName, cancellationToken);
        return await Guard(async () =>
        {
            var previousTask = PageInsights.OrNullOnFailure(() => provider.GetSiteSummary(period, PeriodWindow.Previous));
            var s = await provider.GetSiteSummary(period);
            var p = await previousTask;
            var text = new StringBuilder();
            text.AppendLine($"Site {siteName}, period {AssistantPeriod.Describe(period)}.");
            text.AppendLine($"Visits: {Number(s.Visits)}{Compare(s.Visits, p?.Visits)}");
            text.AppendLine($"Page views: {Number(s.PageViews)}{Compare(s.PageViews, p?.PageViews)}");
            text.AppendLine(s.UniqueVisitors is { } unique
                ? $"Unique visitors: {Number(unique)}{Compare(unique, p?.UniqueVisitors)}"
                : "Unique visitors: not calculated by Matomo for this period");
            text.AppendLine($"Bounce rate: {Percent(s.BounceRate)}{Earlier(p is null ? null : Percent(p.BounceRate))}");
            text.AppendLine($"Average time on site: {Duration(s.AvgTimeOnSiteSeconds)}{Earlier(p is null ? null : Duration(p.AvgTimeOnSiteSeconds))}");
            text.AppendLine($"Goal conversions: {Number(s.GoalsConverted)}{Compare(s.GoalsConverted, p?.GoalsConverted)}");
            return Finish(text);
        }, "site overview");
    }

    public async Task<string> PagesNeedingAttentionAsync(PagesNeedingAttentionArgs args, AssistantToolContext context, CancellationToken cancellationToken = default)
    {
        if (!AssistantPeriod.TryParse(args.Period, out var period, out var periodError))
            return periodError;
        if (!TryProvider(Blank(args.Site) ?? context.SiteKey, out var provider, out var siteName, out var siteKeyUsed, out var siteError))
            return siteError;
        siteName = await SiteLabelAsync(siteKeyUsed, siteName, cancellationToken);
        var options = StatusOptions;
        var count = Math.Clamp(options.AttentionPages, 1, PageStatusOptions.MaxAttentionPages);
        return await Guard(async () =>
        {
            var list = await PageInsights.GetAttentionAsync(provider, period, count, options);
            var head = $"Site {siteName}, period {AssistantPeriod.Describe(period)}. Judged the {list.Covered} most visited pages."
                + (list.LeftOut == 0 ? "" : $" {list.LeftOut} of them weren't judged: the analytics tool took too long for their day-by-day visits; asking again later may include more.");
            if (list.Pages.Count == 0)
                return Finish(new StringBuilder().AppendLine(head).AppendLine("None of them need attention or are worth watching."));
            var lines = list.Pages.Select((page, i) =>
            {
                var reasons = string.Join(" ", page.Status.Reasons.Where(r => r.Level != PageStatusLevel.Healthy).Select(r => r.Text));
                return $"{i + 1}. {page.Url}: {Level(page.Status.Level)}; visits {Number(page.Current?.Visits ?? 0)}"
                    + (page.Previous is null ? "" : $" (earlier {Number(page.Previous.Visits)})")
                    + (reasons.Length > 0 ? $". {reasons}" : ".");
            }).ToList();
            var flagged = list.Pages.Count == 1 ? "1 needs attention or is worth watching:" : $"{list.Pages.Count} need attention or are worth watching, most urgent first:";
            return FinishList($"{head} {flagged}", lines);
        }, "pages needing attention");
    }

    public async Task<string> TopPagesAsync(TopPagesArgs args, AssistantToolContext context, CancellationToken cancellationToken = default)
    {
        if (!AssistantPeriod.TryParse(args.Period, out var period, out var periodError))
            return periodError;
        if (!TryProvider(Blank(args.Site) ?? context.SiteKey, out var provider, out var siteName, out var siteKeyUsed, out var siteError))
            return siteError;
        siteName = await SiteLabelAsync(siteKeyUsed, siteName, cancellationToken);
        var count = Math.Clamp(args.Count ?? 10, 1, MaxTopPages);
        return await Guard(async () =>
        {
            var pages = await provider.GetTopPages(period, count);
            var head = $"Site {siteName}, period {AssistantPeriod.Describe(period)}. Top {pages.Count} pages by page views:";
            if (pages.Count == 0)
                return Finish(new StringBuilder().AppendLine(head).AppendLine("Matomo recorded no page views in this period."));
            var lines = pages.Select((p, i) =>
                $"{i + 1}. {p.Url}: {Number(p.PageViews)} page views, "
                + (p.UniqueVisitors is { } u ? $"{Number(u)} unique visitors, " : "")
                + $"bounce rate {Percent(p.BounceRate)}").ToList();
            return FinishList(head, lines);
        }, "top pages");
    }

    public async Task<string> TrafficSourcesAsync(TrafficSourcesArgs args, AssistantToolContext context, CancellationToken cancellationToken = default)
    {
        if (!AssistantPeriod.TryParse(args.Period, out var period, out var periodError))
            return periodError;
        var url = Blank(args.Url);
        if (url?.Length > MaxUrlLength)
            return $"That URL is too long (at most {MaxUrlLength} characters).";
        string? siteFromPage = null;
        if (url is not null)
        {
            var (matched, refusal) = await MatchUrlAsync(url, cancellationToken);
            if (refusal is not null)
                return refusal;
            if (matched is not null)
                (url, siteFromPage) = (matched.Url!, matched.SiteKey);
        }
        if (!TryProvider(Blank(args.Site) ?? siteFromPage ?? context.SiteKey, out var provider, out var siteName, out var siteKeyUsed, out var siteError))
            return siteError;
        siteName = await SiteLabelAsync(siteKeyUsed, siteName, cancellationToken);
        return await Guard(async () =>
        {
            var sources = url is null ? await provider.GetSiteTrafficSources(period) : await provider.GetPageTrafficSources(url, period);
            var total = sources.Channels.Sum(c => c.Visits);
            var text = new StringBuilder();
            text.AppendLine(url is null
                ? $"Site {siteName}, period {AssistantPeriod.Describe(period)}. Where visits came from ({Number(total)} visits):"
                : $"Page {url}, site {siteName}, period {AssistantPeriod.Describe(period)}. Where the visits that entered the site on this page came from ({Number(total)} visits):");
            foreach (var c in sources.Channels.OrderByDescending(c => c.Visits))
                text.AppendLine($"- {Channel(c.Channel)}: {Number(c.Visits)} ({Percent(total > 0 ? c.Visits * 100.0 / total : 0)})");
            if (!sources.AiAssistantsAvailable)
                text.AppendLine("- AI assistants: not reported by this Matomo version");
            AppendTop(text, "Top websites", sources.TopWebsites);
            AppendTop(text, "Top campaigns", sources.TopCampaigns);
            AppendTop(text, "Top AI assistants", sources.TopAiAssistants);
            return Finish(text);
        }, "traffic sources");
    }

    /// <summary>
    /// A URL as the assistant wrote it, matched to a CMS page where the CMS add-on can (US-1371): the page, or a
    /// refusal to answer when the user may not read it or it has no public URL. (null, null): use the URL as given.
    /// </summary>
    private async Task<(AssistantPage? Page, string? Refusal)> MatchUrlAsync(string url, CancellationToken cancellationToken)
    {
        if (pageResolver?.ResolvesUrls != true)
            return (null, null);
        AssistantPage? page;
        try
        {
            page = await pageResolver.ResolveUrlAsync(url, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            log.LogWarning(ex, "Content Intelligence: looking up the page for an assistant's URL failed.");
            return (null, null);
        }
        if (page is null)
            return (null, null);
        if (page.NoAccess)
            return (null, $"You may not read the page at {url} in the CMS, so its figures aren't shown.");
        if (page.Url is null)
            return (null, $"\"{page.Name ?? url}\" has no public URL yet (it may be unpublished), so Matomo has no figures for it.");
        return (page, null);
    }

    // ---- sites, errors and formatting ----

    private bool TryProvider(string? siteKey, out IAnalyticsProvider provider, out string siteName, out string? resolvedKey, out string error)
    {
        (provider, error, resolvedKey) = (analyticsProvider, "", null);
        var all = sites?.Sites ?? [];
        if (siteKey is null)
        {
            siteName = all.Count > 0 ? Quote(all[0].Name) : "(default)";
            resolvedKey = all.Count > 0 ? all[0].Key : null;
            return true;
        }
        if (all.FirstOrDefault(s => string.Equals(s.Key, siteKey, StringComparison.OrdinalIgnoreCase)) is not { } match)
        {
            siteName = "";
            error = all.Count == 0
                ? $"Unknown site \"{siteKey}\": this CMS has one site. Leave the site empty."
                : $"Unknown site \"{siteKey}\". Sites: {string.Join(", ", all.Select(s => $"{s.Key} ({s.Name})"))}.";
            return false;
        }
        (provider, siteName, resolvedKey) = (sites!.For(match), Quote(match.Name), match.Key);
        return true;
    }

    /// <summary>
    /// The site as the answers name it (US-1371): its configured name, else Matomo's name for it, and its public
    /// URL where known, e.g. <c>"Alloy" (https://www.example.com/)</c>. An assistant can't tell which site a key
    /// such as "8" is. Falls back to the configured name if the names can't be read within 5 s.
    /// </summary>
    private async Task<string> SiteLabelAsync(string? key, string label, CancellationToken cancellationToken)
    {
        if (siteNames is null || key is null)
            return label;
        try
        {
            var names = await siteNames.GetNamesAsync(cancellationToken).WaitAsync(TimeSpan.FromSeconds(5), cancellationToken);
            var urls = await siteNames.GetUrlsAsync(cancellationToken).WaitAsync(TimeSpan.FromSeconds(5), cancellationToken);
            if (names.TryGetValue(key, out var name))
                label = Quote(name);
            return urls.TryGetValue(key, out var url) ? $"{label} ({url})" : label;
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            return label;
        }
    }

    /// <summary>Runs a fetch and turns a failure into a short explanation, never an exception.</summary>
    private async Task<string> Guard(Func<Task<string>> fetch, string what)
    {
        try
        {
            return await fetch();
        }
        catch (AnalyticsNotConfiguredException)
        {
            return "Content Intelligence can't answer: Matomo isn't configured for this site yet. An administrator needs to add the Matomo settings.";
        }
        catch (AnalyticsTimeLimitException ex)
        {
            return ex.Message;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            log.LogWarning(ex, "Content Intelligence: the assistant's {What} could not be fetched", what);
            return "Content Intelligence couldn't get figures from Matomo just now (the analytics service didn't answer). Try again in a moment.";
        }
    }

    private static void AppendStatus(StringBuilder text, PageStatus status)
    {
        text.AppendLine($"Status: {Level(status.Level)}");
        foreach (var r in status.Reasons)
            text.AppendLine($"- {r.Text}");
    }

    private static void AppendTop(StringBuilder text, string label, IReadOnlyList<ReferrerVisits> rows)
    {
        if (rows.Count > 0)
            text.AppendLine($"{label}: {string.Join(", ", rows.Select(r => $"{r.Name} ({Number(r.Visits)})"))}");
    }

    /// <summary>The text with the footer, cut to <see cref="MaxLength"/> at a line break.</summary>
    private static string Finish(StringBuilder text) => FinishList(text.ToString().TrimEnd(), []);

    /// <summary>A heading and list lines with the footer; lines that don't fit are left out and counted.</summary>
    private static string FinishList(string head, IReadOnlyList<string> lines)
    {
        var text = new StringBuilder(Cut(head, MaxLength - Footer.Length - 2));
        for (var i = 0; i < lines.Count; i++)
        {
            var rest = lines.Count - i;
            var more = rest > 1 ? $"\n({rest} more not listed)" : "";
            if (text.Length + 1 + lines[i].Length + more.Length + 1 + Footer.Length > MaxLength)
            {
                text.Append($"\n({rest} more not listed)");
                break;
            }
            text.Append('\n').Append(lines[i]);
        }
        return text.Append('\n').Append(Footer).ToString();
    }

    private static string Cut(string text, int max)
    {
        if (text.Length <= max)
            return text;
        var cut = text.LastIndexOf('\n', max - 12);
        return text[..(cut > 0 ? cut : max - 12)] + "\n(shortened)";
    }

    private static string? Blank(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
    private static string Quote(string name) => $"\"{name}\"";
    private static string Number(int n) => n.ToString("N0", CultureInfo.InvariantCulture);
    private static string Percent(double p) => p.ToString("0.#", CultureInfo.InvariantCulture) + "%";

    private static string Duration(int seconds) => seconds < 60
        ? $"{seconds} s"
        : seconds % 60 == 0 ? $"{seconds / 60} min" : $"{seconds / 60} min {seconds % 60} s";

    private static string Earlier(string? before) => before is null ? "" : $" (earlier period: {before})";

    private static string Compare(int now, int? before)
    {
        if (before is not { } b)
            return "";
        var change = b == 0 ? "" : $", {(now >= b ? "+" : "")}{((now - b) * 100.0 / b).ToString("0.#", CultureInfo.InvariantCulture)}%";
        return $" (earlier period: {Number(b)}{change})";
    }

    private static string Level(PageStatusLevel level) => level switch
    {
        PageStatusLevel.Healthy => "healthy",
        PageStatusLevel.Watch => "worth watching",
        PageStatusLevel.NeedsAttention => "needs attention",
        _ => "not enough data to judge",
    };

    private static string Channel(TrafficChannel channel) => channel switch
    {
        TrafficChannel.Search => "Search engines",
        TrafficChannel.Direct => "Direct",
        TrafficChannel.Websites => "Other websites",
        TrafficChannel.Social => "Social networks",
        TrafficChannel.AiAssistants => "AI assistants",
        TrafficChannel.Campaigns => "Campaigns",
        _ => "Other",
    };
}
