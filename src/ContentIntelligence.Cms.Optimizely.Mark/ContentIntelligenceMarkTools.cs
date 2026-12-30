using System.ComponentModel;
using ContentIntelligence.Assistant;
using Optimizely.Opal.Tools;

namespace ContentIntelligence.Cms.Optimizely.Mark;

/// <summary>
/// The five Content Intelligence tools for Mark (ADR-018, ADR-019, US-1371), with the same ids as in Umbraco AI.
/// Each requires the editor's Opti ID (declared for Mark, checked by <see cref="MarkCaller"/>), runs the CMS-neutral
/// tool layer, and returns its short text as <c>{"answer": "..."}</c>: figures with their period and site, or a
/// one-line explanation. Registered with Optimizely's Opal tools SDK, so the site's <c>MapOpalTools("/opal/")</c>
/// lists them in the same discovery document as Optimizely's own CMS tools.
/// </summary>
public sealed class ContentIntelligenceMarkTools
{
    private const string OptiId = "OptiID";
    private const string Scope = "default";
    private const string MarkPage =
        " Give the page's public URL; Mark doesn't pass the open page, so in the CMS edit view use its public or preview URL.";

    private readonly AssistantToolRunner runner;
    private readonly MarkCaller caller;

    public ContentIntelligenceMarkTools(AssistantToolRunner runner, MarkCaller caller) => (this.runner, this.caller) = (runner, caller);

    [OpalTool(Name = AssistantToolIds.PageInsights)]
    [OpalAuthorization(OptiId, Scope, true)]
    [Description(PageInsightsDescription)]
    public Task<object> PageInsights(MarkPageParameters p, OpalToolContext context) => RunAsync(context, ct =>
        runner.PageInsightsAsync(new PageInsightsArgs(p.Url, null, p.Period, p.Site), AssistantToolContext.None, ct));

    [OpalTool(Name = AssistantToolIds.SiteOverview)]
    [OpalAuthorization(OptiId, Scope, true)]
    [Description(SiteOverviewDescription)]
    public Task<object> SiteOverview(MarkSiteParameters p, OpalToolContext context) => RunAsync(context, ct =>
        runner.SiteOverviewAsync(new SiteOverviewArgs(p.Period, p.Site), AssistantToolContext.None, ct));

    [OpalTool(Name = AssistantToolIds.PagesNeedingAttention)]
    [OpalAuthorization(OptiId, Scope, true)]
    [Description(PagesNeedingAttentionDescription)]
    public Task<object> PagesNeedingAttention(MarkSiteParameters p, OpalToolContext context) => RunAsync(context, ct =>
        runner.PagesNeedingAttentionAsync(new PagesNeedingAttentionArgs(p.Period, p.Site), AssistantToolContext.None, ct));

    [OpalTool(Name = AssistantToolIds.TopPages)]
    [OpalAuthorization(OptiId, Scope, true)]
    [Description(TopPagesDescription)]
    public Task<object> TopPages(MarkTopPagesParameters p, OpalToolContext context) => RunAsync(context, ct =>
        runner.TopPagesAsync(new TopPagesArgs(p.Count, p.Period, p.Site), AssistantToolContext.None, ct));

    [OpalTool(Name = AssistantToolIds.TrafficSources)]
    [OpalAuthorization(OptiId, Scope, true)]
    [Description(TrafficSourcesDescription)]
    public Task<object> TrafficSources(MarkTrafficSourcesParameters p, OpalToolContext context) => RunAsync(context, ct =>
        runner.TrafficSourcesAsync(new TrafficSourcesArgs(p.Url, p.Period, p.Site), AssistantToolContext.None, ct));

    // The shared descriptions (AssistantTools), with Mark's way of naming the page.
    internal const string PageInsightsDescription =
        "Content Intelligence (Matomo): one page's visits, page views, bounce rate, time on page and exit rate, compared with "
        + "the earlier period, and the page's status (healthy, watch, needs attention) with plain-language reasons. Use it when "
        + "the editor asks how a page is doing, or before suggesting changes to a page." + MarkPage;
    internal const string SiteOverviewDescription =
        "Content Intelligence (Matomo): the whole site's visits, page views, unique visitors, bounce rate, time on site and "
        + "goal conversions, compared with the earlier period.";
    internal const string PagesNeedingAttentionDescription =
        "Content Intelligence (Matomo): the site's most visited pages that need attention or are worth watching (for example "
        + "falling visits, high bounce or exit rates), with the reasons. Use it when the editor asks what content to update.";
    internal const string TopPagesDescription =
        "Content Intelligence (Matomo): the site's most viewed pages with page views, unique visitors and bounce rate.";
    internal const string TrafficSourcesDescription =
        "Content Intelligence (Matomo): where visits came from (search, direct, websites, social, AI assistants and campaigns) "
        + "with the top referring websites, campaigns and AI assistants. For the whole site, or for visits that entered on one page.";

    private async Task<object> RunAsync(OpalToolContext context, Func<CancellationToken, Task<string>> tool)
    {
        var call = await caller.SignInAsync(context);
        if (call.Refusal is not null)
            return call.Refusal;
        return MarkCaller.Answer(await tool(context.CancellationToken));
    }
}
