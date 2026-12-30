using System.Net;
using System.Net.Sockets;
using System.Text.Json;
using ContentIntelligence.Core;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>The result of asking Matomo for one configured site (US-1230).</summary>
/// <param name="Problem">Why the site can't be read, in plain words; null when it can. Never contains the token.</param>
/// <param name="MainUrl">The site's main URL as Matomo has it (US-1371, for the assistant tools' answers); null if unknown.</param>
public sealed record MatomoSiteStatus(string SiteKey, int SiteId, string? MatomoName, string? Problem, string? MainUrl = null)
{
    public bool Ok => Problem is null;
}

/// <summary>
/// Asks Matomo once for each configured site (GitHub issue #3, US-1230), so a wrong token, address
/// or site ID shows up in the log at startup and in a health check, not only when an editor opens
/// the dashboard. Uses its own HTTP client without retries and with a short timeout, so a Matomo
/// that is down is reported in seconds.
/// </summary>
public sealed class MatomoConnectionCheck : IAnalyticsSetupWarnings, IAnalyticsSiteNames
{
    /// <summary>The named HttpClient for checks: no retry handler, 10 s timeout.</summary>
    public const string HttpClientName = "ContentIntelligence.Matomo.Check";

    private readonly MatomoAnalyticsProviderFactory factory;
    private readonly IHttpClientFactory httpClients;
    private readonly ILogger<MatomoConnectionCheck> logger;
    private readonly Lazy<Task<IReadOnlyList<string>>> _tokenWarnings;
    private readonly Lazy<Task<IReadOnlyList<MatomoSiteStatus>>> _startupStatuses;

    public MatomoConnectionCheck(MatomoAnalyticsProviderFactory factory, IHttpClientFactory httpClients, ILogger<MatomoConnectionCheck> logger)
    {
        (this.factory, this.httpClients, this.logger) = (factory, httpClients, logger);
        _tokenWarnings = new(ComputeTokenWarningsAsync, LazyThreadSafetyMode.ExecutionAndPublication);
        _startupStatuses = new(() => CheckAsync(), LazyThreadSafetyMode.ExecutionAndPublication);
    }

    /// <summary>The first check after the app started (US-1230's startup log, US-1232's site names), asked once.</summary>
    public Task<IReadOnlyList<MatomoSiteStatus>> StartupStatusesAsync(CancellationToken cancellationToken = default) =>
        _startupStatuses.Value.WaitAsync(cancellationToken);

    /// <summary>
    /// Matomo's names for sites without a <c>Name</c> in the settings (GitHub issue #5, US-1232), read
    /// once per app start; a site Matomo couldn't be asked about keeps its ID as its name.
    /// </summary>
    public async Task<IReadOnlyDictionary<string, string>> GetNamesAsync(CancellationToken cancellationToken = default)
    {
        IReadOnlyList<MatomoSiteStatus> statuses;
        try { statuses = await StartupStatusesAsync(cancellationToken); }
        catch (Exception ex) when (ex is not OperationCanceledException) { return new Dictionary<string, string>(); }
        return statuses
            .Where(s => s.Ok && !string.IsNullOrWhiteSpace(s.MatomoName) && !factory.HasConfiguredName(s.SiteKey))
            .ToDictionary(s => s.SiteKey, s => s.MatomoName!);
    }

    /// <summary>
    /// The sites' public URLs (US-1371): <c>SiteUrl</c> from the settings, else the main URL Matomo has for
    /// the site, read once per app start. Sites with neither are left out.
    /// </summary>
    public async Task<IReadOnlyDictionary<string, string>> GetUrlsAsync(CancellationToken cancellationToken = default)
    {
        var urls = factory.Sites.Select(s => (s.Key, Url: factory.ConfiguredUrl(s.Key)))
            .Where(s => s.Url is not null).ToDictionary(s => s.Key, s => s.Url!);
        if (urls.Count == factory.Sites.Count || factory.SetupProblems.Count > 0)
            return urls;
        IReadOnlyList<MatomoSiteStatus> statuses;
        try { statuses = await StartupStatusesAsync(cancellationToken); }
        catch (Exception ex) when (ex is not OperationCanceledException) { return urls; }
        foreach (var status in statuses.Where(s => s.Ok && s.MainUrl is not null && !urls.ContainsKey(s.SiteKey)))
            urls[status.SiteKey] = status.MainUrl!;
        return urls;
    }

