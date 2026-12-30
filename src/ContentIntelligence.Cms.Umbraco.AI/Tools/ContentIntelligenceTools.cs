using ContentIntelligence.Assistant;
using Umbraco.AI.Core.Tools;

namespace ContentIntelligence.Cms.Umbraco.AI.Tools;

// The five tools for Umbraco AI (ADR-018, US-1365). Umbraco AI finds them by their [AITool] attribute. Read-only,
// so they use the built-in content-read scope: non-destructive, no approval prompt. Ids, names, descriptions
// and arguments come from the CMS-neutral tool layer.

[AITool(AssistantToolIds.PageInsights, AssistantToolNames.PageInsights, ScopeId = ToolScope.ContentRead)]
public sealed class PageInsightsTool(UmbracoAssistantTools tools) : AIToolBase<PageInsightsArgs>
{
    public override string Description => AssistantTools.PageInsights.Description;

    protected override async Task<object> ExecuteAsync(PageInsightsArgs args, CancellationToken cancellationToken = default)
        => await tools.RunAsync(AssistantToolIds.PageInsights, args, cancellationToken);
}

[AITool(AssistantToolIds.SiteOverview, AssistantToolNames.SiteOverview, ScopeId = ToolScope.ContentRead)]
public sealed class SiteOverviewTool(UmbracoAssistantTools tools) : AIToolBase<SiteOverviewArgs>
{
    public override string Description => AssistantTools.SiteOverview.Description;

    protected override async Task<object> ExecuteAsync(SiteOverviewArgs args, CancellationToken cancellationToken = default)
        => await tools.RunAsync(AssistantToolIds.SiteOverview, args, cancellationToken);
}

[AITool(AssistantToolIds.PagesNeedingAttention, AssistantToolNames.PagesNeedingAttention, ScopeId = ToolScope.ContentRead)]
public sealed class PagesNeedingAttentionTool(UmbracoAssistantTools tools) : AIToolBase<PagesNeedingAttentionArgs>
{
    public override string Description => AssistantTools.PagesNeedingAttention.Description;

    protected override async Task<object> ExecuteAsync(PagesNeedingAttentionArgs args, CancellationToken cancellationToken = default)
        => await tools.RunAsync(AssistantToolIds.PagesNeedingAttention, args, cancellationToken);
}

[AITool(AssistantToolIds.TopPages, AssistantToolNames.TopPages, ScopeId = ToolScope.ContentRead)]
public sealed class TopPagesTool(UmbracoAssistantTools tools) : AIToolBase<TopPagesArgs>
{
    public override string Description => AssistantTools.TopPages.Description;

    protected override async Task<object> ExecuteAsync(TopPagesArgs args, CancellationToken cancellationToken = default)
        => await tools.RunAsync(AssistantToolIds.TopPages, args, cancellationToken);
}

[AITool(AssistantToolIds.TrafficSources, AssistantToolNames.TrafficSources, ScopeId = ToolScope.ContentRead)]
public sealed class TrafficSourcesTool(UmbracoAssistantTools tools) : AIToolBase<TrafficSourcesArgs>
{
    public override string Description => AssistantTools.TrafficSources.Description;

    protected override async Task<object> ExecuteAsync(TrafficSourcesArgs args, CancellationToken cancellationToken = default)
        => await tools.RunAsync(AssistantToolIds.TrafficSources, args, cancellationToken);
}

/// <summary>Umbraco AI's built-in scope for read-only content tools.</summary>
internal static class ToolScope
{
    public const string ContentRead = "content-read";
}
