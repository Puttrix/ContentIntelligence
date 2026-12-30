using System.ComponentModel;

namespace ContentIntelligence.Assistant;

/// <summary>
/// The tools an AI assistant can call (ADR-018). The ids are a contract with the agents administrators
/// set up in their CMS, so they never change; the add-on readmes list them.
/// </summary>
public static class AssistantToolIds
{
    public const string PageInsights = "ci_page_insights";
    public const string SiteOverview = "ci_site_overview";
    public const string PagesNeedingAttention = "ci_pages_needing_attention";
    public const string TopPages = "ci_top_pages";
    public const string TrafficSources = "ci_traffic_sources";
}

/// <summary>The tools' display names, as constants for the CMS add-ons' attributes.</summary>
public static class AssistantToolNames
{
    public const string PageInsights = "Content Intelligence: page figures";
    public const string SiteOverview = "Content Intelligence: site overview";
    public const string PagesNeedingAttention = "Content Intelligence: pages needing attention";
    public const string TopPages = "Content Intelligence: top pages";
    public const string TrafficSources = "Content Intelligence: traffic sources";
}

/// <summary>A tool's id, display name, what it tells the model, and its arguments' type.</summary>
public sealed record AssistantToolDefinition(string Id, string Name, string Description, Type ArgsType);

/// <summary>The five tools' definitions, shared by the CMS add-ons so the wording is the same everywhere.</summary>
public static class AssistantTools
{
    public static AssistantToolDefinition PageInsights { get; } = new(
        AssistantToolIds.PageInsights, AssistantToolNames.PageInsights,
        "Gets one page's visits, page views, bounce rate, time on page and exit rate from Matomo, compared with the "
        + "earlier period, and the page's status (healthy, watch, needs attention) with plain-language reasons. "
        + "Leave url and contentId empty for the page the editor has open. Use it when the editor asks how a page is doing, "
        + "or before suggesting changes to a page.",
        typeof(PageInsightsArgs));

    public static AssistantToolDefinition SiteOverview { get; } = new(
        AssistantToolIds.SiteOverview, AssistantToolNames.SiteOverview,
        "Gets the whole site's visits, page views, unique visitors, bounce rate, time on site and goal conversions "
        + "from Matomo, compared with the earlier period.",
        typeof(SiteOverviewArgs));

    public static AssistantToolDefinition PagesNeedingAttention { get; } = new(
        AssistantToolIds.PagesNeedingAttention, AssistantToolNames.PagesNeedingAttention,
        "Lists the site's most visited pages that need attention or are worth watching (for example falling visits, "
        + "high bounce or exit rates), with the reasons. Use it when the editor asks what content to update.",
        typeof(PagesNeedingAttentionArgs));

    public static AssistantToolDefinition TopPages { get; } = new(
        AssistantToolIds.TopPages, AssistantToolNames.TopPages,
        "Lists the site's most viewed pages with page views, unique visitors and bounce rate.",
        typeof(TopPagesArgs));

    public static AssistantToolDefinition TrafficSources { get; } = new(
        AssistantToolIds.TrafficSources, AssistantToolNames.TrafficSources,
        "Gets where visits came from: search, direct, websites, social, AI assistants and campaigns, with the top "
        + "referring websites, campaigns and AI assistants. For the whole site, or for visits that entered on one page.",
        typeof(TrafficSourcesArgs));

    public static IReadOnlyList<AssistantToolDefinition> All { get; } =
        [PageInsights, SiteOverview, PagesNeedingAttention, TopPages, TrafficSources];
}

internal static class ArgText
{
    public const string Period =
        "The period: today, yesterday, last7days, last30days, thisMonth, lastWeek or lastMonth (the default), "
        + "or a date range as yyyy-MM-dd..yyyy-MM-dd.";

    public const string Site = "The site's key, for a CMS with several sites. Leave empty for the editor's current site.";
}

public sealed record PageInsightsArgs(
    [property: Description("The page's URL or path, for example /about. Leave empty for the page the editor has open.")] string? Url = null,
    [property: Description("The page's content id in the CMS, instead of a URL. Leave empty for the page the editor has open.")] string? ContentId = null,
    [property: Description(ArgText.Period)] string? Period = null,
    [property: Description(ArgText.Site)] string? Site = null);

public sealed record SiteOverviewArgs(
    [property: Description(ArgText.Period)] string? Period = null,
    [property: Description(ArgText.Site)] string? Site = null);

public sealed record PagesNeedingAttentionArgs(
    [property: Description(ArgText.Period)] string? Period = null,
    [property: Description(ArgText.Site)] string? Site = null);

public sealed record TopPagesArgs(
    [property: Description("How many pages, 1 to 20 (default 10).")] int? Count = null,
    [property: Description(ArgText.Period)] string? Period = null,
    [property: Description(ArgText.Site)] string? Site = null);

public sealed record TrafficSourcesArgs(
    [property: Description("A page's URL or path for the visits that entered the site on that page. Leave empty for the whole site.")] string? Url = null,
    [property: Description(ArgText.Period)] string? Period = null,
    [property: Description(ArgText.Site)] string? Site = null);

/// <summary>
/// What the CMS add-on knows about the call: the page the editor has open (its public URL path, or null
/// when it has none, e.g. unpublished), its name, and its site's key (the per-document site, US-1366).
/// </summary>
public sealed record AssistantToolContext(string? OpenPageUrl = null, string? OpenPageName = null, string? SiteKey = null)
{
    public static AssistantToolContext None { get; } = new();
}

/// <summary>
/// A page the CMS found for a content id or URL: its public URL path, name and site key. <see cref="NoAccess"/>:
/// the page exists but the user may not read it, so nothing about it is shown.
/// </summary>
public sealed record AssistantPage(string? Url, string? Name = null, string? SiteKey = null)
{
    public bool NoAccess { get; init; }
}

/// <summary>
/// Turns a CMS content id into a page (CMS add-ons implement it). Null when the CMS has no such content or the
/// user may not read it. Without an implementation, tools ask for a URL instead.
/// </summary>
public interface IAssistantPageResolver
{
    Task<AssistantPage?> ResolveAsync(string contentId, CancellationToken cancellationToken);

    /// <summary>True when <see cref="ResolveUrlAsync"/> looks URLs up (the Optimizely Mark add-on, US-1371).</summary>
    bool ResolvesUrls => false;

    /// <summary>
    /// The CMS page a URL as an assistant wrote it points to (any form: absolute or a path, with or without the
    /// language prefix or trailing slash), so its figures are the page's own public URL's (US-1371). Null when no
    /// page matches; then the URL is looked up in the analytics as given.
    /// </summary>
    Task<AssistantPage?> ResolveUrlAsync(string url, CancellationToken cancellationToken) => Task.FromResult<AssistantPage?>(null);
}
