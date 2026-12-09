using EPiServer.Authorization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ContentIntelligence.Cms.Optimizely.Controllers;

/// <summary>
/// The Content Intelligence dashboard page inside the Optimizely CMS 13 shell (US-1104).
/// Linked from <see cref="Navigation.ContentIntelligenceMenuProvider"/>.
/// Route: GET /content-intelligence/dashboard
/// </summary>
[Route(Path)]
[Authorize(Policy = CmsPolicyNames.CmsEdit)]
public sealed class DashboardPageController : Controller
{
    public const string Path = "content-intelligence/dashboard";

    [HttpGet("")]
    public IActionResult Index() => View("~/Views/ContentIntelligence/Dashboard.cshtml");
}