    /// <summary>
    /// Warnings about tokens that can do more than view (GitHub issue #2, US-1231): asked once per
    /// app start, logged once, and shown on the dashboard. Empty when not configured, when every token
    /// can only view, or when Matomo can't be asked.
    /// </summary>
    public Task<IReadOnlyList<string>> GetWarningsAsync(CancellationToken cancellationToken = default) =>
        _tokenWarnings.Value.WaitAsync(cancellationToken);

    private async Task<IReadOnlyList<string>> ComputeTokenWarningsAsync()
    {
        if (factory.SetupProblems.Count > 0)
            return [];
        var connections = factory.Sites.Select(s => factory.Connection(s.Key)).ToList();
        // US-1348 (review S3): needs no call to Matomo, so it's shown even when Matomo can't be asked.
        var warnings = connections.Select(c => c.BaseUrl.TrimEnd('/')).Distinct(StringComparer.OrdinalIgnoreCase)
            .Select(PlainHttpWarning).OfType<string>().ToList();
        try
        {
            // One check per Matomo instance and token, however many sites share them.
            var distinct = connections.GroupBy(c => (c.BaseUrl.TrimEnd('/'), c.ApiToken)).Select(g => g.First());
            warnings.AddRange((await Task.WhenAll(distinct.Select(TokenWarningAsync))).OfType<string>());
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Content Intelligence: could not ask Matomo what the token may do.");
        }
        foreach (var warning in warnings)
            logger.LogWarning("Content Intelligence: {Warning}", warning);
        return warnings;
    }

    /// <summary>
    /// A warning when Matomo is reached over plain http on another machine (US-1348, review S3): the token
    /// is in every request's body, so it would cross the network unencrypted. Loopback addresses are fine.
    /// </summary>
    internal static string? PlainHttpWarning(string baseUrl) =>
        Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttp && !uri.IsLoopback
            ? $"Matomo at {uri.Host} is reached over http://, so the API token is sent unencrypted with every request. Use an https:// address."
            : null;

    /// <summary>A warning when the token can do more than view; null when it can only view or Matomo can't tell.</summary>
    private async Task<string?> TokenWarningAsync(MatomoOptions connection)
    {
        var host = new Uri(connection.BaseUrl).Host;
        var superUser = await PostJsonAsync(connection, "UsersManager.hasSuperUserAccess", CancellationToken.None);
        if (superUser is { ValueKind: JsonValueKind.Object } su && su.TryGetProperty("value", out var value) && value.ValueKind == JsonValueKind.True)
            return $"The Matomo token for {host} belongs to a super user, so it can change every setting in Matomo. A token from a user with view access is enough.";

        var admin = SiteIds(await PostJsonAsync(connection, "SitesManager.getSitesIdWithAdminAccess", CancellationToken.None));
        if (admin.Count > 0)
            return $"The Matomo token for {host} has admin access to {Sites(admin)}, so it can change Matomo settings. A token from a user with view access is enough.";

        var write = SiteIds(await PostJsonAsync(connection, "SitesManager.getSitesIdWithWriteAccess", CancellationToken.None));
        if (write.Count > 0)
            return $"The Matomo token for {host} has write access to {Sites(write)}, so it can change Matomo data. A token from a user with view access is enough.";
        return null;

        static string Sites(List<int> ids) => (ids.Count == 1 ? "site " : "sites ") + string.Join(", ", ids);
        static List<int> SiteIds(JsonElement? json) => json is { ValueKind: JsonValueKind.Array } array
            ? array.EnumerateArray().Select(e => e.ValueKind == JsonValueKind.Number ? e.GetInt32() : int.TryParse(e.GetString(), out var i) ? i : 0).Where(i => i > 0).ToList()
            : [];
    }

