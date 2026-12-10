using System.Diagnostics;
using System.Reflection;
using ContentIntelligence.Core;
using EPiServer.Framework;
using EPiServer.Framework.Initialization;
using EPiServer.ServiceLocation;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.ApplicationParts;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

namespace ContentIntelligence.Cms.Optimizely.Tests;

/// <summary>
/// US-1237: the package sets itself up. An initialization module registers it during AddCms(),
/// it maps its own controller routes, and a site that still has the old setup lines is unaffected.
/// </summary>
public class OptimizelyPackageSetupTests
{
    [Fact]
    public void The_initialization_module_is_found_by_the_cms()
    {
        var module = typeof(ContentIntelligenceInitialization);

        Assert.True(typeof(IConfigurableModule).IsAssignableFrom(module));
        Assert.NotNull(module.GetCustomAttribute<InitializableModuleAttribute>());
        Assert.Contains(module.GetCustomAttributes<ModuleDependencyAttribute>(),
            d => d.Dependencies.Contains(typeof(EPiServer.Web.InitializationModule)));
    }

    [Fact]
    public void Registering_twice_adds_the_controllers_and_the_route_mapping_once()
    {
        var services = new ServiceCollection();

        services.AddContentIntelligenceOptimizely();
        services.AddContentIntelligenceOptimizely();

        Assert.Single(services, d => d.ImplementationType == typeof(ContentIntelligenceEndpoints));
        var parts = (ApplicationPartManager)services.Single(d => d.ServiceType == typeof(ApplicationPartManager)).ImplementationInstance!;
        Assert.Single(parts.ApplicationParts.OfType<AssemblyPart>(), p => p.Assembly == typeof(ContentIntelligenceEndpoints).Assembly);
    }

    [Fact]
    public void The_matomo_provider_is_registered_from_the_sites_configuration()
    {
        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ContentIntelligence:Matomo:BaseUrl"] = "https://m.test",
            ["ContentIntelligence:Matomo:SiteId"] = "4",
            ["ContentIntelligence:Matomo:ApiToken"] = "t",
        }).Build());

        // What ContentIntelligenceInitialization.ConfigureContainer does.
        services.AddContentIntelligenceOptimizely();
        ContentIntelligence.Providers.Matomo.ServiceCollectionExtensions.AddMatomoAnalyticsProvider(services);
        using var provider = services.BuildServiceProvider();

        Assert.Empty(provider.GetRequiredService<IAnalyticsProviderFactory>().SetupProblems);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void The_package_maps_its_routes_once_whether_or_not_the_site_maps_controllers(bool siteMapsControllers)
    {
        using var provider = MvcServices().BuildServiceProvider();
        var app = new ApplicationBuilder(provider);

        new ContentIntelligenceEndpoints().Configure(site =>
        {
            site.UseRouting();
            if (siteMapsControllers)
                site.UseEndpoints(endpoints => endpoints.MapControllers());
        })(app);

        var routes = ((IEndpointRouteBuilder)app.Properties[ContentIntelligenceEndpoints.EndpointRouteBuilderKey]!).DataSources
            .SelectMany(d => d.Endpoints).OfType<RouteEndpoint>().Select(e => e.RoutePattern.RawText).ToList();
        Assert.Single(routes, r => r == "content-intelligence/api/analytics");
        Assert.Single(routes, r => r == "content-intelligence/dashboard");
    }

    [Fact]
    public void A_site_without_endpoint_routing_is_left_alone()
    {
        using var provider = MvcServices().BuildServiceProvider();
        var app = new ApplicationBuilder(provider);

        new ContentIntelligenceEndpoints().Configure(_ => { })(app);

        Assert.False(app.Properties.ContainsKey(ContentIntelligenceEndpoints.EndpointRouteBuilderKey));
        app.Build();
    }

    private static ServiceCollection MvcServices()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(new DiagnosticListener("test"));
        services.AddSingleton<DiagnosticSource>(sp => sp.GetRequiredService<DiagnosticListener>());
        services.AddSingleton<IWebHostEnvironment>(new TestEnvironment());
        services.AddSingleton<IHostEnvironment>(sp => sp.GetRequiredService<IWebHostEnvironment>());
        services.AddRouting();
        services.AddContentIntelligenceOptimizely();
        return services;
    }

    private sealed class TestEnvironment : IWebHostEnvironment
    {
        public string WebRootPath { get; set; } = "";
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ApplicationName { get; set; } = typeof(OptimizelyPackageSetupTests).Assembly.GetName().Name!;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get; set; } = "";
        public string EnvironmentName { get; set; } = "Development";
    }
}
