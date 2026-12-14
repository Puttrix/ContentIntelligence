using EPiServer;
using EPiServer.Core;
using EPiServer.Security;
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

    /// <summary>
    /// False when <paramref name="contentId"/> is content the current user may not read (US-1350),
    /// so neither its URL nor its analytics are shown. True for IDs that aren't content: there is
    /// nothing to hide, and <see cref="GetPublicPageUrl"/> says "not a page" for them.
    /// </summary>
    bool CanRead(string? contentId) => true;
}

/// <summary>
/// Resolves the published version (the version suffix is dropped), in the page's
/// own language as loaded, with the public (not edit/preview) URL. Only for pages the
/// current user may read (US-1350, review finding S5).
/// </summary>
public sealed class OptimizelyContentUrlProvider(
    IContentLoader contentLoader,
    IUrlResolver urlResolver,
    IContentAccessEvaluator accessEvaluator,
    IPrincipalAccessor principalAccessor) : IContentUrlProvider
{
    public bool CanRead(string? contentId) =>
        !ContentReference.TryParse(contentId, out var link)
        || ContentReference.IsNullOrEmpty(link)
        || !contentLoader.TryGet<IContent>(link.ToReferenceWithoutVersion(), out var content)
        || accessEvaluator.HasAccess(content, principalAccessor.Principal, AccessLevel.Read);

    public string? GetPublicPageUrl(string? contentId)
    {
        if (!ContentReference.TryParse(contentId, out var link) || ContentReference.IsNullOrEmpty(link))
            return null;

        // The root page and the recycle bin are system pages, and so is anything inside the bin.
        var published = link.ToReferenceWithoutVersion();
        if (published.CompareToIgnoreWorkID(ContentReference.RootPage) || published.CompareToIgnoreWorkID(ContentReference.WasteBasket))
            return null;

        if (!contentLoader.TryGet<PageData>(published, out var page) || page.IsDeleted
            || !accessEvaluator.HasAccess(page, principalAccessor.Principal, AccessLevel.Read))
            return null;

        var url = urlResolver.GetUrl(page.ContentLink, page.Language?.Name,
            new UrlResolverArguments { ContextMode = ContextMode.Default });
        return string.IsNullOrEmpty(url) ? null : url;
    }
}
