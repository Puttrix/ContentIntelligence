using ContentIntelligence.Application.Events;
using ContentIntelligence.Application.Status;
using ContentIntelligence.AspNetCore.Controllers;
using ContentIntelligence.Core;
using EPiServer.Authorization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Cms.Optimizely.Controllers;

/// <summary>
/// Optimizely CMS 13 route for the shared Dashboard API (US-679, ADR-007).
/// Routes: GET /content-intelligence/api/{analytics,top-pages,live}
/// Restricted to CMS editors - anyone who can edit content can see the
/// dashboard, no extra permission model (ADR-006).
/// </summary>
[Route("content-intelligence/api")]
[Authorize(Policy = CmsPolicyNames.CmsEdit)]
public sealed class AnalyticsDashboardController(
    IAnalyticsProvider analyticsProvider, IOptions<PageStatusOptions> pageStatusOptions, IAnalyticsProviderFactory sites,
    IOptions<EventsOptions> eventsOptions)
    : ContentIntelligenceApiControllerBase(analyticsProvider, pageStatusOptions, sites: sites, eventsOptions: eventsOptions);
