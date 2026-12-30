using ContentIntelligence.Assistant;
using ContentIntelligence.Cms.Umbraco.Content;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Routing;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Web;

namespace ContentIntelligence.Cms.Umbraco.AI;

/// <summary>What the tools need to know about a document: its name, published URL and analytics site.</summary>
internal interface IDocumentFacts
{
    /// <summary>The document's name; null if there is no such document.</summary>
    string? NameOf(Guid key);

    /// <summary>The document's published URL for <paramref name="culture"/>; null if it has none.</summary>
    string? UrlOf(Guid key, string? culture);

    /// <summary>The key of the analytics site the document belongs to.</summary>
    string SiteOf(Guid key);
}

/// <summary>
/// Turns a document into the page the tools report on (US-1366), the way the Insights tab does: the URL of the
/// culture being edited, else the document's first URL; the site from the document's place in the tree
/// (ADR-012). Also resolves the tools' content id argument, for agents run outside the Copilot.
/// </summary>
internal sealed class UmbracoDocumentPages(IDocumentFacts facts) : IAssistantPageResolver
{
    public AssistantPage? Describe(Guid key, string? culture)
    {
        if (facts.NameOf(key) is not { } name)
            return null;
        var url = facts.UrlOf(key, culture) ?? (culture is null ? null : facts.UrlOf(key, null));
        return new AssistantPage(url, name, facts.SiteOf(key));
    }

    public Task<AssistantPage?> ResolveAsync(string contentId, CancellationToken cancellationToken) =>
        Task.FromResult(Guid.TryParse(contentId.Trim(), out var key) ? Describe(key, null) : null);
}

/// <summary>
/// <see cref="IDocumentFacts"/> from Umbraco's entity, URL and site services: only members that exist in
/// Umbraco 17, 18 and 19 (IContentService.GetById(Guid) and per-culture names on entities were removed in 18).
/// </summary>
internal sealed class UmbracoDocumentFacts(
    IEntityService entities,
    IPublishedUrlProvider urls,
    IUmbracoContextFactory umbracoContexts,
    UmbracoDocumentSites sites) : IDocumentFacts
{
    public string? NameOf(Guid key) => entities.Get(key, UmbracoObjectTypes.Document)?.Name;

    public string? UrlOf(Guid key, string? culture)
    {
        // Umbraco builds URLs from an Umbraco context; a backoffice API request may not have one yet.
        using var _ = umbracoContexts.EnsureUmbracoContext();
        var url = urls.GetUrl(key, UrlMode.Default, culture);
        return string.IsNullOrWhiteSpace(url) || url == "#" ? null : url;
    }

    public string SiteOf(Guid key) => sites.SiteFor(key).Key;
}
