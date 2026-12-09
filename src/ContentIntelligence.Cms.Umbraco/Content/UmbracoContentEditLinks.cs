using ContentIntelligence.AspNetCore;
using Umbraco.Cms.Core.Services;

namespace ContentIntelligence.Cms.Umbraco.Content;

/// <summary>
/// Finds the published document at a URL path and links to it in the backoffice (US-1215).
/// Matomo and the CMS don't always agree on a trailing slash (US-1156), so both forms are tried.
/// </summary>
public sealed class UmbracoContentEditLinks(IDocumentUrlService documentUrlService) : IContentEditLinks
{
    public string? EditUrlFor(string path)
    {
        var trimmed = path.TrimEnd('/');
        foreach (var route in new[] { path, trimmed.Length == 0 ? "/" : trimmed, trimmed + "/" }.Distinct())
        {
            if (documentUrlService.GetDocumentKeyByRoute(route, culture: null, documentStartNodeId: null, isDraft: false) is { } key)
                return $"/umbraco/section/content/workspace/document/edit/{key}";
        }
        return null;
    }
}
