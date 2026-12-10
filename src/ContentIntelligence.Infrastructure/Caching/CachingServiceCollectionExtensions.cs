using ContentIntelligence.Core;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Infrastructure.Caching;

public static class CachingServiceCollectionExtensions
{
    /// <summary>
    /// Wraps the most recently registered <see cref="IAnalyticsProvider"/> in a
    /// <see cref="CachingAnalyticsProvider"/> (US-672, ADR-004), keeping its lifetime.
    /// Call after registering the provider; provider packages do this themselves
    /// (e.g. AddMatomoAnalyticsProvider).
    /// </summary>
    public static IServiceCollection AddAnalyticsProviderCaching(this IServiceCollection services, IConfiguration configuration)
    {
        var provider = services.LastOrDefault(d => d.ServiceType == typeof(IAnalyticsProvider))
            ?? throw new InvalidOperationException("Register an IAnalyticsProvider before AddAnalyticsProviderCaching.");

        services.AddProviderResponseCache(configuration);

        services.Remove(provider);
        services.Add(ServiceDescriptor.Describe(
            typeof(IAnalyticsProvider),
            sp => new CachingAnalyticsProvider(
                (IAnalyticsProvider)CreateInner(sp, provider),
                sp.GetRequiredService<ProviderResponseCache>(),
                sp.GetRequiredService<IOptions<ProviderCacheOptions>>()),
            provider.Lifetime));

        return services;
    }

    /// <summary>
    /// The shared response cache and its options, for providers that wrap their own instances
    /// (e.g. one per site, ADR-012) instead of using <see cref="AddAnalyticsProviderCaching"/>.
    /// </summary>
    public static IServiceCollection AddProviderResponseCache(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddLogging();
        services.AddMemoryCache();
        services.TryAddSingleton(TimeProvider.System);
        services.Configure<ProviderCacheOptions>(configuration.GetSection(ProviderCacheOptions.SectionName));
        services.TryAddSingleton<ProviderResponseCache>();
        return services;
    }

    /// <summary>
    /// <see cref="AddProviderResponseCache(IServiceCollection, IConfiguration)"/>, reading the options
    /// from the host's <see cref="IConfiguration"/> in DI, for hosts that register services without
    /// access to the configuration (an Optimizely initialization module, US-1237).
    /// </summary>
    public static IServiceCollection AddProviderResponseCache(this IServiceCollection services)
    {
        services.AddLogging();
        services.AddMemoryCache();
        services.TryAddSingleton(TimeProvider.System);
        services.AddOptions<ProviderCacheOptions>().BindConfiguration(ProviderCacheOptions.SectionName);
        services.TryAddSingleton<ProviderResponseCache>();
        return services;
    }

    private static object CreateInner(IServiceProvider sp, ServiceDescriptor d) =>
        d.ImplementationInstance
        ?? d.ImplementationFactory?.Invoke(sp)
        ?? ActivatorUtilities.CreateInstance(sp, d.ImplementationType!);
}
