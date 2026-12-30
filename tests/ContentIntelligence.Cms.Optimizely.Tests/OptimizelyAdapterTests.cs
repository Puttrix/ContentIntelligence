using System.Reflection;
using ContentIntelligence.AspNetCore.Controllers;
using ContentIntelligence.Cms.Optimizely;
using ContentIntelligence.Cms.Optimizely.Content;
using ContentIntelligence.Cms.Optimizely.Controllers;
using ContentIntelligence.Cms.Optimizely.Gadgets;
using ContentIntelligence.Cms.Optimizely.Navigation;
using EPiServer.Authorization;
using EPiServer.Shell;
using EPiServer.Shell.ViewComposition;
using EPiServer.Shell.Navigation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ApplicationParts;
using Microsoft.Extensions.DependencyInjection;

namespace ContentIntelligence.Cms.Optimizely.Tests;

/// <summary>
/// US-679 / US-1104 / US-1136 acceptance criteria: the Optimizely adapter exposes the shared
/// Dashboard API and the dashboard page under its own routes, only to CMS editors,
/// adds a CMS menu item and an edit-UI Insights gadget for editors, and registers
/// itself with MVC via one IServiceCollection call.
/// </summary>
public class OptimizelyAdapterTests
{
    [Fact]
    public void Controller_reuses_the_shared_dashboard_api()
    {
        Assert.True(typeof(AnalyticsDashboardController).IsSubclassOf(typeof(ContentIntelligenceApiControllerBase)));
    }

    [Fact]
    public void Controller_is_routed_under_content_intelligence_api()
    {
        var route = typeof(AnalyticsDashboardController).GetCustomAttribute<RouteAttribute>();

        Assert.Equal("content-intelligence/api", route?.Template);
    }

    [Fact]
    public void Controller_requires_the_cms_edit_policy()
    {
        var authorize = typeof(AnalyticsDashboardController).GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal(CmsPolicyNames.CmsEdit, authorize.Policy);
    }

    [Fact]
    public void AddContentIntelligenceOptimizely_registers_adapter_assembly_as_mvc_application_part()
    {
        var services = new ServiceCollection();

        services.AddContentIntelligenceOptimizely();

        var partManager = (ApplicationPartManager)services
            .Single(d => d.ServiceType == typeof(ApplicationPartManager))
            .ImplementationInstance!;
        Assert.Contains(
            partManager.ApplicationParts.OfType<AssemblyPart>(),
            part => part.Assembly == typeof(AnalyticsDashboardController).Assembly);
    }

    [Fact]
    public void Dashboard_page_is_routed_and_requires_the_cms_edit_policy()
    {
        var type = typeof(DashboardPageController);

        Assert.Equal("content-intelligence/dashboard", type.GetCustomAttribute<RouteAttribute>()?.Template);
        Assert.Equal(CmsPolicyNames.CmsEdit, type.GetCustomAttribute<AuthorizeAttribute>()?.Policy);
    }

    [Fact]
    public void Dashboard_page_renders_the_dashboard_view()
    {
        var result = Assert.IsType<ViewResult>(new DashboardPageController().Index());

        Assert.Equal("~/Views/ContentIntelligence/Dashboard.cshtml", result.ViewName);
    }

    [Fact]
    public void Menu_provider_is_discoverable_by_the_cms()
    {
        Assert.NotNull(typeof(ContentIntelligenceMenuProvider).GetCustomAttribute<MenuProviderAttribute>());
    }

    [Fact]
    public void Menu_provider_adds_one_cms_section_item_for_editors_linking_to_the_dashboard()
    {
        var item = Assert.Single(new ContentIntelligenceMenuProvider().GetMenuItems());

        Assert.Equal("Content Intelligence", item.Text);
        Assert.Equal("/global/cms/contentintelligence", item.Path);
        Assert.Equal("/content-intelligence/dashboard", item.Url);
        Assert.Equal(CmsPolicyNames.CmsEdit, item.AuthorizationPolicy);
    }

    private sealed class FakeContentUrlProvider(string? url, bool canRead = true) : IContentUrlProvider
    {
        public string? LastId { get; private set; }

