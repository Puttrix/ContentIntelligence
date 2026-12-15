using System.Net;
using ContentIntelligence.Core;
using ContentIntelligence.Infrastructure.Caching;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Http;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Http.Resilience;
using Polly;

namespace ContentIntelligence.Providers.Matomo;

public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Registers IAnalyticsProvider against the Matomo Reporting API, with
    /// HttpClientFactory and a retry on transient failures (Microsoft.Extensions.Http.Resilience)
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
        var source = Source(configuration);
        // Bound through BindLeniently, so an empty or non-numeric SiteId (e.g. Docker Compose's
        // ${VAR:-} with VAR unset) is reported as "not configured" instead of throwing on every request.
        services.AddOptions<MatomoOptions>().Configure(options => BindLeniently(source, options));
        services.AddSingleton<IOptionsChangeTokenSource<MatomoOptions>>(new ConfigurationChangeTokenSource<MatomoOptions>(source));
        services.AddSingleton(new MatomoSettingsSource(source.Path));
        services.AddProviderResponseCache(configuration);
        return AddServices(services);
    }

    /// <summary>
    /// <see cref="AddMatomoAnalyticsProvider(IServiceCollection, IConfiguration)"/>, reading the settings
    /// from the host's <see cref="IConfiguration"/> in DI. For hosts that register services without
    /// access to the configuration: the Optimizely package's initialization module (US-1237).
    /// </summary>
    public static IServiceCollection AddMatomoAnalyticsProvider(this IServiceCollection services)
    {
        if (services.Any(d => d.ServiceType == typeof(MatomoAnalyticsProviderFactory)))
            return services;

        services.AddOptions<MatomoOptions>().Configure<IConfiguration>((options, configuration) => BindLeniently(Source(configuration), options));
        services.AddSingleton<IOptionsChangeTokenSource<MatomoOptions>>(sp =>
            new ConfigurationChangeTokenSource<MatomoOptions>(Source(sp.GetRequiredService<IConfiguration>())));
        services.AddSingleton(sp => new MatomoSettingsSource(Source(sp.GetRequiredService<IConfiguration>()).Path));
        services.AddProviderResponseCache();
        return AddServices(services);
    }

    /// <summary>The settings section: ContentIntelligence:Matomo, or the old Matomo section if only that exists.</summary>
    private static IConfigurationSection Source(IConfiguration configuration)
    {
        var section = configuration.GetSection(MatomoOptions.SectionName);
        var legacy = configuration.GetSection(MatomoOptions.LegacySectionName);
        return !section.Exists() && legacy.Exists() ? legacy : section;
    }

    private static IServiceCollection AddServices(IServiceCollection services)
    {
        services.TryAddSingleton(TimeProvider.System);

        services.AddHttpClient(MatomoAnalyticsProviderFactory.HttpClientName)
            // US-1234 (GitHub #8): Microsoft.Extensions.Http.Resilience (Polly v8) instead of Http.Polly
            // (Polly v7), with the same behaviour: three retries, 2, 4 and 8 s apart, on transient
            // failures (5xx, 408, 429, network errors). Deliberately not AddStandardResilienceHandler:
            // its 10 s per-attempt and 30 s total timeouts would cut off page flow (about 20 s) and a
            // page's first segment request (up to a minute); HttpClient's 100 s timeout stays. No
            // circuit breaker: the client is shared by every configured site, which may use different
            // Matomo instances, so one failing instance would block the others.
            .AddResilienceHandler("matomo", pipeline => pipeline.AddRetry(new HttpRetryStrategyOptions
            {
                MaxRetryAttempts = 3,
                BackoffType = DelayBackoffType.Exponential,
                Delay = TimeSpan.FromSeconds(2),
                UseJitter = false,
                // US-1382: not Matomo's time limit (HTTP 500 saying "Maximum execution time"). Each
                // attempt would take as long again and fail the same way; the editor gets the message now.
                ShouldHandle = async args =>
                {
                    if (!HttpClientResiliencePredicates.IsTransient(args.Outcome))
                        return false;
                    if (args.Outcome.Result is not { StatusCode: >= HttpStatusCode.InternalServerError } response)
                        return true;
                    await response.Content.LoadIntoBufferAsync(args.Context.CancellationToken);
                    return !MatomoAnalyticsProvider.IsTimeLimit(await response.Content.ReadAsStringAsync(args.Context.CancellationToken));
                },
            }));

        // US-1230: a check client without retries, the startup check and the health check.
        services.AddHttpClient(MatomoConnectionCheck.HttpClientName, client => client.Timeout = TimeSpan.FromSeconds(10));
        services.AddSingleton<MatomoConnectionCheck>();
        services.AddSingleton<IAnalyticsSetupWarnings>(sp => sp.GetRequiredService<MatomoConnectionCheck>());
        services.AddSingleton<IAnalyticsSiteNames>(sp => sp.GetRequiredService<MatomoConnectionCheck>());
        services.AddHostedService<MatomoStartupCheck>();
        services.AddHealthChecks().AddCheck<MatomoHealthCheck>(MatomoHealthCheck.Name, tags: ["content-intelligence"]);
        services.TryAddSingleton<MatomoHealthCheck>();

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

    /// <summary>
    /// Binds <paramref name="source"/> like <c>Bind</c>, but a <c>SiteId</c> that isn't a whole number
    /// (empty, "abc") binds as 0, which <see cref="MatomoSetup"/> reports as missing.
    /// </summary>
    internal static void BindLeniently(IConfiguration source, MatomoOptions options)
    {
        var invalid = source.AsEnumerable(makePathsRelative: true)
            .Where(kv => (kv.Key == "SiteId" || kv.Key.EndsWith(":SiteId", StringComparison.Ordinal))
                && !int.TryParse(kv.Value, System.Globalization.NumberStyles.Integer, System.Globalization.CultureInfo.InvariantCulture, out _)
                && kv.Value is not null)
            .ToDictionary(kv => kv.Key, kv => (string?)"0");
        if (invalid.Count == 0)
        {
            source.Bind(options);
            return;
        }
        new ConfigurationBuilder()
            .AddInMemoryCollection(source.AsEnumerable(makePathsRelative: true).Where(kv => kv.Value is not null))
            .AddInMemoryCollection(invalid)
            .Build()
            .Bind(options);
    }
}
