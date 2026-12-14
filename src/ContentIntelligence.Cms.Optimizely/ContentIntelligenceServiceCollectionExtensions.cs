using System.Reflection;
using ContentIntelligence.AspNetCore;
using ContentIntelligence.Application.Reports;
using ContentIntelligence.Cms.Optimizely.Content;
using ContentIntelligence.Cms.Optimizely.Reports;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;

namespace ContentIntelligence.Cms.Optimizely;

/// <summary>
/// The package's registrations. <see cref="ContentIntelligenceInitialization"/> calls them during
/// <c>AddCms()</c>, so a site needs no code (US-1237); a host that still calls them is fine.
/// </summary>
public static class ContentIntelligenceServiceCollectionExtensions
{
    /// <summary>
    /// Registers the Content Intelligence API, dashboard page and Insights panel controllers
    /// so that ASP.NET Core's MVC pipeline discovers them from this class library assembly,
    /// plus the content-to-URL lookup the Insights panel uses (US-1136) and the page status
    /// thresholds (US-1214).
    /// The Matomo provider is registered by <see cref="ContentIntelligenceInitialization"/>.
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
        // Idempotent (US-1237): the initialization module calls this, and so may an older host's
        // Startup. Adding the application part twice would register every controller action twice.
        if (services.Any(d => d.ServiceType == typeof(Marker)))
            return services;
        services.AddSingleton<Marker>();

        services
            .AddControllersWithViews()
            .AddApplicationPart(Assembly.GetExecutingAssembly());
        // The package maps its own controller routes: no MapControllers() needed in the site.
        services.AddTransient<IStartupFilter, ContentIntelligenceEndpoints>();
        services.AddTransient<IContentUrlProvider, OptimizelyContentUrlProvider>();
        services.AddContentIntelligencePageStatus();
        services.AddContentIntelligenceEvents();
        // ADR-017: the settings screen's overrides in the Dynamic Data Store, before the in-memory fallback.
        services.AddSingleton<IReportSettingsStore, OptimizelyReportSettingsStore>();
        services.AddContentIntelligenceReports();

        return services;
    }

    private sealed class Marker;
}
