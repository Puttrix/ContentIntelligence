using ContentIntelligence.Core;
using ContentIntelligence.Infrastructure.Caching;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Http;
using Microsoft.Extensions.Options;
using Polly;
using Polly.Extensions.Http;

namespace ContentIntelligence.Providers.Matomo;

public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Registers IAnalyticsProvider against the Matomo Reporting API, with
    /// HttpClientFactory and a Polly retry policy on transient failures
    /// (TRD section 3, section 9), behind the shared response cache
    /// (US-672, ADR-004; config section ContentIntelligence:Cache), and an
    /// IAnalyticsProviderFactory with one provider per configured site (ADR-012, US-1212).
    /// </summary>
    public static IServiceCollection AddMatomoAnalyticsProvider(this IServiceCollection services, IConfiguration configuration)
    {
        // Idempotent (US-1222): the Umbraco package registers Matomo itself, and a host that still
        // calls this from Program.cs must not bind the settings twice (Sites would be doubled).
        if (services.Any(d => d.ServiceType == typeof(MatomoAnalyticsProviderFactory)))
            return services;

        // ADR-012: ContentIntelligence:Matomo; the old Matomo section still works (with a warning).
        var section = configuration.GetSection(MatomoOptions.SectionName);
        var legacy = configuration.GetSection(MatomoOptions.LegacySectionName);
        var source = !section.Exists() && legacy.Exists() ? legacy : section;
        services.Configure<MatomoOptions>(source);
        services.AddSingleton(new MatomoSettingsSource(source.Path));
        services.TryAddSingleton(TimeProvider.System);

        services.AddHttpClient(MatomoAnalyticsProviderFactory.HttpClientName)
            .AddPolicyHandler(HttpPolicyExtensions
                .HandleTransientHttpError()
                .WaitAndRetryAsync(3, retryAttempt => TimeSpan.FromSeconds(Math.Pow(2, retryAttempt))));

        services.AddProviderResponseCache(configuration);
        services.AddSingleton<MatomoAnalyticsProviderFactory>();
        services.AddSingleton<IAnalyticsProviderFactory>(sp => sp.GetRequiredService<MatomoAnalyticsProviderFactory>());
        // The plain IAnalyticsProvider is the default site's (cached) provider, so single-site hosts are unchanged.
        services.AddTransient<IAnalyticsProvider>(sp =>
        {
            var factory = sp.GetRequiredService<IAnalyticsProviderFactory>();
            return factory.For(factory.Sites[0]);
        });

        return services;
    }
}
