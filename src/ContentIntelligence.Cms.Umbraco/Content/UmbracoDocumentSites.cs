using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Configuration;
using Umbraco.Cms.Core.Services.Navigation;

namespace ContentIntelligence.Cms.Umbraco.Content;

/// <summary>
/// Which analytics site a document belongs to (ADR-012, US-1212): the closest of its ancestors (or
/// itself) that is a site's <c>RootContentKey</c> in <c>ContentIntelligence:Matomo:Sites</c>; otherwise
/// the default site. Content ancestry is CMS knowledge, so this lives in the adapter, not in Core.
/// </summary>
public sealed class UmbracoDocumentSites(
    IConfiguration configuration,
    IDocumentNavigationQueryService navigation,
    IAnalyticsProviderFactory sites)
{
    private readonly IReadOnlyDictionary<Guid, string> _roots = ReadRoots(configuration);

    /// <summary>The site <paramref name="documentKey"/> belongs to.</summary>
    public AnalyticsSite SiteFor(Guid documentKey)
    {
        var current = documentKey;
        for (var depth = 0; depth < 256; depth++)
        {
            if (_roots.TryGetValue(current, out var key) && sites.Sites.FirstOrDefault(s => s.Key == key) is { } site)
                return site;
            if (!navigation.TryGetParentKey(current, out var parent) || parent is not { } next)
                break;
            current = next;
        }
        return sites.Sites[0];
    }

    /// <summary>RootContentKey -> site key, from the same section the Matomo provider reads (or the old one).</summary>
    private static Dictionary<Guid, string> ReadRoots(IConfiguration configuration)
    {
        var section = configuration.GetSection("ContentIntelligence:Matomo:Sites");
        if (!section.Exists())
            section = configuration.GetSection("Matomo:Sites");
        var roots = new Dictionary<Guid, string>();
        foreach (var site in section.GetChildren())
        {
            if (!Guid.TryParse(site["RootContentKey"], out var root))
                continue;
            var key = site["Key"];
            roots[root] = string.IsNullOrWhiteSpace(key) ? site["SiteId"] ?? "" : key;
        }
        return roots;
    }
}
