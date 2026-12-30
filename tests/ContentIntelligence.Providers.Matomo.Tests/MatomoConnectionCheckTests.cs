using System.Net;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Hosting;

namespace ContentIntelligence.Providers.Matomo.Tests;

/// <summary>
/// GitHub issue #3 (US-1230): the Matomo connection is checked at startup and by a health check,
/// with the reason when a site can't be read, never the token.
/// </summary>
public class MatomoConnectionCheckTests
{
    private sealed class ManualTime : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = new(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
        public override DateTimeOffset GetUtcNow() => Now;
    }

    private static HttpResponseMessage Json(string json, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static ServiceProvider Services(FakeHttpMessageHandler handler, ManualTime? time = null, bool configured = true)
    {
        var settings = configured
            ? new Dictionary<string, string?>
            {
                ["ContentIntelligence:Matomo:BaseUrl"] = "https://matomo.example.test",
                ["ContentIntelligence:Matomo:SiteId"] = "5",
                ["ContentIntelligence:Matomo:ApiToken"] = "secret-token",
            }
            : [];
        var services = new ServiceCollection();
        services.AddLogging();
        if (time is not null)
            services.AddSingleton<TimeProvider>(time);
        services.AddMatomoAnalyticsProvider(new ConfigurationBuilder().AddInMemoryCollection(settings).Build());
        services.AddHttpClient(MatomoConnectionCheck.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => handler);
        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task A_readable_site_is_ok_with_its_Matomo_name()
    {
        var handler = new FakeHttpMessageHandler(Json("""{"idsite":"5","name":"Corporate site","timezone":"UTC"}"""));
        using var services = Services(handler);

        var status = Assert.Single(await services.GetRequiredService<MatomoConnectionCheck>().CheckAsync());

        Assert.True(status.Ok);
        Assert.Equal((5, "Corporate site"), (status.SiteId, status.MatomoName));
        var request = Assert.Single(handler.Requests);
        Assert.Contains("method=SitesManager.getSiteFromId", request.Body);
        Assert.DoesNotContain("token_auth", request.RequestUri.Query);
    }

    [Fact]
    public async Task A_Matomo_error_is_reported_with_Matomo_s_message_and_without_the_token()
    {
        var handler = new FakeHttpMessageHandler(Json("""{"result":"error","message":"You can't access this resource as it requires 'view' access for the website id = 5."}"""));
        using var services = Services(handler);

        var status = Assert.Single(await services.GetRequiredService<MatomoConnectionCheck>().CheckAsync());

        Assert.False(status.Ok);
        Assert.Equal("Matomo said: You can't access this resource as it requires 'view' access for the website id = 5.", status.Problem);
        Assert.DoesNotContain("secret-token", status.Problem);
    }

    [Theory]
    [InlineData("Unable to authenticate with the provided token. It is either invalid or expired.")]
    [InlineData("You can't access this resource as it requires 'view' access for the website id = 999999.")]
    public async Task Matomo_s_401_message_tells_a_wrong_token_from_an_unknown_site(string message)
    {
        // As the Demo Matomo answers (checked live 2026-12-10).
        var handler = new FakeHttpMessageHandler(Json($$"""{"result":"error","message":"{{message}}"}""", HttpStatusCode.Unauthorized));
        using var services = Services(handler);

        var status = Assert.Single(await services.GetRequiredService<MatomoConnectionCheck>().CheckAsync());

        Assert.Equal($"Matomo said: {message}", status.Problem);
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized, "Matomo refused the token (HTTP 401).")]
    [InlineData(HttpStatusCode.BadGateway, "Matomo answered HTTP 502.")]
    public async Task Http_failures_are_reported_once_without_retries(HttpStatusCode code, string expected)
    {
        var handler = new FakeHttpMessageHandler(new HttpResponseMessage(code));
        using var services = Services(handler);

        var status = Assert.Single(await services.GetRequiredService<MatomoConnectionCheck>().CheckAsync());

        Assert.Equal(expected, status.Problem);
        Assert.Single(handler.Requests);
    }

    [Fact]
    public async Task Not_configured_is_degraded_not_unhealthy_and_calls_nothing()
    {
        var handler = new FakeHttpMessageHandler(Json("{}"));
        using var services = Services(handler, configured: false);

        var result = await services.GetRequiredService<HealthCheckService>().CheckHealthAsync();

        Assert.Equal(HealthStatus.Degraded, result.Entries[MatomoHealthCheck.Name].Status);
        Assert.Contains("ContentIntelligence:Matomo:ApiToken is missing.", result.Entries[MatomoHealthCheck.Name].Description);
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task Health_is_unhealthy_with_the_reason_and_cached_for_a_minute()
    {
        var time = new ManualTime();
        var handler = new FakeHttpMessageHandler(
            Json("""{"result":"error","message":"Not allowed."}"""),
            Json("""{"idsite":"5","name":"Corporate site"}"""));
        using var services = Services(handler, time);
        var health = services.GetRequiredService<HealthCheckService>();

        var first = (await health.CheckHealthAsync()).Entries[MatomoHealthCheck.Name];
        time.Now += TimeSpan.FromSeconds(30);
        var cached = (await health.CheckHealthAsync()).Entries[MatomoHealthCheck.Name];
        time.Now += TimeSpan.FromSeconds(31);
        var fresh = (await health.CheckHealthAsync()).Entries[MatomoHealthCheck.Name];

        Assert.Equal(HealthStatus.Unhealthy, first.Status);
        Assert.Equal("Site 5 (5): Matomo said: Not allowed.", first.Description);
        Assert.Equal(HealthStatus.Unhealthy, cached.Status);
        Assert.Equal(HealthStatus.Healthy, fresh.Status);
        Assert.Equal(2, handler.Requests.Count);
    }

    [Fact]
    public void The_startup_check_is_a_hosted_service()
    {
        using var services = Services(new FakeHttpMessageHandler(Json("{}")));

        Assert.Contains(services.GetServices<IHostedService>(), s => s is MatomoStartupCheck);
    }
}

/// <summary>GitHub issue #2 (US-1231): a token that can do more than view is pointed out, once per app start.</summary>
public class MatomoTokenAccessTests
{
    private static HttpResponseMessage Json(string json) => new(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    /// <summary>Answers by Matomo method, as the Demo Matomo does (shapes checked live 2026-12-10).</summary>
    private static FakeHttpMessageHandler Matomo(bool superUser = false, string admin = "[]", string write = "[]") => new()
    {
        Respond = body => body switch
        {
            _ when body!.Contains("method=UsersManager.hasSuperUserAccess") => Json($$"""{"value":{{(superUser ? "true" : "false")}}}"""),
            _ when body.Contains("method=SitesManager.getSitesIdWithAdminAccess") => Json(admin),
            _ when body.Contains("method=SitesManager.getSitesIdWithWriteAccess") => Json(write),
            _ => Json("""{"result":"error","message":"unexpected"}"""),
        },
    };

    private static ServiceProvider Services(FakeHttpMessageHandler handler, params (string Key, string Value)[] extra)
    {
        var settings = new Dictionary<string, string?>
        {
            ["ContentIntelligence:Matomo:BaseUrl"] = "https://matomo.example.test",
            ["ContentIntelligence:Matomo:SiteId"] = "5",
            ["ContentIntelligence:Matomo:ApiToken"] = "secret-token",
        };
        foreach (var (k, v) in extra) settings[k] = v;
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddMatomoAnalyticsProvider(new ConfigurationBuilder().AddInMemoryCollection(settings).Build());
        services.AddHttpClient(MatomoConnectionCheck.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => handler);
        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task A_view_only_token_gives_no_warning()
    {
        using var services = Services(Matomo());

        Assert.Empty(await services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSetupWarnings>().GetWarningsAsync());
    }

    [Fact]
    public async Task A_super_user_token_is_pointed_out_without_the_token()
    {
        using var services = Services(Matomo(superUser: true));

        var warning = Assert.Single(await services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSetupWarnings>().GetWarningsAsync());

        Assert.Equal("The Matomo token for matomo.example.test belongs to a super user, so it can change every setting in Matomo. A token from a user with view access is enough.", warning);
    }

    [Theory]
    [InlineData("[5,7]", "[]", "has admin access to sites 5, 7, so it can change Matomo settings.")]
    [InlineData("[]", "[\"5\"]", "has write access to site 5, so it can change Matomo data.")]
    public async Task Admin_or_write_access_is_pointed_out(string admin, string write, string expected)
    {
        using var services = Services(Matomo(admin: admin, write: write));

        var warning = Assert.Single(await services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSetupWarnings>().GetWarningsAsync());

        Assert.Contains(expected, warning);
    }

    [Fact]
    public async Task Matomo_is_asked_once_per_app_start_and_once_per_token()
    {
        var handler = Matomo(admin: "[5]");
        using var services = Services(handler,
            ("ContentIntelligence:Matomo:Sites:0:SiteId", "5"), ("ContentIntelligence:Matomo:Sites:1:SiteId", "7"));
        var check = services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSetupWarnings>();

        Assert.Single(await check.GetWarningsAsync());
        Assert.Single(await check.GetWarningsAsync());

        Assert.Equal(2, handler.Requests.Count); // super user + admin, for the one shared token, once
    }

    [Theory]
    [InlineData("http://matomo.example.test", true)]
    [InlineData("http://10.0.0.5:8080/matomo", true)]
    [InlineData("https://matomo.example.test", false)]
    [InlineData("http://localhost:8080", false)]
    [InlineData("http://127.0.0.1", false)]
    [InlineData("http://[::1]:8080", false)]
    public void Plain_http_to_another_machine_is_pointed_out(string baseUrl, bool warned)
    {
        // US-1348 (review S3).
        var warning = MatomoConnectionCheck.PlainHttpWarning(baseUrl);

        Assert.Equal(warned, warning is not null);
        if (warned)
            Assert.EndsWith("is reached over http://, so the API token is sent unencrypted with every request. Use an https:// address.", warning);
    }

    [Fact]
    public async Task A_plain_http_address_is_warned_about_even_when_Matomo_can_t_be_asked()
    {
        using var services = Services(new FakeHttpMessageHandler(new HttpResponseMessage(HttpStatusCode.BadGateway)),
            ("ContentIntelligence:Matomo:BaseUrl", "http://matomo.example.test"));

        var warning = Assert.Single(await services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSetupWarnings>().GetWarningsAsync());

        Assert.Equal("Matomo at matomo.example.test is reached over http://, so the API token is sent unencrypted with every request. Use an https:// address.", warning);
        Assert.DoesNotContain("secret-token", warning);
    }

    [Fact]
    public async Task When_Matomo_can_t_be_asked_there_is_no_warning()
    {
        using var services = Services(new FakeHttpMessageHandler(new HttpResponseMessage(HttpStatusCode.BadGateway)));

        Assert.Empty(await services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSetupWarnings>().GetWarningsAsync());
    }
}

/// <summary>GitHub issue #5 (US-1232): a site without a configured Name gets its name from Matomo.</summary>
public class MatomoSiteNameTests
{
    private static HttpResponseMessage Json(string json, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static ServiceProvider Services(FakeHttpMessageHandler handler, params (string Key, string Value)[] extra)
    {
        var settings = new Dictionary<string, string?>
        {
            ["ContentIntelligence:Matomo:BaseUrl"] = "https://matomo.example.test",
            ["ContentIntelligence:Matomo:SiteId"] = "5",
            ["ContentIntelligence:Matomo:ApiToken"] = "secret-token",
        };
        foreach (var (k, v) in extra) settings[k] = v;
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddMatomoAnalyticsProvider(new ConfigurationBuilder().AddInMemoryCollection(settings).Build());
        services.AddHttpClient(MatomoConnectionCheck.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => handler);
        return services.BuildServiceProvider();
    }

    private static FakeHttpMessageHandler Matomo() => new()
    {
        Respond = body => body!.Contains("idSite=5") ? Json("""{"idsite":"5","name":"Corporate site"}""")
            : body.Contains("idSite=7") ? Json("""{"idsite":"7","name":"Webshop"}""")
            : Json("""{"result":"error","message":"You can't access this resource as it requires 'view' access for the website id = 9."}""", HttpStatusCode.Unauthorized),
    };

    [Fact]
    public async Task A_single_site_is_named_after_its_Matomo_site_and_asked_once()
    {
        var handler = Matomo();
        using var services = Services(handler);
        var names = services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSiteNames>();

        Assert.Equal(new Dictionary<string, string> { ["5"] = "Corporate site" }, await names.GetNamesAsync());
        await names.GetNamesAsync();
        Assert.Single(handler.Requests);
    }

    [Fact]
    public async Task A_configured_name_wins_and_an_unreadable_site_keeps_its_id()
    {
        using var services = Services(Matomo(),
            ("ContentIntelligence:Matomo:Sites:0:SiteId", "5"), ("ContentIntelligence:Matomo:Sites:0:Name", "Our corporate site"),
            ("ContentIntelligence:Matomo:Sites:1:SiteId", "7"),
            ("ContentIntelligence:Matomo:Sites:2:SiteId", "9"));

        var names = await services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSiteNames>().GetNamesAsync();

        Assert.Equal(new Dictionary<string, string> { ["7"] = "Webshop" }, names);
    }

    [Fact]
    public async Task Site_urls_come_from_the_settings_else_from_Matomo()
    {
        // US-1371: the assistant tools name the site with its URL.
        var handler = new FakeHttpMessageHandler
        {
            Respond = body => body!.Contains("idSite=5") ? Json("""{"idsite":"5","name":"Corporate site","main_url":"https://www.example.com"}""")
                : Json("""{"idsite":"7","name":"Webshop","main_url":"https://shop.example.com"}"""),
        };
        using var services = Services(handler,
            ("ContentIntelligence:Matomo:Sites:0:SiteId", "5"),
            ("ContentIntelligence:Matomo:Sites:1:SiteId", "7"), ("ContentIntelligence:Matomo:Sites:1:SiteUrl", "https://webshop.example.com/"));

        var urls = await services.GetRequiredService<ContentIntelligence.Core.IAnalyticsSiteNames>().GetUrlsAsync();

        Assert.Equal(new Dictionary<string, string> { ["5"] = "https://www.example.com", ["7"] = "https://webshop.example.com/" }, urls);
    }
}
