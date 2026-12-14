using ContentIntelligence.Cms.Optimizely.Content;
using EPiServer.Authorization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace ContentIntelligence.Cms.Optimizely.Controllers;

/// <summary>
/// The page Insights panel (US-1136), loaded in the edit UI's iframe gadget
/// (<see cref="Gadgets.InsightsGadget"/>), which adds <c>?id=</c> for the content being
/// edited and reloads on every context change. 403 for content the user may not read (US-1350).
/// Route: GET /content-intelligence/insights?id=5_12
/// </summary>
[Route(Path)]
[Authorize(Policy = CmsPolicyNames.CmsEdit)]
public sealed class InsightsPageController(IContentUrlProvider contentUrlProvider) : Controller
{
    public const string Path = "content-intelligence/insights";
    public const string ViewPath = "~/Views/ContentIntelligence/Insights.cshtml";

    [HttpGet("")]
    public IActionResult Index([FromQuery] string? id) => contentUrlProvider.CanRead(id)
        ? View(ViewPath, new InsightsPageModel(contentUrlProvider.GetPublicPageUrl(id)))
        : StatusCode(StatusCodes.Status403Forbidden);
}

/// <param name="PageUrl">Null when the content being edited is not a page with a public URL.</param>
public sealed record InsightsPageModel(string? PageUrl);
