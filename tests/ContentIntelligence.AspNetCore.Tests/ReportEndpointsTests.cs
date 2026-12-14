using System.Text.Json;
using ContentIntelligence.Application.Reports;
using ContentIntelligence.AspNetCore.Controllers;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.AspNetCore.Tests;

/// <summary>
/// The report sections API (ADR-017, US-1312/US-1313/US-1314): only visible reports of the site's
/// catalogue are listed and fetched, page rows link to the CMS, and only administrators change settings.
/// </summary>
public class ReportEndpointsTests
{
    [Route("test/api/content-intelligence")]
    private sealed class TestController(IAnalyticsProviderFactory sites, IContentEditLinks? links = null, bool admin = false)
        : ContentIntelligenceApiControllerBase(null!, editLinks: links, sites: sites)
    {
        protected override bool CanEditReportSettings => admin;
    }

    private sealed class Links : IContentEditLinks
    {
        public string? EditUrlFor(string path) => "/edit" + path;
    }

    private sealed class FakeReports : IAnalyticsReports
    {
        public List<(string Id, PeriodWindow Window, int Limit)> Fetched { get; } = [];

        public static readonly ReportCatalog Catalog = new(
        [
            new ReportSection("visitors", "Visitors",
            [
                Info("UserCountry.getCity", "visitors"),
                Info("Resolution.getResolution", "visitors", hidden: true),
            ]),
            new ReportSection("behaviour", "Behaviour", [Info("Actions.getEntryPageUrls", "behaviour", pages: true)]),
        ]);

        private static ReportInfo Info(string id, string section, bool hidden = false, bool pages = false) =>
            new(id, section, "Group", id + " name", id, "What it tells you.", false, "Thing",
                [new ReportMetric("nb_visits", "Visits", MetricKind.Number), new ReportMetric("bounce_rate", "Bounce rate", MetricKind.Percent)],
                HiddenByDefault: hidden, HiddenReason: hidden ? "technical" : null, LinksToPages: pages);

        public Task<ReportCatalog> GetCatalogAsync(CancellationToken cancellationToken = default) => Task.FromResult(Catalog);

        public Task<ReportData> GetReportAsync(string reportId, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int limit = 10,
            CancellationToken cancellationToken = default)
        {
            Fetched.Add((reportId, window, limit));
            var info = Catalog.Find(reportId)!;
            var visits = window == PeriodWindow.Current ? 120.0 : 100.0;
            return Task.FromResult(new ReportData(info,
                [new ReportRow("/about/", new Dictionary<string, double?> { ["nb_visits"] = 90, ["bounce_rate"] = 0.4 }, 0.75)],
                new Dictionary<string, double?> { ["nb_visits"] = visits, ["bounce_rate"] = 0.4 },
                HasMore: true));
        }
    }

    private sealed class TwoSites : IAnalyticsProviderFactory
    {
        public FakeReports Main { get; } = new();
        public FakeReports Shop { get; } = new();
        public IReadOnlyList<AnalyticsSite> Sites { get; } = [new("main", "Main"), new("shop", "Shop")];
        public IAnalyticsProvider For(AnalyticsSite site) => throw new NotSupportedException();
        public IAnalyticsReports? ReportsFor(AnalyticsSite site) => site.Key == "main" ? Main : Shop;
    }

