using ContentIntelligence.Application.Events;
using ContentIntelligence.Application.Status;
using ContentIntelligence.AspNetCore;
using ContentIntelligence.AspNetCore.Controllers;
using ContentIntelligence.Cms.Umbraco.Content;
using ContentIntelligence.Core;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Umbraco.Cms.Core.Security;
using Umbraco.Cms.Web.Common.Authorization;
using Umbraco.Extensions;
using UmbracoConstants = Umbraco.Cms.Core.Constants;

namespace ContentIntelligence.Cms.Umbraco.Controllers;

/// <summary>
/// Umbraco backoffice route for the shared Dashboard API (US-670, ADR-007).
/// Routes: GET /umbraco/api/content-intelligence/{analytics,top-pages,live}
/// Backoffice users only (US-1114, ADR-006): the dashboard sends the backoffice
/// bearer token; anonymous requests get 401.
/// </summary>
[Route("umbraco/api/content-intelligence")]
[Authorize(Policy = AuthorizationPolicies.BackOfficeAccess)]
public sealed class AnalyticsDashboardController(
    IAnalyticsProvider analyticsProvider,
    IOptions<PageStatusOptions> pageStatusOptions,
    IContentEditLinks editLinks,
    IAnalyticsProviderFactory sites,
    UmbracoDocumentSites documentSites,
    IOptions<EventsOptions> eventsOptions,
    IBackOfficeSecurityAccessor backOfficeSecurity)
    : ContentIntelligenceApiControllerBase(analyticsProvider, pageStatusOptions, editLinks, sites, eventsOptions)
{
    /// <summary>ADR-017: users in the Administrators group may change the report settings.</summary>
    protected override bool CanEditReportSettings =>
        backOfficeSecurity.BackOfficeSecurity?.CurrentUser?.IsAdmin() == true
        || User.IsInRole(UmbracoConstants.Security.AdminGroupAlias);

    /// <summary>
    /// The analytics site of a document (ADR-012, US-1212): the closest configured site root above
    /// it, else the default site. The Insights panel passes the key on as <c>site</c>.
    /// </summary>
    [HttpGet("document-site")]
    public async Task<IActionResult> GetDocumentSite([FromQuery] Guid key, CancellationToken cancellationToken = default)
    {
        var site = documentSites.SiteFor(key);
        var names = await SiteNamesAsync(cancellationToken);
        return Ok(new { site = site.Key, name = names.GetValueOrDefault(site.Key, site.Name) });
    }
}