        public bool CanRead(string? contentId) => canRead;

        public string? GetPublicPageUrl(string? contentId)
        {
            LastId = contentId;
            return url;
        }
    }

    [Fact]
    public void Insights_gadget_is_an_iframe_component_in_the_assets_pane_that_follows_the_edited_content()
    {
        var gadget = typeof(InsightsGadget).GetCustomAttribute<SiteIFrameComponentAttribute>();

        Assert.NotNull(gadget);
        Assert.Equal(PlugInArea.AssetsDefaultGroup, gadget.PlugInAreas);
        // US-1487: a short title for the assets pane; the description names the product.
        Assert.Equal("Insights", gadget.Title);
        Assert.Equal("Content Intelligence: analytics for the page being edited", gadget.Description);
        Assert.Equal(SiteIFrameComponentAttribute.IFrameWidgetType, gadget.WidgetType);
    }

    [Fact]
    public void Insights_gadget_definition_builds_without_a_shell_module()
    {
        // The CMS calls this while composing the edit UI; the built-in IFrameComponent threw
        // here (no shell module for this assembly) and broke the whole edit view.
        var component = typeof(InsightsGadget).GetCustomAttribute<SiteIFrameComponentAttribute>()!
            .CreateComponentDefinition(typeof(InsightsGadget))
            .CreateComponent();

        Assert.Equal(SiteIFrameComponentAttribute.IFrameWidgetType, component.WidgetType);
        Assert.Equal("/content-intelligence/insights", component.Settings["urlTemplate"]);
        Assert.Equal(true, component.Settings["reloadOnContextChange"]);
        Assert.Equal(false, component.Settings["keepUrlOnContextChange"]);
    }

    [Fact]
    public void Insights_page_is_routed_and_requires_the_cms_edit_policy()
    {
        var type = typeof(InsightsPageController);

        Assert.Equal("content-intelligence/insights", type.GetCustomAttribute<RouteAttribute>()?.Template);
        Assert.Equal(CmsPolicyNames.CmsEdit, type.GetCustomAttribute<AuthorizeAttribute>()?.Policy);
    }

    [Theory]
    [InlineData("/en/alloy-plan/")]
    [InlineData(null)]
    public void Insights_page_renders_the_panel_for_the_edited_contents_public_url(string? url)
    {
        var provider = new FakeContentUrlProvider(url);

        var result = Assert.IsType<ViewResult>(new InsightsPageController(provider).Index("5_12"));

        Assert.Equal("5_12", provider.LastId);
        Assert.Equal(InsightsPageController.ViewPath, result.ViewName);
        Assert.Equal(new InsightsPageModel(url), result.Model);
    }

    [Fact]
    public void Insights_page_is_403_for_content_the_user_may_not_read()
    {
        var provider = new FakeContentUrlProvider("/secret/", canRead: false);

        var result = Assert.IsType<StatusCodeResult>(new InsightsPageController(provider).Index("7"));

        Assert.Equal(403, result.StatusCode);
        Assert.Null(provider.LastId); // the URL is never looked up
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not-a-content-id")]
    [InlineData("0")]
    public void Ids_that_are_not_content_hide_nothing(string? id) =>
        Assert.True(new OptimizelyContentUrlProvider(null!, null!, null!, null!).CanRead(id));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not-a-content-id")]
    [InlineData("0")]
    public void Content_url_provider_returns_null_for_ids_that_are_not_content(string? id)
    {
        // Rejected before the CMS is asked, so no content loader or URL resolver is needed.
        Assert.Null(new OptimizelyContentUrlProvider(null!, null!, null!, null!).GetPublicPageUrl(id));
    }

    [Fact]
    public void AddContentIntelligenceOptimizely_registers_the_content_url_provider()
    {
        var services = new ServiceCollection();

        services.AddContentIntelligenceOptimizely();

        var registration = Assert.Single(services, d => d.ServiceType == typeof(IContentUrlProvider));
        Assert.Equal(typeof(OptimizelyContentUrlProvider), registration.ImplementationType);
    }
}
