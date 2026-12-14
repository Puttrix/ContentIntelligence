using System.Net;
using System.Text;
using System.Text.Json;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ContentIntelligence.Providers.Matomo.Tests;

/// <summary>
/// Matomo's report sections (ADR-017, US-1312): the catalogue from report metadata recorded on a
/// Matomo 6.0 ecommerce site, and reports from recorded processed reports.
/// </summary>
public class MatomoReportsTests
{
    private static string Fixture(string path) =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "fixtures", "matomo", path));

    private static ReportCatalog Catalog()
    {
        using var document = JsonDocument.Parse(Fixture("API.getReportMetadata/matomo-6-ecommerce-site.json"));
        return MatomoReports.ReadCatalog(document.RootElement);
    }

    [Fact]
    public void Catalog_lists_the_sections_in_Matomos_menu_order()
    {
        Assert.Equal(["visitors", "behaviour", "acquisition", "goals", "ecommerce", "ai-assistants"], Catalog().Sections.Select(s => s.Id));
    }

    [Fact]
    public void Catalog_never_lists_reports_on_individual_visitors_or_other_sites()
    {
        var ids = Catalog().Sections.SelectMany(s => s.Reports).Select(r => r.Id).ToList();

        Assert.DoesNotContain(ids, id => id.StartsWith("UserId.", StringComparison.Ordinal));
        Assert.DoesNotContain(ids, id => id.StartsWith("Live.", StringComparison.Ordinal));
        Assert.DoesNotContain(ids, id => id.StartsWith("MultiSites.", StringComparison.Ordinal));
        Assert.DoesNotContain(ids, id => id.StartsWith("API.", StringComparison.Ordinal));
    }

    [Fact]
    public void Catalog_words_reports_for_editors_and_keeps_Matomos_name()
    {
        var country = Catalog().Find("UserCountry.getCountry")!;

        Assert.Equal("Countries", country.Name);
        Assert.Equal("Country", country.OriginalName);
        Assert.Equal("Locations", country.Group);
        Assert.Equal("Which countries visitors came from.", country.Description);
        Assert.False(country.Single);
        Assert.Equal("nb_visits", country.Metrics[0].Id);
    }

    [Fact]
    public void Technical_and_summarised_reports_start_hidden()
    {
        var catalog = Catalog();

        Assert.Equal("technical", catalog.Find("Resolution.getResolution")!.HiddenReason);
        Assert.True(catalog.Find("DevicesDetection.getModel")!.HiddenByDefault);
        Assert.Equal("summarised", catalog.Find("Referrers.getReferrerType")!.HiddenReason);
        Assert.False(catalog.Find("UserCountry.getCity")!.HiddenByDefault);
    }

    [Fact]
    public void Reports_with_parameters_get_their_own_ids_and_are_grouped_by_item()
    {
        var ecommerce = Catalog().Sections.Single(s => s.Id == "ecommerce");
        var orders = ecommerce.Reports.Single(r => r.Id == "Goals.get?idGoal=ecommerceOrder");

        Assert.Equal(("Ecommerce Orders", "At a glance"), (orders.Group, orders.Name));
        Assert.Equal("Ecommerce Orders", orders.OriginalName);
        var days = ecommerce.Reports.Single(r => r.Id == "Goals.getDaysToConversion?idGoal=ecommerceOrder");
        Assert.Equal(("Ecommerce Orders", "Days before converting"), (days.Group, days.Name));
        Assert.True(orders.Single);
        Assert.Contains(orders.Metrics, m => m.Id == "revenue" && m.Kind == MetricKind.Money);
        Assert.Contains(ecommerce.Reports, r => r.Id == "Goals.get?idGoal=ecommerceAbandonedCart");
    }

    [Theory]
    [InlineData("Form \"contact-form\" - Forms Overview", "Form \"contact-form\"", "At a glance")]
    [InlineData("Form \"contact-form\" - Page URLs", "Form \"contact-form\"", "Pages with this form")]
    [InlineData("Goal Newsletter", "Newsletter", "At a glance")]
    [InlineData("Newsletter - Visits to Conversion", "Newsletter", "Visits before converting")]
    public void Per_item_reports_are_named_after_their_item(string original, string group, string name) =>
        Assert.Equal((group, name), MatomoReportGuide.ItemGroupAndName(original));

    [Fact]
    public void Sub_headings_are_in_plain_words()
    {
        Assert.Equal("Landing pages", Catalog().Find("Actions.getEntryPageUrls")!.Group);
        Assert.Equal("Pages", Catalog().Find("Actions.getPageTitles")!.Group);
        Assert.Equal("Locations", Catalog().Find("UserCountry.getCountry")!.Group);

        // Each heading once: "Page titles" joins "Pages", next to Matomo's page URLs.
        var groups = Catalog().Sections.Single(s => s.Id == "behaviour").Reports.Select(r => r.Group).ToList();
        var runs = groups.Where((g, i) => i == 0 || g != groups[i - 1]).ToList();
        Assert.Equal(runs.Distinct().Count(), runs.Count);
    }

    [Fact]
    public void Page_reports_link_to_pages()
    {
        Assert.True(Catalog().Find("Actions.getEntryPageUrls")!.LinksToPages);
        Assert.False(Catalog().Find("UserCountry.getCountry")!.LinksToPages);
    }

    [Fact]
    public void Single_row_reports_have_totals_and_no_rows()
    {
        var info = Catalog().Find("VisitsSummary.get")!;
        using var document = JsonDocument.Parse(Fixture("API.getProcessedReport/VisitsSummary.get.json"));

        var data = MatomoReports.ReadData(document.RootElement, info, 10);

        Assert.Empty(data.Rows);
        Assert.True(data.Totals["nb_visits"] > 0);
        Assert.Equal(MetricKind.Duration, info.Metrics.Single(m => m.Id == "avg_time_on_site").Kind);
        Assert.Equal(MetricKind.Percent, info.Metrics.Single(m => m.Id == "bounce_rate").Kind);
    }

    [Fact]
    public void Table_reports_keep_the_top_rows_with_their_share_and_say_when_there_are_more()
    {
        var info = Catalog().Find("UserCountry.getCountry")!;
        using var document = JsonDocument.Parse(Fixture("API.getProcessedReport/UserCountry.getCountry.json"));

        var data = MatomoReports.ReadData(document.RootElement, info, 3);

        Assert.Equal(3, data.Rows.Count);
        Assert.True(data.HasMore);
        Assert.Equal("United States", data.Rows[0].Label);
        var expected = data.Rows[0].Values["nb_visits"]!.Value / data.Totals["nb_visits"]!.Value;
        Assert.Equal(expected, data.Rows[0].Share!.Value, 3);
    }

    [Theory]
    [InlineData("45%", 0.45)]
    [InlineData("0.24", 0.24)]
    [InlineData("12", 12)]
    public void Numbers_are_read_from_text_and_percentages(string text, double expected)
    {
        using var document = JsonDocument.Parse(JsonSerializer.Serialize(text));
        Assert.Equal(expected, MatomoReports.Number(document.RootElement)!.Value, 5);
    }

    [Fact]
    public void Empty_rows_of_a_distribution_are_left_out()
    {
        var info = Catalog().Find("Goals.getItemsName")!;
        var metric = info.Metrics[0].Id;
        using var document = JsonDocument.Parse($$"""
            { "reportData": [ { "label": "A", "{{metric}}": 5 }, { "label": "B", "{{metric}}": 0 }, { "label": "C", "{{metric}}": 3 } ],
              "reportTotal": { "{{metric}}": 8 } }
            """);
        var data = MatomoReports.ReadData(document.RootElement, info, 10);
        Assert.Equal(["A", "C"], data.Rows.Select(r => r.Label));
        Assert.False(data.HasMore);
    }

    [Theory]
    [InlineData("Avg. Visit Duration (in seconds)", "Avg. Visit Duration")]
    [InlineData("Avg. Duration of a New Visit (in sec)", "Avg. Duration of a New Visit")]
    [InlineData("Avg. time on page", "Avg. time on page")]
    public void Duration_names_lose_their_unit(string name, string expected) =>
        Assert.Equal(expected, MatomoReports.WithoutUnit(name));

    [Theory]
    [InlineData("UserCountry.getCountry")]
    [InlineData("Goals.get?idGoal=ecommerceOrder")]
    [InlineData("Funnels.getFunnelFlow?idFunnel=3")]
    public void Valid_report_ids_parse(string id)
    {
        var (module, action, parameters) = MatomoReports.ParseId(id);
        Assert.Equal(id, MatomoReports.ReportId(module, action, parameters));
    }

    [Theory]
    [InlineData("")]
    [InlineData("UsersManager")]
    [InlineData("UsersManager.deleteUser&userLogin=x")]
    [InlineData("Goals.get?token_auth=abc")]
    [InlineData("Goals.get?idSite=1")]
    [InlineData("Goals.get?segment=x")]
    [InlineData("Goals.get?idGoal=a b")]
    [InlineData("Goals.get?idGoal=1&idGoal=2")]
    [InlineData("../Goals.get")]
    public void Ids_that_could_change_the_Matomo_call_are_refused(string id)
    {
        Assert.Throws<ArgumentException>(() => MatomoReports.ParseId(id));
    }

    [Fact]
    public async Task A_report_is_fetched_flat_with_one_extra_row_and_the_token_in_the_body()
    {
        var handler = new FakeHttpMessageHandler { Respond = _ => Json(Fixture("API.getProcessedReport/UserCountry.getCountry.json")) };
        var reports = Reports(handler);

        var data = await reports.GetReportAsync("UserCountry.getCountry", AnalyticsPeriod.Last30Days, limit: 3);

        Assert.Equal("Countries", data.Report.Name);
        var request = Assert.Single(handler.Requests);
        Assert.DoesNotContain("token_auth", request.RequestUri.ToString());
        var body = WebUtility.UrlDecode(request.Body!);
        Assert.Contains("method=API.getProcessedReport", body);
        Assert.Contains("apiModule=UserCountry", body);
        Assert.Contains("apiAction=getCountry", body);
        Assert.Contains("flat=1", body);
        Assert.Contains("filter_limit=4", body);
        Assert.Contains("period=range", body);
        Assert.Contains("date=previous30", body);
        Assert.Contains("token_auth=test-token", body);
    }

    [Fact]
    public async Task Report_parameters_are_passed_on()
    {
        var handler = new FakeHttpMessageHandler { Respond = _ => Json(Fixture("API.getProcessedReport/Goals.getItemsName.json")) };

        await Reports(handler).GetReportAsync("Goals.getItemsName?idGoal=ecommerceOrder", AnalyticsPeriod.Last30Days);

        var body = WebUtility.UrlDecode(handler.Requests[0].Body!);
        Assert.Contains("idGoal=ecommerceOrder", body);
        Assert.Contains("apiParameters[idGoal]=ecommerceOrder", body);
    }

    [Fact]
    public async Task Money_reports_carry_the_sites_currency()
    {
        var handler = new FakeHttpMessageHandler
        {
            Respond = body => body!.Contains("SitesManager.getSiteFromId")
                ? Json("""{"idsite":"3","currency":"EUR","timezone":"UTC"}""")
                : Json(Fixture("API.getProcessedReport/Goals.getItemsName.json")),
        };

        var data = await Reports(handler).GetReportAsync("Goals.getItemsName", AnalyticsPeriod.Last30Days);

        Assert.Equal("EUR", data.Currency);
        Assert.Equal("revenue", data.Report.Metrics[0].Id);
    }

    [Fact]
    public async Task Excluded_reports_are_refused_without_calling_Matomo()
    {
        var handler = new FakeHttpMessageHandler { Respond = _ => Json("{}") };

        await Assert.ThrowsAsync<ArgumentException>(() => Reports(handler).GetReportAsync("Live.getLastVisitsDetails", AnalyticsPeriod.Today));
        await Assert.ThrowsAsync<ArgumentException>(() => Reports(handler).GetReportAsync("UserId.getUsers", AnalyticsPeriod.Today));
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task The_catalogue_is_read_in_English()
    {
        var handler = new FakeHttpMessageHandler { Respond = _ => Json(Fixture("API.getReportMetadata/matomo-6-ecommerce-site.json")) };

        var catalog = await Reports(handler).GetCatalogAsync();

        Assert.NotEmpty(catalog.Sections);
        var body = WebUtility.UrlDecode(handler.Requests[0].Body!);
        Assert.Contains("method=API.getReportMetadata", body);
        Assert.Contains("language=en", body);
    }

    [Fact]
    public void The_site_factory_hands_out_cached_reports_per_site_and_none_while_not_configured()
    {
        var configured = Services(new FakeHttpMessageHandler(), ("ContentIntelligence:Matomo:BaseUrl", "https://matomo.example.test"),
            ("ContentIntelligence:Matomo:SiteId", "3"), ("ContentIntelligence:Matomo:ApiToken", "t"))
            .GetRequiredService<IAnalyticsProviderFactory>();
        Assert.IsType<ContentIntelligence.Infrastructure.Caching.CachingAnalyticsReports>(configured.ReportsFor(configured.Sites[0]));

        var missing = Services(new FakeHttpMessageHandler()).GetRequiredService<IAnalyticsProviderFactory>();
        Assert.Null(missing.ReportsFor(missing.Sites[0]));
    }

    private static MatomoReports Reports(FakeHttpMessageHandler handler)
    {
        var factory = Services(handler, ("ContentIntelligence:Matomo:BaseUrl", "https://matomo.example.test"),
            ("ContentIntelligence:Matomo:SiteId", "3"), ("ContentIntelligence:Matomo:ApiToken", "test-token"))
            .GetRequiredService<MatomoAnalyticsProviderFactory>();
        return new MatomoReports(factory.CreateUncached(factory.Sites[0]));
    }

    private static IServiceProvider Services(FakeHttpMessageHandler handler, params (string Key, string Value)[] settings)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings.ToDictionary(s => s.Key, s => (string?)s.Value)).Build();
        var services = new ServiceCollection();
        services.AddMatomoAnalyticsProvider(configuration);
        services.AddHttpClient(MatomoAnalyticsProviderFactory.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => handler);
        return services.BuildServiceProvider();
    }

    private static HttpResponseMessage Json(string json) => new(HttpStatusCode.OK)
    {
        Content = new StringContent(json, Encoding.UTF8, "application/json"),
    };
}