    /// <summary>The JSON answer of a Matomo API method; null on any failure or Matomo error.</summary>
    private async Task<JsonElement?> PostJsonAsync(MatomoOptions connection, string method, CancellationToken cancellationToken)
    {
        try
        {
            var client = httpClients.CreateClient(HttpClientName);
            client.BaseAddress = new Uri(connection.BaseUrl.TrimEnd('/') + '/');
            using var request = new HttpRequestMessage(HttpMethod.Post, "index.php")
            {
                Content = new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["module"] = "API",
                    ["method"] = method,
                    ["format"] = "JSON",
                    ["token_auth"] = connection.ApiToken,
                }),
            };
            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
                return null;
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (MatomoErrorMessage(body) is not null)
                return null;
            using var document = JsonDocument.Parse(body);
            return document.RootElement.Clone();
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            return null;
        }
    }

    /// <summary>One status per configured site; empty when Matomo is not configured.</summary>
    public async Task<IReadOnlyList<MatomoSiteStatus>> CheckAsync(CancellationToken cancellationToken = default)
    {
        if (factory.SetupProblems.Count > 0)
            return [];
        return await Task.WhenAll(factory.Sites.Select(site => CheckSiteAsync(site.Key, cancellationToken)));
    }

    private async Task<MatomoSiteStatus> CheckSiteAsync(string siteKey, CancellationToken cancellationToken)
    {
        var connection = factory.Connection(siteKey);
        try
        {
            var client = httpClients.CreateClient(HttpClientName);
            client.BaseAddress = new Uri(connection.BaseUrl.TrimEnd('/') + '/');
            using var request = new HttpRequestMessage(HttpMethod.Post, "index.php")
            {
                Content = new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["module"] = "API",
                    ["method"] = "SitesManager.getSiteFromId",
                    ["idSite"] = connection.SiteId.ToString(System.Globalization.CultureInfo.InvariantCulture),
                    ["format"] = "JSON",
                    ["token_auth"] = connection.ApiToken,
                }),
            };
            using var response = await client.SendAsync(request, cancellationToken);
            // Matomo answers a wrong token and an unknown site alike with HTTP 401 and a JSON message
            // ("Unable to authenticate with the provided token..." / "...requires 'view' access for
            // the website id = N."), so its message is what tells the two apart.
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            var error = MatomoErrorMessage(body);
            if (error is not null)
                return Failed($"Matomo said: {error}");
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
                return Failed($"Matomo refused the token (HTTP {(int)response.StatusCode}).");
            if (!response.IsSuccessStatusCode)
                return Failed($"Matomo answered HTTP {(int)response.StatusCode}.");

            using var document = JsonDocument.Parse(body);
            var root = document.RootElement;
            var name = root.ValueKind == JsonValueKind.Object && root.TryGetProperty("name", out var n) ? n.GetString() : null;
            var mainUrl = root.ValueKind == JsonValueKind.Object && root.TryGetProperty("main_url", out var u) && u.ValueKind == JsonValueKind.String ? u.GetString() : null;
            return new MatomoSiteStatus(siteKey, connection.SiteId, name, null, string.IsNullOrWhiteSpace(mainUrl) ? null : mainUrl);
        }
        catch (HttpRequestException ex) when (ex.InnerException is SocketException { SocketErrorCode: SocketError.HostNotFound or SocketError.TryAgain or SocketError.NoData })
        {
            return Failed($"Matomo's address ({new Uri(connection.BaseUrl).Host}) could not be found (DNS).");
        }
        catch (HttpRequestException ex)
        {
            return Failed($"Matomo could not be reached: {ex.Message}");
        }
        catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return Failed("Matomo did not answer within 10 seconds.");
        }
        catch (JsonException)
        {
            return Failed("Matomo's answer was not JSON; check BaseUrl points at Matomo.");
        }

        MatomoSiteStatus Failed(string problem) => new(siteKey, connection.SiteId, null, problem);
    }

    /// <summary>Matomo's error message from a <c>{"result":"error","message":...}</c> body; null otherwise.</summary>
    private static string? MatomoErrorMessage(string body)
    {
        try
        {
            using var document = JsonDocument.Parse(body);
            var root = document.RootElement;
            return root.ValueKind == JsonValueKind.Object && root.TryGetProperty("result", out var result) && result.ValueKind == JsonValueKind.String && result.GetString() == "error"
                ? (root.TryGetProperty("message", out var message) ? message.GetString() : null) ?? "error"
                : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}

/// <summary>Runs <see cref="MatomoConnectionCheck"/> once at startup, in the background, and logs the result (US-1230).</summary>
public sealed class MatomoStartupCheck(MatomoConnectionCheck check, MatomoAnalyticsProviderFactory factory, ILogger<MatomoStartupCheck> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Yield(); // never hold up the host's startup
        try
        {
            if (factory.SetupProblems.Count > 0)
                return; // the factory has already logged "not configured" (information, not an error)
            var tokenWarnings = check.GetWarningsAsync(stoppingToken); // logged once, by the check itself
            foreach (var status in await check.StartupStatusesAsync(stoppingToken))
            {
                if (status.Ok)
                    logger.LogInformation("Content Intelligence: Matomo OK, site {SiteId} \"{MatomoName}\" ({SiteKey}).", status.SiteId, status.MatomoName, status.SiteKey);
                else
                    logger.LogWarning("Content Intelligence: Matomo site {SiteId} ({SiteKey}) can't be read. {Problem}", status.SiteId, status.SiteKey, status.Problem);
            }
            await tokenWarnings;
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Content Intelligence: the Matomo startup check failed.");
        }
    }
}

