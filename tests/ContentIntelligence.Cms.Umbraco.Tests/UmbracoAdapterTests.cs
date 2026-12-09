using System.Reflection;
using ContentIntelligence.AspNetCore.Controllers;
using ContentIntelligence.Cms.Umbraco.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Umbraco.Cms.Web.Common.Authorization;

namespace ContentIntelligence.Cms.Umbraco.Tests;

/// <summary>
/// US-670 / US-1114 acceptance criteria: the Umbraco adapter exposes the shared
/// Dashboard API under the backoffice route, only to backoffice users.
/// </summary>
public class UmbracoAdapterTests
{
    [Fact]
    public void Controller_reuses_the_shared_dashboard_api()
    {
        Assert.True(typeof(AnalyticsDashboardController).IsSubclassOf(typeof(ContentIntelligenceApiControllerBase)));
    }

    [Fact]
    public void Controller_is_routed_under_umbraco_api_content_intelligence()
    {
        var route = typeof(AnalyticsDashboardController).GetCustomAttribute<RouteAttribute>();

        Assert.Equal("umbraco/api/content-intelligence", route?.Template);
    }

    [Fact]
    public void Controller_requires_the_backoffice_access_policy()
    {
        var authorize = typeof(AnalyticsDashboardController).GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal(AuthorizationPolicies.BackOfficeAccess, authorize.Policy);
    }

    [Fact]
    public void No_action_opts_out_of_authorization()
    {
        var anonymous = typeof(AnalyticsDashboardController)
            .GetMethods(BindingFlags.Public | BindingFlags.Instance)
            .Where(m => m.GetCustomAttribute<AllowAnonymousAttribute>() is not null)
            .Select(m => m.Name);

        Assert.Empty(anonymous);
    }
}
