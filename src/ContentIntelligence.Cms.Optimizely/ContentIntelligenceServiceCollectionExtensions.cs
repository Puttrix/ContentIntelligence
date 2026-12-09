using System.Reflection;
using ContentIntelligence.AspNetCore;
using ContentIntelligence.Cms.Optimizely.Content;
using Microsoft.Extensions.DependencyInjection;

namespace ContentIntelligence.Cms.Optimizely;

/// <summary>
/// Optimizely has no IComposer equivalent, so the host site calls this from
/// Program.cs / Startup.ConfigureServices after AddCms().
/// </summary>
public static class ContentIntelligenceServiceCollectionExtensions
{
    /// <summary>
    /// Registers the Content Intelligence API, dashboard page and Insights panel controllers
    /// so that ASP.NET Core's MVC pipeline discovers them from this class library assembly,
    /// plus the content-to-URL lookup the Insights panel uses (US-1136) and the page status
    /// thresholds (US-1214).
    /// The host must also map attribute-routed controllers (endpoints.MapControllers())
    /// and register an <see cref="Core.IAnalyticsProvider"/> (e.g. Providers.Matomo),
    /// same as with Cms.Umbraco.
    /// </summary>
    /// <remarks>
    /// No protected shell module is registered: the CMS 13 docs say a menu provider
    /// must belong to one, but verified against CMS 13.5.0 the
    /// <see cref="Navigation.ContentIntelligenceMenuProvider"/> is picked up without it,
    /// while registering a module with no on-disk module folder only logs
    /// "ModuleFinder couldn't find a directory" errors at startup (US-1104).
    /// </remarks>
    public static IServiceCollection AddContentIntelligenceOptimizely(this IServiceCollection services)
    {
        services
            .AddControllersWithViews()
            .AddApplicationPart(Assembly.GetExecutingAssembly());
        services.AddTransient<IContentUrlProvider, OptimizelyContentUrlProvider>();
        services.AddContentIntelligencePageStatus();
        services.AddContentIntelligenceEvents();

        return services;
    }
}
