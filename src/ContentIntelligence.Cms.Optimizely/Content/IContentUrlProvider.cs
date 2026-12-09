using EPiServer;
using EPiServer.Core;
using EPiServer.Web;
using EPiServer.Web.Routing;

namespace ContentIntelligence.Cms.Optimizely.Content;

/// <summary>
/// Turns the CMS edit context's content ID into the page's public URL, which is how
/// page analytics are matched (ADR-009, US-1136).
/// </summary>
public interface IContentUrlProvider
{
    /// <summary>
    /// The public URL of the page, or null when <paramref name="contentId"/> is not a page
    /// with a public URL (blocks, media, folders, system pages, deleted pages, unknown IDs).
    /// </summary>
    /// <param name="contentId">As sent by the edit UI, e.g. "5_12" (content ID + version).</param>
    string? GetPublicPageUrl(string? contentId);
}

/// <summary>
/// Resolves the published version (the version suffix is dropped), in the page's
/// own language as loaded, with the public (not edit/preview) URL.
/// </summary>
public sealed class OptimizelyContentUrlProvider(IContentLoader contentLoader, IUrlResolver urlResolver) : IContentUrlProvider
{
    public string? GetPublicPageUrl(string? contentId)
    {
        if (!ContentReference.TryParse(contentId, out var link) || ContentReference.IsNullOrEmpty(link))
            return null;

        // The root page and the recycle bin are system pages, and so is anything inside the bin.
        var published = link.ToReferenceWithoutVersion();
        if (published.CompareToIgnoreWorkID(ContentReference.RootPage) || published.CompareToIgnoreWorkID(ContentReference.WasteBasket))
            return null;

        if (!contentLoader.TryGet<PageData>(published, out var page) || page.IsDeleted)
            return null;

        var url = urlResolver.GetUrl(page.ContentLink, page.Language?.Name,
            new UrlResolverArguments { ContextMode = ContextMode.Default });
        return string.IsNullOrEmpty(url) ? null : url;
    }
}
