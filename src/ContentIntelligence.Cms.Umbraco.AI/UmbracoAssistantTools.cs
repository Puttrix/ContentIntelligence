using ContentIntelligence.Assistant;
using ContentIntelligence.Cms.Umbraco.Migrations;
using Umbraco.AI.Core.RuntimeContext;
using Umbraco.Cms.Core.Security;

namespace ContentIntelligence.Cms.Umbraco.AI;

/// <summary>
/// Runs a Content Intelligence tool for Umbraco AI as the signed-in backoffice user (ADR-018): only users whose
/// groups have the Content Intelligence section, the dashboard's own access (US-1308), get figures; others get
/// a short "no access" text, not an error. In the Copilot the tools also get the document the editor has open
/// (US-1366), so "how is this page doing?" needs no URL, and the other tools use that document's site.
/// </summary>
public sealed class UmbracoAssistantTools
{
    private readonly AssistantToolRunner runner;
    private readonly IBackOfficeSecurityAccessor security;
    private readonly IAIRuntimeContextAccessor? runtimeContext;
    private readonly UmbracoDocumentPages? pages;

    internal UmbracoAssistantTools(AssistantToolRunner runner, IBackOfficeSecurityAccessor security,
        IAIRuntimeContextAccessor? runtimeContext = null, UmbracoDocumentPages? pages = null)
        => (this.runner, this.security, this.runtimeContext, this.pages) = (runner, security, runtimeContext, pages);

    public const string NoAccess =
        "No access: Content Intelligence's figures are for users with access to the Content Intelligence section. An administrator can give your user group access under Users > User groups.";

    public async Task<string> RunAsync(string toolId, object args, CancellationToken cancellationToken)
    {
        if (!HasAccess())
            return NoAccess;
        return await runner.RunAsync(toolId, args, OpenPage(), cancellationToken);
    }

    /// <summary>The open document as the tools' context; none outside the Copilot or if it can't be found.</summary>
    internal AssistantToolContext OpenPage()
    {
        if (pages is null || OpenDocument.From(runtimeContext?.Context) is not { } open)
            return AssistantToolContext.None;
        var page = pages.Describe(open.Key, open.Culture);
        // The Copilot's name is the variant being edited; the document's own is the invariant one.
        return page is null ? AssistantToolContext.None : new AssistantToolContext(page.Url, open.Name ?? page.Name, page.SiteKey);
    }

    internal bool HasAccess() => HasAccess(security.BackOfficeSecurity?.CurrentUser?.AllowedSections);

    internal static bool HasAccess(IEnumerable<string>? allowedSections) =>
        allowedSections?.Contains(GrantSectionToAdministrators.SectionAlias, StringComparer.OrdinalIgnoreCase) == true;
}
