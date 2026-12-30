using System.Collections.Concurrent;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using ContentIntelligence.Infrastructure.Caching;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// One Matomo provider per configured site (ADR-012, US-1212): each with its own idSite, Matomo
/// instance and token (a site may use another Matomo, e.g. a separate Matomo Cloud account) and
/// time zone, behind the shared response cache under its own key prefix, so sites never share data.
/// </summary>
public sealed class MatomoAnalyticsProviderFactory : IAnalyticsProviderFactory
{
    /// <summary>The named HttpClient (with the retry policy) every site's requests go through.</summary>
    public const string HttpClientName = "ContentIntelligence.Matomo";

    private readonly IReadOnlyDictionary<string, MatomoOptions> _connections;
    private readonly IReadOnlySet<string> _namedInSettings = new HashSet<string>();
    private readonly IReadOnlyDictionary<string, string> _siteUrls = new Dictionary<string, string>();
    private readonly ConcurrentDictionary<string, MatomoSiteClock> _clocks = new();
    private readonly IHttpClientFactory _httpClients;
    private readonly ProviderResponseCache _cache;
    private readonly IOptions<ProviderCacheOptions> _cacheOptions;
    private readonly TimeProvider _time;
    private readonly ILogger<MatomoAnalyticsProvider> _logger;

    public MatomoAnalyticsProviderFactory(
        IOptions<MatomoOptions> options,
        MatomoSettingsSource source,
        IHttpClientFactory httpClients,
        ProviderResponseCache cache,
        IOptions<ProviderCacheOptions> cacheOptions,
        TimeProvider time,
        ILogger<MatomoAnalyticsProvider> logger)
    {
        (_httpClients, _cache, _cacheOptions, _time, _logger) = (httpClients, cache, cacheOptions, time, logger);
        SetupProblems = MatomoSetup.Problems(options.Value, source.SectionName);
        if (SetupProblems.Count == 0)
        {
            var (sites, connections) = Resolve(options.Value);
            Sites = sites;
            _connections = connections;
            _namedInSettings = NamedInSettings(options.Value);
            _siteUrls = SiteUrls(options.Value);
        }
        else
        {
            // Not configured (US-1222): one placeholder site, whose provider answers "not configured",
            // so the backoffice still starts and the dashboard can say what to set.
            Sites = [new AnalyticsSite("default", "Default")];
            _connections = new Dictionary<string, MatomoOptions>();
            logger.LogInformation("Content Intelligence: Matomo is not configured. {Problems}", string.Join(" ", SetupProblems));
        }
        if (source.SectionName == MatomoOptions.LegacySectionName)
            logger.LogWarning(
                "Content Intelligence reads its Matomo settings from the old \"{Legacy}\" section. Move them to \"{Section}\".",
                MatomoOptions.LegacySectionName, MatomoOptions.SectionName);
    }

    public IReadOnlyList<AnalyticsSite> Sites { get; }

    /// <summary>What is missing or invalid in the Matomo settings (US-1222); empty when configured.</summary>
    public IReadOnlyList<string> SetupProblems { get; }

    public IAnalyticsProvider For(AnalyticsSite site) =>
        SetupProblems.Count > 0
            ? new NotConfiguredAnalyticsProvider(SetupProblems)
            : new CachingAnalyticsProvider(CreateUncached(site), _cache, _cacheOptions, keyPrefix: $"site:{site.Key}:");

    /// <summary>Matomo's report sections for the site (ADR-017), cached; null while Matomo isn't configured.</summary>
    public IAnalyticsReports? ReportsFor(AnalyticsSite site) =>
        SetupProblems.Count > 0
            ? null
            : new CachingAnalyticsReports(new MatomoReports(CreateUncached(site)), _cache, _cacheOptions, keyPrefix: $"site:{site.Key}:");

    /// <summary>Whether the site's name comes from the settings (US-1232: otherwise Matomo's name is used).</summary>
    internal bool HasConfiguredName(string siteKey) => _namedInSettings.Contains(siteKey);

