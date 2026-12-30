using System.ComponentModel;
using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using ContentIntelligence.Assistant.Tests;
using ContentIntelligence.Core;
using EPiServer.Authorization;
using EPiServer.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Optimizely.Cms.Opal.Core;
using Optimizely.Opal.Tools;

namespace ContentIntelligence.Cms.Optimizely.Mark.Tests;

/// <summary>
/// US-1371, ADR-019: the tools over HTTP as Mark calls them, in a site that also has a CMS tool of Optimizely's
/// (stand-in) mapped with MapOpalTools("/opal/"). The Opti ID check is a stand-in for Optimizely's own.
/// </summary>
public class MarkHttpTests : IAsyncLifetime
{
    /// <summary>Stands in for one of Optimizely's CMS tools (AddCmsOpalTools), to check the shared discovery document.</summary>
    public sealed class StandInCmsTool
    {
        public sealed class Parameters
        {
            [Description("A content key.")]
            public string? ContentKey { get; set; }
        }

        [OpalTool(Name = "paas_cms_get_content_data")]
        [OpalAuthorization("OptiID", "default", true)]
        [Description("Stand-in for Optimizely's CMS tool.")]
        public Task<object> Run(Parameters p, OpalToolContext context) => Task.FromResult<object>(new { ok = true });
    }

    /// <summary>
    /// Optimizely's Opti ID check, as a stand-in that builds the principal the way OptiIdTokenHelper does
    /// (Optimizely.Cms.Opal.Core 13.4.1): the token's identity with the user's Opti ID instance roles added by name as
    /// role claims ("Content Editors", "Content Admins"), never the CMS role names. Valid tokens name the user's roles.
    /// </summary>
    internal sealed class StandInOptiId : IOptiIdTokenHelper
    {
        public static readonly Dictionary<string, string[]> Tokens = new()
        {
            ["editor"] = ["Content Editors"],
            ["admin"] = ["Content Admins"],
            ["reader"] = [],
            ["commerce"] = ["Commerce Admins"],
        };

        public Task<(ClaimsPrincipal? principal, string? error)> Authorize(OpalAuthorizationData? data)
        {
            if (data is null)
                return Task.FromResult<(ClaimsPrincipal?, string?)>((null, "Authorization data is missing"));
            var token = data.Credentials.GetValueOrDefault("access_token") ?? "";
            if (!Tokens.TryGetValue(token, out var roles))
                return Task.FromResult<(ClaimsPrincipal?, string?)>((null, "IDX10503: Signature validation failed."));
            return Task.FromResult<(ClaimsPrincipal?, string?)>((OptiIdPrincipal(token, roles), null));
        }