/// <summary>
/// ASP.NET Core health check for the Matomo connection (US-1230): Healthy when every site can be
/// read, Degraded when Matomo is not configured, Unhealthy when a site can't be read. The result is
/// kept for a minute, so frequent probes don't each call Matomo.
/// </summary>
public sealed class MatomoHealthCheck(MatomoConnectionCheck check, MatomoAnalyticsProviderFactory factory, TimeProvider time) : IHealthCheck
{
    public const string Name = "content-intelligence-matomo";
    private static readonly TimeSpan CacheFor = TimeSpan.FromMinutes(1);
    private readonly SemaphoreSlim _gate = new(1, 1);
    private (DateTimeOffset At, HealthCheckResult Result)? _last;

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        if (factory.SetupProblems.Count > 0)
            return HealthCheckResult.Degraded("Matomo is not configured. " + string.Join(" ", factory.SetupProblems));

        await _gate.WaitAsync(cancellationToken);
        try
        {
            if (_last is { } last && time.GetUtcNow() - last.At < CacheFor)
                return last.Result;
            var statuses = await check.CheckAsync(cancellationToken);
            var data = statuses.ToDictionary(s => s.SiteKey, s => (object)(s.Problem ?? $"OK, site {s.SiteId} \"{s.MatomoName}\""));
            var failed = statuses.Where(s => !s.Ok).ToList();
            var result = failed.Count == 0
                ? HealthCheckResult.Healthy($"Matomo OK for {statuses.Count} site(s).", data)
                : HealthCheckResult.Unhealthy(string.Join(" ", failed.Select(s => $"Site {s.SiteId} ({s.SiteKey}): {s.Problem}")), data: data);
            _last = (time.GetUtcNow(), result);
            return result;
        }
        finally
        {
            _gate.Release();
        }
    }
}
