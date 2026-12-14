using ContentIntelligence.Application.Events;
using ContentIntelligence.Application.Reports;
using Microsoft.Extensions.DependencyInjection.Extensions;
using ContentIntelligence.Application.Status;
using Microsoft.Extensions.DependencyInjection;

namespace ContentIntelligence.AspNetCore;

public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Binds the page status thresholds (US-1214) from the <c>ContentIntelligence:PageStatus</c>
    /// config section; the defaults apply when it is absent. Called by each CMS adapter.
    /// </summary>
    public static IServiceCollection AddContentIntelligencePageStatus(this IServiceCollection services)
    {
        services.AddOptions<PageStatusOptions>().BindConfiguration(PageStatusOptions.SectionName);
        return services;
    }

    /// <summary>
    /// Binds the event settings (US-1218) from the <c>ContentIntelligence:Events</c> config section;
    /// none highlighted when it is absent. Called by each CMS adapter.
    /// </summary>
    public static IServiceCollection AddContentIntelligenceEvents(this IServiceCollection services)
    {
        services.AddOptions<EventsOptions>().BindConfiguration(EventsOptions.SectionName);
        return services;
    }

    /// <summary>
    /// Binds which report sections and reports to show (ADR-017) from the <c>ContentIntelligence:Reports</c>
    /// config section, and registers an in-memory store for the settings screen's overrides unless the CMS
    /// adapter registered its own first (Umbraco's key-value store, Optimizely's Dynamic Data Store).
    /// </summary>
    public static IServiceCollection AddContentIntelligenceReports(this IServiceCollection services)
    {
        services.AddOptions<ReportVisibilityOptions>().BindConfiguration(ReportVisibilityOptions.SectionName);
        services.TryAddSingleton<IReportSettingsStore, InMemoryReportSettingsStore>();
        return services;
    }
}