        public static ClaimsPrincipal OptiIdPrincipal(string user, params string[] roles)
        {
            var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, user)], "AuthenticationTypes.Federation",
                ClaimTypes.NameIdentifier, ClaimTypes.Role);
            foreach (var role in roles)
                identity.AddClaim(new Claim("http://schemas.microsoft.com/ws/2008/06/identity/claims/role", role));
            return new ClaimsPrincipal(identity);
        }
    }

    private sealed class Principals : IPrincipalAccessor
    {
        public System.Security.Principal.IPrincipal Principal { get; set; } = new ClaimsPrincipal();
    }

    private sealed class NoPages : IPageLookup
    {
        public FoundPage? Route(string url) => null;
        public FoundPage? ById(string contentId) => null;
    }

    private WebApplication app = null!;
    private HttpClient client = null!;
    private readonly Principals principals = new();
    private bool optiIdMissing;
    private const int CallsPerMinute = 4;

    public async Task InitializeAsync()
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = "Development" });
        builder.WebHost.UseTestServer();
        var services = builder.Services;
        services.AddRouting();
        // The CMS's edit policy as EPiServer.Shell defines it, with CmsPolicyOptions' default EditRoles, and the CMS's
        // virtual roles mapped as the CMS and EPiServer.OptimizelyIdentity map them (real MappedRole).
        services.AddAuthorization(o => o.AddPolicy(CmsPolicyNames.CmsEdit, p => p.RequireRole(CmsVirtualRoles.EditRoles)));
        services.AddSingleton<IVirtualRoleRepository>(CmsVirtualRoles.Repository());
        services.AddSingleton<IAnalyticsProvider>(new FakeAnalyticsProvider());
        // Transient, so a test can make it fail the way it does in a site without EPiServer.OptimizelyIdentity.
        services.AddTransient<IOptiIdTokenHelper>(_ => optiIdMissing
            ? throw new FileNotFoundException("Could not load file or assembly 'EPiServer.OptimizelyIdentity'.")
            : new StandInOptiId());
        services.AddSingleton<IPrincipalAccessor>(principals);
        services.AddSingleton<IPageLookup, NoPages>();
        // The site's own lines: Optimizely's CMS tools (stand-in) and ours, one MapOpalTools.
        services.AddOpalToolService().AddOpalTool<StandInCmsTool>();
        services.AddContentIntelligenceMarkTools();
        services.Configure<MarkToolOptions>(o => o.CallsPerMinute = CallsPerMinute);
        app = builder.Build();
        app.MapOpalTools("/opal/");
        await app.StartAsync();
        client = app.GetTestClient();
    }

    public async Task DisposeAsync() => await app.DisposeAsync();

    [Fact]
    public async Task One_discovery_document_lists_ours_next_to_the_cms_tools_and_each_requires_opti_id()
    {
        using var discovery = JsonDocument.Parse(await client.GetStringAsync("/opal/discovery"));
        var functions = discovery.RootElement.GetProperty("functions").EnumerateArray().ToList();
        var names = functions.Select(f => f.GetProperty("name").GetString()).ToList();

        Assert.Contains("paas_cms_get_content_data", names);
        string[] ours = ["ci_page_insights", "ci_site_overview", "ci_pages_needing_attention", "ci_top_pages", "ci_traffic_sources"];
        Assert.All(ours, id => Assert.Contains(id, names));
        foreach (var tool in functions.Where(f => ours.Contains(f.GetProperty("name").GetString())))
        {
            var auth = tool.GetProperty("auth_requirements").EnumerateArray().Single();
            Assert.Equal("OptiID", auth.GetProperty("provider").GetString());
            Assert.True(auth.GetProperty("required").GetBoolean());
        }
        var url = functions.Single(f => f.GetProperty("name").GetString() == "ci_page_insights").GetProperty("parameters")
            .EnumerateArray().Single(p => p.GetProperty("name").GetString() == "Url");
        Assert.True(url.GetProperty("required").GetBoolean());
    }

    /// <summary>
    /// Contract test (US-1374): our tools' discovery entries have the shape Optimizely's SDK gave in a real CMS 13.5 site
    /// (recorded in discovery-sample.json) and Mark accepted in the US-1370 test: the same fields, names, parameters,
    /// types, endpoints and Opti ID requirement. Descriptions are left out; their wording is tested elsewhere. If an SDK
    /// update changes the document, this fails, and the sample is recorded again after checking Mark still reads it.
    /// </summary>
    [Fact]
    public async Task Discovery_matches_the_document_recorded_from_a_real_cms_site_except_descriptions()
    {
        using var recorded = JsonDocument.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "discovery-sample.json")));
        using var live = JsonDocument.Parse(await client.GetStringAsync("/opal/discovery"));

        Assert.Equal(recorded.RootElement.GetProperty("document_keys").EnumerateArray().Select(k => k.GetString()),
            live.RootElement.EnumerateObject().Select(p => p.Name).Order());
        string Shape(IEnumerable<JsonElement> functions) => System.Text.Json.Nodes.JsonNode.Parse(
            JsonSerializer.Serialize(functions.OrderBy(f => f.GetProperty("name").GetString())))!.AsArray()
            .Select(f => { WithoutDescriptions(f!); return f!.ToJsonString(); }).Aggregate("", (a, b) => a + b + "\n");
        var ours = live.RootElement.GetProperty("functions").EnumerateArray().Where(f => f.GetProperty("name").GetString()!.StartsWith("ci_"));

        Assert.Equal(Shape(recorded.RootElement.GetProperty("functions").EnumerateArray()), Shape(ours));
    }

    private static void WithoutDescriptions(System.Text.Json.Nodes.JsonNode node)
    {
        if (node is System.Text.Json.Nodes.JsonObject o)
        {
            o.Remove("description");
            foreach (var (_, child) in o.ToList())
                if (child is not null) WithoutDescriptions(child);
        }
        else if (node is System.Text.Json.Nodes.JsonArray a)
            foreach (var child in a)
                if (child is not null) WithoutDescriptions(child);
    }

    private Task<HttpResponseMessage> Call(string tool, object parameters, string? token) =>
        client.PostAsJsonAsync($"/opal/tools/{tool}", new
        {
            parameters,
            auth = token is null ? null : new { provider = "OptiID", credentials = new Dictionary<string, string> { ["instance_id"] = "i", ["access_token"] = token } },
            environment = new { execution_mode = "interactive" },
        });

    [Theory]
    [InlineData(null, "Authorization data is missing")]
    [InlineData("forged", "Signature validation failed")]
    public async Task A_call_without_a_valid_opti_id_token_is_refused_with_no_figures(string? token, string reason)
    {
        var response = await Call("ci-site-overview", new { Period = "last month" }, token);
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Authorization failed", body);
        Assert.Contains(reason, body);
        Assert.DoesNotContain("Visits", body);
    }

    [Fact]
    public async Task In_a_site_without_opti_id_a_call_is_refused_saying_so_not_with_a_server_error()
    {
        optiIdMissing = true;
        var response = await Call("ci-site-overview", new { Period = "last month" }, "editor");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Authorization failed", body);
        Assert.Contains("doesn't sign editors in with Opti ID", body);
        Assert.DoesNotContain("Visits", body);
    }

    [Theory]
    [InlineData("editor", "ci-site-overview")]
    [InlineData("admin", "ci-site-overview")]
    [InlineData("editor", "ci-page-insights")]
    [InlineData("admin", "ci-page-insights")]
    public async Task Opti_id_content_editors_and_admins_get_figures(string token, string tool)
    {
        var response = await Call(tool, new { Url = "/home", Period = "last month" }, token);
        var answer = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement.GetProperty("answer").GetString();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("Page views:", answer);
        Assert.DoesNotContain("No access", answer);
        Assert.True(principals.Principal.IsInRole(token == "admin" ? "CmsAdmins" : "CmsEditors"), "the call runs with the CMS edit role");
    }

    [Theory]
    [InlineData("reader", "ci-site-overview")]
    [InlineData("commerce", "ci-site-overview")]
    [InlineData("reader", "ci-page-insights")]
    [InlineData("commerce", "ci-page-insights")]
    public async Task Users_without_a_content_role_get_no_figures(string token, string tool)
    {
        var answer = await (await Call(tool, new { Url = "/home", Period = "last month" }, token)).Content.ReadAsStringAsync();

        Assert.Contains("No access: Content Intelligence's figures are for CMS editors.", answer);
        Assert.DoesNotContain("Page views", answer);
        Assert.DoesNotContain("Visits", answer);
    }

    [Fact]
    public async Task A_user_who_isnt_a_cms_editor_gets_no_figures()
    {
        var body = await (await Call("ci-site-overview", new { Period = "last month" }, "reader")).Content.ReadAsStringAsync();

        Assert.Contains("No access: Content Intelligence's figures are for CMS editors.", body);
        Assert.DoesNotContain("Visits", body);
    }

    [Fact]
    public async Task An_editor_gets_the_figures_and_the_call_runs_as_them()
    {
        var response = await Call("ci-site-overview", new { Period = "last month" }, "editor");
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var answer = json.RootElement.GetProperty("answer").GetString();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("period last month", answer);
        Assert.Contains("Visits: 1,234", answer);
        Assert.Equal("editor", ((ClaimsPrincipal)principals.Principal).FindFirstValue(ClaimTypes.NameIdentifier));
    }

    [Fact]
    public async Task Over_the_calls_per_minute_an_editor_is_told_to_wait_and_matomo_isnt_asked()
    {
        for (var i = 0; i < CallsPerMinute; i++)
            Assert.Contains("Visits", await (await Call("ci-site-overview", new { Period = "last month" }, "editor")).Content.ReadAsStringAsync());

        var response = await Call("ci-site-overview", new { Period = "last month" }, "editor");
        var answer = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement.GetProperty("answer").GetString();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.StartsWith("Too many questions in a short time", answer);
        Assert.DoesNotContain("Visits", answer);
    }

    [Theory]
    [InlineData("ci-page-insights", "{\"Url\":\"/about/\"}")]
    [InlineData("ci-site-overview", "{}")]
    [InlineData("ci-pages-needing-attention", "{}")]
    [InlineData("ci-top-pages", "{}")]
    [InlineData("ci-traffic-sources", "{}")]
    public async Task Every_tool_returns_only_its_answer_text(string tool, string parameters)
    {
        var response = await Call(tool, JsonDocument.Parse(parameters).RootElement, "editor");
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(["answer"], json.RootElement.EnumerateObject().Select(p => p.Name));
        Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("answer").GetString()));
    }

    [Fact]
    public async Task Parameter_names_are_read_in_any_case_as_mark_capitalises_them()
    {
        var lower = await (await Call("ci-top-pages", new { count = 1, period = "last 30 days" }, "editor")).Content.ReadAsStringAsync();
        var upper = await (await Call("ci-top-pages", new { Count = 1, Period = "last 30 days" }, "editor")).Content.ReadAsStringAsync();

        Assert.Equal(lower, upper);
        Assert.Contains("Top 1 pages", lower);
    }
}