    /// <summary>The site's <c>SiteUrl</c> from the settings, or null (US-1371).</summary>
    internal string? ConfiguredUrl(string siteKey) => _siteUrls.GetValueOrDefault(siteKey);

    private static Dictionary<string, string> SiteUrls(MatomoOptions options) => options.Sites
        .Where(s => !string.IsNullOrWhiteSpace(s.SiteUrl))
        .GroupBy(s => string.IsNullOrWhiteSpace(s.Key) ? s.SiteId.ToString(System.Globalization.CultureInfo.InvariantCulture) : s.Key!)
        .ToDictionary(g => g.Key, g => g.First().SiteUrl!);

    private static HashSet<string> NamedInSettings(MatomoOptions options) => options.Sites
        .Where(s => !string.IsNullOrWhiteSpace(s.Name))
        .Select(s => string.IsNullOrWhiteSpace(s.Key) ? s.SiteId.ToString(System.Globalization.CultureInfo.InvariantCulture) : s.Key!)
        .ToHashSet();

    /// <summary>The Matomo URL, token and site ID of a configured site (US-1230's connection check).</summary>
    internal MatomoOptions Connection(string siteKey) =>
        _connections.TryGetValue(siteKey, out var connection)
            ? connection
            : throw new ArgumentException($"Unknown analytics site \"{siteKey}\".", nameof(siteKey));

    /// <summary>The site's provider without the cache (for tests).</summary>
    internal MatomoAnalyticsProvider CreateUncached(AnalyticsSite site)
    {
        if (!_connections.TryGetValue(site.Key, out var connection))
            throw new ArgumentException($"Unknown analytics site \"{site.Key}\".", nameof(site));

        var client = _httpClients.CreateClient(HttpClientName);
        client.BaseAddress = new Uri(connection.BaseUrl.TrimEnd('/') + '/');
        return new MatomoAnalyticsProvider(client, Options.Create(connection),
            _clocks.GetOrAdd(site.Key, _ => new MatomoSiteClock(_time)), _logger);
    }

    /// <summary>
    /// The sites, default first, and each site's connection. Without <see cref="MatomoOptions.Sites"/>
    /// there is one site from the top-level settings; a site inherits the top-level Matomo URL and
    /// token unless it sets its own.
    /// </summary>
    internal static (IReadOnlyList<AnalyticsSite> Sites, IReadOnlyDictionary<string, MatomoOptions> Connections) Resolve(MatomoOptions options)
    {
        var entries = options.Sites.Count == 0
            ? [new MatomoSiteOptions { SiteId = options.SiteId }]
            : options.Sites;
        var resolved = entries.Select(s =>
        {
            var key = string.IsNullOrWhiteSpace(s.Key) ? s.SiteId.ToString(System.Globalization.CultureInfo.InvariantCulture) : s.Key;
            return (
                Site: new AnalyticsSite(key, string.IsNullOrWhiteSpace(s.Name) ? key : s.Name),
                SiteId: s.SiteId,
                Connection: new MatomoOptions
                {
                    BaseUrl = string.IsNullOrWhiteSpace(s.BaseUrl) ? options.BaseUrl : s.BaseUrl,
                    ApiToken = string.IsNullOrWhiteSpace(s.ApiToken) ? options.ApiToken : s.ApiToken,
                    SiteId = s.SiteId,
                    MergeUrlForms = options.MergeUrlForms,
                });
        }).ToList();

        var duplicate = resolved.GroupBy(r => r.Site.Key).FirstOrDefault(g => g.Count() > 1);
        if (duplicate is not null)
            throw new InvalidOperationException($"Two Matomo sites have the key \"{duplicate.Key}\"; give each a unique Key.");

        var ordered = resolved.OrderByDescending(r => r.SiteId == options.SiteId).ToList(); // stable: the default, then config order
        return (ordered.Select(r => r.Site).ToList(), ordered.ToDictionary(r => r.Site.Key, r => r.Connection));
    }
}

/// <summary>Which config section the Matomo settings came from, so the old one can be warned about once.</summary>
public sealed record MatomoSettingsSource(string SectionName);
