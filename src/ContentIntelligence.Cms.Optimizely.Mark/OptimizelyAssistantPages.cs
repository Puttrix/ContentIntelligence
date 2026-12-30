using System.Text.RegularExpressions;
using ContentIntelligence.Assistant;
using EPiServer;
using EPiServer.Core;
using EPiServer.Globalization;
using EPiServer.Security;
using EPiServer.Web;
using EPiServer.Web.Routing;

namespace ContentIntelligence.Cms.Optimizely.Mark;

/// <summary>A CMS page found for a URL: its name, its public URL (null if it has none) and whether the user may read it.</summary>
internal sealed record FoundPage(string Name, string? PublicUrl, bool CanRead);

/// <summary>What the URL matching needs from the CMS, so it can be tested without Optimizely's runtime.</summary>
internal interface IPageLookup
{
    /// <summary>The page Optimizely routes <paramref name="url"/> to, or null.</summary>
    FoundPage? Route(string url);

    /// <summary>The page with this content id (as in a CMS preview URL), or null.</summary>
    FoundPage? ById(string contentId);
}

/// <summary>
/// Finds the CMS page an assistant's URL points to (US-1371). Mark's model writes the URL itself and tries forms
/// of it (US-1370's Mark test: "/en/alloy-meet/", "/alloy-meet/", "/en/alloy-meet"), so the URL is routed as given,
/// then with the trailing slash toggled and without "/index". A CMS preview or edit URL ("…,,5_12") is read by its
/// content id. The figures are then for the page's own public URL, as in the Insights gadget, whichever form was
/// asked for; a page the editor may not read is refused (ADR-019).
/// </summary>
internal sealed partial class OptimizelyAssistantPages(IPageLookup pages) : IAssistantPageResolver
{
    public bool ResolvesUrls => true;

    public Task<AssistantPage?> ResolveAsync(string contentId, CancellationToken cancellationToken) =>
        Task.FromResult(ToPage(pages.ById(contentId.Trim())));

    public Task<AssistantPage?> ResolveUrlAsync(string url, CancellationToken cancellationToken)
    {
        var trimmed = url.Trim();
        if (PreviewId().Match(trimmed) is { Success: true } preview)
            return Task.FromResult(ToPage(pages.ById(preview.Groups[1].Value)));
        foreach (var form in Forms(trimmed))
        {
            if (pages.Route(form) is { } page)
                return Task.FromResult(ToPage(page));
        }
        return Task.FromResult<AssistantPage?>(null);
    }

    /// <summary>The URL as given, then with the trailing slash toggled, then without "/index"; query and fragment dropped.</summary>
    internal static IEnumerable<string> Forms(string url)
    {
        var cut = url.IndexOfAny(['?', '#']);
        var bare = cut >= 0 ? url[..cut] : url;
        if (bare.Length == 0)
            yield break;
        yield return bare;
        var withoutIndex = bare.EndsWith("/index", StringComparison.OrdinalIgnoreCase) ? bare[..^"index".Length] : null;
        if (withoutIndex is not null)
            yield return withoutIndex;
        else if (bare.EndsWith('/'))
        {
            if (bare.TrimEnd('/') is { Length: > 0 } noSlash && !noSlash.EndsWith(':'))
                yield return noSlash;
        }
        else
            yield return bare + "/";
    }

    private static AssistantPage? ToPage(FoundPage? page) => page switch
    {
        null => null,
        { CanRead: false } => new AssistantPage(null, page.Name) { NoAccess = true },
        _ => new AssistantPage(page.PublicUrl, page.Name),
    };

    // A CMS preview or edit URL carries the content id after two commas: /EPiServer/CMS/Content/en/about,,5_12/?…
    [GeneratedRegex(@",,(\d+)(?:_\d+)?")]
    private static partial Regex PreviewId();
}

/// <summary>
/// <see cref="IPageLookup"/> from Optimizely's routing and access rules, as the signed-in editor (the Mark call runs
/// as them, see <see cref="MarkCaller"/>). The public URL is the one the Insights gadget uses (ContextMode.Default,
/// in the routed page's language), so the figures match the gadget's.
/// </summary>
internal sealed class OptimizelyPageLookup(
    IUrlResolver urls,
    IContentLoader content,
    IContentAccessEvaluator access,
    IPrincipalAccessor principals) : IPageLookup
{
    public FoundPage? Route(string url)
    {
        UrlBuilder builder;
        try
        {
            builder = new UrlBuilder(url);
        }
        catch (UriFormatException)
        {
            return null;
        }
        return Describe(urls.Route(builder, ContextMode.Default));
    }

    public FoundPage? ById(string contentId)
    {
        if (!ContentReference.TryParse(contentId, out var link) || ContentReference.IsNullOrEmpty(link))
            return null;
        return content.TryGet<IContent>(link.ToReferenceWithoutVersion(), out var found) ? Describe(found) : null;
    }

    private FoundPage? Describe(IContent? found)
    {
        if (found is not PageData page || page.IsDeleted)
            return null;
        if (!access.HasAccess(page, principals.Principal, AccessLevel.Read))
            return new FoundPage(page.Name, null, CanRead: false);
        var url = urls.GetUrl(page.ContentLink.ToReferenceWithoutVersion(), page.Language?.Name,
            new UrlResolverArguments { ContextMode = ContextMode.Default });
        return new FoundPage(page.Name, string.IsNullOrEmpty(url) ? null : url, CanRead: true);
    }
}