    private static TestController Controller(IAnalyticsProviderFactory sites, bool admin = false, IReportSettingsStore? store = null,
        ReportVisibilityOptions? options = null, IContentEditLinks? links = null)
    {
        var services = new ServiceCollection();
        services.AddSingleton(store ?? new InMemoryReportSettingsStore());
        services.AddSingleton(Options.Create(options ?? new ReportVisibilityOptions()));
        return new TestController(sites, links, admin)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { RequestServices = services.BuildServiceProvider() } },
        };
    }

    private static JsonElement Json(IActionResult result)
    {
        var ok = Assert.IsType<OkObjectResult>(result);
        return JsonSerializer.SerializeToElement(ok.Value);
    }

    [Fact]
    public async Task The_catalogue_lists_visible_sections_and_reports_only()
    {
        var json = Json(await Controller(new TwoSites()).GetReportCatalog());

        Assert.Equal("main", json.GetProperty("site").GetString());
        var visitors = json.GetProperty("sections")[0];
        Assert.Equal("visitors", visitors.GetProperty("id").GetString());
        var ids = visitors.GetProperty("reports").EnumerateArray().Select(r => r.GetProperty("id").GetString()).ToList();
        Assert.Equal(["UserCountry.getCity"], ids);
        Assert.False(json.GetProperty("canEditSettings").GetBoolean());
    }

    [Fact]
    public async Task Config_and_settings_change_the_catalogue()
    {
        var store = new InMemoryReportSettingsStore();
        await store.SaveAsync("main", new Dictionary<string, bool> { ["behaviour"] = false });
        var options = new ReportVisibilityOptions { Show = ["Resolution.getResolution"] };

        var json = Json(await Controller(new TwoSites(), store: store, options: options).GetReportCatalog());

        var sections = json.GetProperty("sections").EnumerateArray().ToList();
        Assert.Single(sections);
        Assert.Equal(2, sections[0].GetProperty("reports").GetArrayLength());
    }

    [Fact]
    public async Task A_report_returns_rows_with_share_and_links_and_the_earlier_totals()
    {
        var sites = new TwoSites();

        var json = Json(await Controller(sites, links: new Links()).GetReport("Actions.getEntryPageUrls", AnalyticsPeriod.Last7Days, compare: true));

        var row = json.GetProperty("rows")[0];
        Assert.Equal("/about/", row.GetProperty("label").GetString());
        Assert.Equal(0.75, row.GetProperty("share").GetDouble());
        Assert.Equal("/edit/about/", row.GetProperty("editUrl").GetString());
        Assert.Equal(120, json.GetProperty("totals").GetProperty("nb_visits").GetDouble());
        Assert.Equal(100, json.GetProperty("previousTotals").GetProperty("nb_visits").GetDouble());
        Assert.True(json.GetProperty("hasMore").GetBoolean());
        Assert.Contains(sites.Main.Fetched, f => f.Window == PeriodWindow.Previous);
    }

    [Fact]
    public async Task Rows_of_reports_that_arent_about_pages_get_no_links()
    {
        var json = Json(await Controller(new TwoSites(), links: new Links()).GetReport("UserCountry.getCity", AnalyticsPeriod.Today));

        Assert.Equal(JsonValueKind.Null, json.GetProperty("rows")[0].GetProperty("editUrl").ValueKind);
        Assert.Equal(JsonValueKind.Null, json.GetProperty("previousTotals").ValueKind);
    }

    [Theory]
    [InlineData("Resolution.getResolution")] // hidden by default
    [InlineData("UsersManager.getUsers")] // not in the catalogue
    public async Task Hidden_or_unknown_reports_are_404_and_never_fetched(string id)
    {
        var sites = new TwoSites();

        var result = await Controller(sites).GetReport(id, AnalyticsPeriod.Today);

        Assert.IsType<NotFoundObjectResult>(result);
        Assert.Empty(sites.Main.Fetched);
    }

    [Fact]
    public async Task The_limit_is_capped()
    {
        var sites = new TwoSites();

        await Controller(sites).GetReport("UserCountry.getCity", AnalyticsPeriod.Today, limit: 5000);

        Assert.Equal(ContentIntelligenceApiControllerBase.MaxReportRows, sites.Main.Fetched.Single().Limit);
    }

    [Fact]
    public async Task Each_site_has_its_own_reports()
    {
        var sites = new TwoSites();

        await Controller(sites).GetReport("UserCountry.getCity", AnalyticsPeriod.Today, site: "shop");

        Assert.Empty(sites.Main.Fetched);
        Assert.Single(sites.Shop.Fetched);
        Assert.IsType<BadRequestObjectResult>(await Controller(sites).GetReportCatalog("nope"));
    }

    [Fact]
    public async Task Settings_list_every_report_with_where_its_state_comes_from()
    {
        var json = Json(await Controller(new TwoSites(), admin: true).GetReportSettings());

        Assert.True(json.GetProperty("canEdit").GetBoolean());
        var resolution = json.GetProperty("sections")[0].GetProperty("reports")[1];
        Assert.Equal("Resolution.getResolution", resolution.GetProperty("id").GetString());
        Assert.False(resolution.GetProperty("visible").GetBoolean());
        Assert.Equal("default", resolution.GetProperty("source").GetString());
        Assert.Equal("technical", resolution.GetProperty("hiddenReason").GetString());
    }

    [Fact]
    public async Task Only_administrators_can_change_settings()
    {
        var store = new InMemoryReportSettingsStore();
        var body = new ContentIntelligenceApiControllerBase.ReportSettingsRequest(new() { ["visitors"] = false });

        var result = await Controller(new TwoSites(), admin: false, store: store).PutReportSettings(body);

        Assert.Equal(403, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.Equal(403, Assert.IsType<ObjectResult>(await Controller(new TwoSites(), store: store).DeleteReportSettings()).StatusCode);
        Assert.Empty(await store.GetAsync("main"));
    }

    [Fact]
    public async Task Saving_keeps_known_ids_only_and_reset_removes_them()
    {
        var store = new InMemoryReportSettingsStore();
        var controller = Controller(new TwoSites(), admin: true, store: store);
        var body = new ContentIntelligenceApiControllerBase.ReportSettingsRequest(new()
        {
            ["visitors"] = true,
            ["Resolution.getResolution"] = true,
            ["SomethingElse.get"] = false,
        });

        var json = Json(await controller.PutReportSettings(body));

        var saved = await store.GetAsync("main");
        Assert.Equal(2, saved.Count);
        Assert.False(saved.ContainsKey("SomethingElse.get"));
        Assert.Equal("settings", json.GetProperty("sections")[0].GetProperty("reports")[1].GetProperty("source").GetString());

        await controller.DeleteReportSettings();
        Assert.Empty(await store.GetAsync("main"));
    }

    [Fact]
    public async Task Ids_that_differ_only_in_case_are_one_setting_the_last_wins()
    {
        // US-1347 (review C6): this threw ("same key has already been added") and answered 503.
        var store = new InMemoryReportSettingsStore();
        var body = new ContentIntelligenceApiControllerBase.ReportSettingsRequest(new()
        {
            ["Resolution.getResolution"] = false,
            ["resolution.GETRESOLUTION"] = true,
        });

        var result = await Controller(new TwoSites(), admin: true, store: store).PutReportSettings(body);

        Assert.IsType<OkObjectResult>(result);
        Assert.True(Assert.Single(await store.GetAsync("main")).Value);
    }

    [Fact]
    public async Task Too_many_settings_are_a_bad_request_not_unavailable()
    {
        var store = new InMemoryReportSettingsStore();
        var overrides = Enumerable.Range(0, CachedReportSettingsStore.MaxOverrides + 1).ToDictionary(i => $"Report{i}.get", _ => true);

        var result = await Controller(new TwoSites(), admin: true, store: store)
            .PutReportSettings(new ContentIntelligenceApiControllerBase.ReportSettingsRequest(overrides));

        var bad = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Contains("At most 500", JsonSerializer.Serialize(bad.Value));
        Assert.Empty(await store.GetAsync("main"));
    }

    [Fact]
    public async Task Without_report_sections_the_catalogue_is_empty()
    {
        var json = Json(await Controller(new NoReports()).GetReportCatalog());

        Assert.Equal(0, json.GetProperty("sections").GetArrayLength());
    }

    /// <summary>A provider without report sections: the interface's default.</summary>
    private sealed class NoReports : IAnalyticsProviderFactory
    {
        public IReadOnlyList<AnalyticsSite> Sites { get; } = [new("main", "Main")];
        public IAnalyticsProvider For(AnalyticsSite site) => throw new NotSupportedException();
    }
}
