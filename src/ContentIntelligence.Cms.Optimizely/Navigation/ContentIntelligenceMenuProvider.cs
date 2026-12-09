using ContentIntelligence.Cms.Optimizely.Controllers;
using EPiServer.Authorization;
using EPiServer.Shell.Navigation;

namespace ContentIntelligence.Cms.Optimizely.Navigation;

/// <summary>
/// Adds "Content Intelligence" to the CMS section of the Optimizely CMS 13
/// global menu, for CMS editors only (US-1104, ADR-006).
/// </summary>
[MenuProvider]
public sealed class ContentIntelligenceMenuProvider : IMenuProvider
{
    public const string MenuPath = MenuPaths.Global + "/cms/contentintelligence";

    public IEnumerable<MenuItem> GetMenuItems() =>
    [
        new UrlMenuItem("Content Intelligence", MenuPath, "/" + DashboardPageController.Path)
        {
            SortIndex = SortIndex.Last,
            AuthorizationPolicy = CmsPolicyNames.CmsEdit,
        },
    ];
}
