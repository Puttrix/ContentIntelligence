using System.Net;
using System.Text;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using ContentIntelligence.Infrastructure.Caching;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ContentIntelligence.Providers.Matomo.Tests;

public class MatomoAnalyticsProviderTests
{
    private static IServiceProvider BuildServices(FakeHttpMessageHandler handler, TimeProvider? time = null)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Matomo:BaseUrl"] = "https://matomo.example.test",
                ["Matomo:SiteId"] = "1",
                ["Matomo:ApiToken"] = "test-token",
                // These tests queue responses in request order, so they use the one-form-at-a-time
                // lookup; merging URL forms (US-1233, the default) is tested in MatomoUrlFormTests.
                ["Matomo:MergeUrlForms"] = "false",
            })
            .Build();

        return BuildServices(configuration, handler, time);
    }

    /// <summary>
    /// The production wiring, with <paramref name="handler"/> as the Matomo client's primary handler
    /// (HttpClientFactory composes AddHttpClient calls for the same name additively, so the retry
    /// policy stays). IAnalyticsProvider is re-registered as the default site's provider without the
    /// response cache (US-672, tested in Infrastructure.Tests), so every call reaches the handler.
    /// </summary>
    private static IServiceProvider BuildServices(IConfiguration configuration, FakeHttpMessageHandler handler, TimeProvider? time = null)
    {
        var services = new ServiceCollection();
        services.AddMatomoAnalyticsProvider(configuration);
        services.AddHttpClient(MatomoAnalyticsProviderFactory.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => handler);
        services.AddTransient<IAnalyticsProvider>(sp =>
        {
            var factory = sp.GetRequiredService<MatomoAnalyticsProviderFactory>();
            return factory.CreateUncached(factory.Sites[0]);
        });
        if (time is not null)
            services.AddSingleton(time);

        return services.BuildServiceProvider();
    }

    private static HttpResponseMessage JsonResponse(HttpStatusCode statusCode, string json) => new(statusCode)
    {
        Content = new StringContent(json, Encoding.UTF8, "application/json"),
    };

    /// <summary>
    /// A Matomo response from <c>tests/fixtures/matomo</c> (US-1182), shared with the Node provider's
    /// tests (ADR-011) so both are checked against the same responses.
    /// </summary>
    private static string Fixture(string path) =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "fixtures", "matomo", path));

    private static IConfiguration Config(params (string Key, string Value)[] settings) =>
        new ConfigurationBuilder().AddInMemoryCollection(settings.ToDictionary(s => s.Key, s => (string?)s.Value)).Build();

    private static readonly IConfiguration TwoSites = Config(
        ("ContentIntelligence:Matomo:BaseUrl", "https://matomo.example.test"),
        ("ContentIntelligence:Matomo:ApiToken", "shared-token"),
        ("ContentIntelligence:Matomo:SiteId", "7"),
        ("ContentIntelligence:Matomo:Sites:0:Key", "corporate"),
        ("ContentIntelligence:Matomo:Sites:0:Name", "Corporate"),
        ("ContentIntelligence:Matomo:Sites:0:SiteId", "7"),
        ("ContentIntelligence:Matomo:Sites:1:Key", "shop"),
        ("ContentIntelligence:Matomo:Sites:1:SiteId", "3"),
        ("ContentIntelligence:Matomo:Sites:1:BaseUrl", "https://shop-brand.matomo.cloud/"),
        ("ContentIntelligence:Matomo:Sites:1:ApiToken", "shop-token"),
        ("ContentIntelligence:Matomo:Sites:2:SiteId", "8"));

    [Fact]
    public void Sites_come_from_ContentIntelligence_Matomo_with_the_default_first_and_keys_defaulting_to_the_site_id()
    {
        var factory = BuildServices(TwoSites, new FakeHttpMessageHandler()).GetRequiredService<IAnalyticsProviderFactory>();

        Assert.Equal([new AnalyticsSite("corporate", "Corporate"), new AnalyticsSite("shop", "shop"), new AnalyticsSite("8", "8")], factory.Sites);
    }

    [Fact]
    public async Task Each_site_asks_its_own_Matomo_with_its_own_idSite_and_token()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, SummaryRow), JsonResponse(HttpStatusCode.OK, SummaryRow),
            JsonResponse(HttpStatusCode.OK, SummaryRow));
        var factory = BuildServices(TwoSites, handler).GetRequiredService<MatomoAnalyticsProviderFactory>();

        foreach (var site in factory.Sites)
            await factory.CreateUncached(site).GetSiteSummary(AnalyticsPeriod.Today);

        Assert.Equal("https://matomo.example.test/index.php", handler.Requests[0].RequestUri.ToString());
        Assert.Contains("idSite=7&", handler.Requests[0].Body);
        Assert.Contains("token_auth=shared-token", handler.Requests[0].Body);
        // The shop site has its own Matomo Cloud instance and token.
        Assert.Equal("https://shop-brand.matomo.cloud/index.php", handler.Requests[1].RequestUri.ToString());
        Assert.Contains("idSite=3&", handler.Requests[1].Body);
        Assert.Contains("token_auth=shop-token", handler.Requests[1].Body);
        Assert.DoesNotContain("shared-token", handler.Requests[1].Body);
        // Site 8 inherits the shared Matomo and token.
        Assert.Contains("idSite=8&", handler.Requests[2].Body);
        Assert.Contains("token_auth=shared-token", handler.Requests[2].Body);
    }

    [Fact]
    public async Task A_page_in_one_site_never_reads_another_sites_cached_figures()
    {
        // Answers by idSite: site 7's /about has 120 page views, site 3's has 5.
        var handler = new FakeHttpMessageHandler
        {
            Respond = body => JsonResponse(HttpStatusCode.OK, body!.Contains("idSite=3&")
                ? """[{"label":"/about","url":"https://shop.example.test/about","nb_hits":5,"nb_visits":4}]"""
                : Fixture("Actions.getPageUrl/about.json")),
        };
        var factory = BuildServices(TwoSites, handler).GetRequiredService<IAnalyticsProviderFactory>();
        var (corporate, shop) = (factory.For(factory.Sites[0]), factory.For(factory.Sites[1]));

        Assert.Equal(120, (await corporate.GetPageAnalytics("/about", AnalyticsPeriod.Last7Days))!.PageViews);
        Assert.Equal(5, (await shop.GetPageAnalytics("/about", AnalyticsPeriod.Last7Days))!.PageViews);
        Assert.Equal(120, (await corporate.GetPageAnalytics("/about", AnalyticsPeriod.Last7Days))!.PageViews); // cached, still its own
        Assert.Equal(6, handler.Requests.Count); // two lookups, each asking for the page's three URL forms (US-1233)
    }

    [Fact]
    public void An_unknown_site_is_refused()
    {
        var factory = BuildServices(TwoSites, new FakeHttpMessageHandler()).GetRequiredService<IAnalyticsProviderFactory>();

        Assert.Throws<ArgumentException>(() => factory.For(new AnalyticsSite("nope", "Nope")));
    }

    [Fact]
    public async Task Two_sites_with_the_same_key_are_a_configuration_error()
    {
        var config = Config(("ContentIntelligence:Matomo:BaseUrl", "https://m.test"), ("ContentIntelligence:Matomo:ApiToken", "t"),
            ("ContentIntelligence:Matomo:SiteId", "1"), ("ContentIntelligence:Matomo:Sites:0:SiteId", "1"), ("ContentIntelligence:Matomo:Sites:1:SiteId", "1"));

        var factory = BuildServices(config, new FakeHttpMessageHandler()).GetRequiredService<IAnalyticsProviderFactory>();

        Assert.Contains("\"1\"", Assert.Single(factory.SetupProblems));
        await Assert.ThrowsAsync<AnalyticsNotConfiguredException>(() => factory.For(factory.Sites[0]).GetLiveVisitorCount());
    }

    [Fact]
    public void The_old_Matomo_section_still_works_with_a_warning_and_the_new_one_wins_when_both_exist()
    {
        var legacy = Config(("Matomo:BaseUrl", "https://old.example.test"), ("Matomo:SiteId", "4"), ("Matomo:ApiToken", "t"));
        var both = Config(("Matomo:BaseUrl", "https://old.example.test"), ("Matomo:SiteId", "4"), ("Matomo:ApiToken", "t"),
            ("ContentIntelligence:Matomo:BaseUrl", "https://new.example.test"), ("ContentIntelligence:Matomo:SiteId", "9"), ("ContentIntelligence:Matomo:ApiToken", "t"));

        Assert.Equal("4", BuildServices(legacy, new FakeHttpMessageHandler()).GetRequiredService<IAnalyticsProviderFactory>().Sites[0].Key);
        Assert.Equal(MatomoOptions.LegacySectionName, BuildServices(legacy, new FakeHttpMessageHandler()).GetRequiredService<MatomoSettingsSource>().SectionName);
        Assert.Equal("9", BuildServices(both, new FakeHttpMessageHandler()).GetRequiredService<IAnalyticsProviderFactory>().Sites[0].Key);
    }

    [Fact]
    public void AddMatomoAnalyticsProvider_serves_the_Matomo_provider_behind_the_response_cache()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Matomo:BaseUrl"] = "https://matomo.example.test", ["Matomo:SiteId"] = "1", ["Matomo:ApiToken"] = "t",
            })
            .Build();
        var services = new ServiceCollection();

        services.AddMatomoAnalyticsProvider(configuration);

        var provider = Assert.IsType<CachingAnalyticsProvider>(services.BuildServiceProvider().GetRequiredService<IAnalyticsProvider>());
        Assert.IsType<MatomoAnalyticsProvider>(provider.Inner);
    }

    private sealed class FixedTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    // 23:30 UTC on Nov 4 is already Nov 5 in Stockholm (UTC+1): the site's "today".
    private static readonly FixedTime LateEvening = new(new DateTimeOffset(2026, 11, 4, 23, 30, 0, TimeSpan.Zero));
    private static readonly string StockholmSite = Fixture("SitesManager.getSiteFromId/stockholm.json");
    private static readonly string SummaryRow = Fixture("VisitsSummary.get/small.json");

    [Theory]
    [InlineData(AnalyticsPeriod.Today, "period=day&date=2026-10-29")]
    [InlineData(AnalyticsPeriod.Yesterday, "period=day&date=2026-11-03")]
    [InlineData(AnalyticsPeriod.Last7Days, "period=range&date=2026-10-22%2C2026-10-28")]
    [InlineData(AnalyticsPeriod.Last30Days, "period=range&date=2026-09-06%2C2026-10-05")]
    [InlineData(AnalyticsPeriod.ThisMonth, "period=range&date=2026-10-01%2C2026-10-05")]
    [InlineData(AnalyticsPeriod.LastWeek, "period=week&date=2026-10-22")] // the week of 19-25 Oct
    [InlineData(AnalyticsPeriod.LastMonth, "period=month&date=2026-09-01")]
    public async Task GetSiteSummary_previous_window_uses_dates_in_the_sites_time_zone(AnalyticsPeriod period, string expected)
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, SummaryRow));
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        var summary = await provider.GetSiteSummary(period, PeriodWindow.Previous);

        Assert.Equal(8, summary.Visits);
        Assert.Contains("method=SitesManager.getSiteFromId", handler.Requests[0].Body);
        Assert.Contains("method=VisitsSummary.get", handler.Requests[1].Body);
        Assert.Contains(expected, handler.Requests[1].Body);
    }

    [Fact]
    public async Task The_sites_time_zone_is_asked_for_once()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, SummaryRow),
            JsonResponse(HttpStatusCode.OK, PageRow),
            JsonResponse(HttpStatusCode.OK, SummaryRow));
        var services = BuildServices(handler, LateEvening);

        await services.GetRequiredService<IAnalyticsProvider>().GetSiteSummary(AnalyticsPeriod.Last7Days, PeriodWindow.Previous);
        await services.GetRequiredService<IAnalyticsProvider>().GetPageAnalytics("/about", AnalyticsPeriod.Yesterday, PeriodWindow.Previous);
        await services.GetRequiredService<IAnalyticsProvider>().GetSiteSummary(AnalyticsPeriod.Today, PeriodWindow.Previous);

        Assert.Single(handler.Requests, r => r.Body!.Contains("SitesManager.getSiteFromId"));
        Assert.Contains("method=Actions.getPageUrl", handler.Requests[2].Body);
        Assert.Contains("period=day&date=2026-11-03", handler.Requests[2].Body);
    }

    [Fact]
    public async Task A_failed_time_zone_lookup_is_retried_not_cached_as_utc()
    {
        // US-1355 (C4): Matomo answers 200 with an error object (maintenance, token briefly without access).
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, """{"result":"error","message":"You can't access this resource"}"""),
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, SummaryRow));
        var services = BuildServices(handler, LateEvening);

        await Assert.ThrowsAsync<MatomoApiException>(() =>
            services.GetRequiredService<IAnalyticsProvider>().GetSiteSummary(AnalyticsPeriod.Today, PeriodWindow.Previous));
        await services.GetRequiredService<IAnalyticsProvider>().GetSiteSummary(AnalyticsPeriod.Today, PeriodWindow.Previous);

        Assert.Equal(2, handler.Requests.Count(r => r.Body!.Contains("SitesManager.getSiteFromId")));
        // Stockholm's today is Nov 5, so the previous window is Oct 29 (UTC would give Oct 28).
        Assert.Contains("period=day&date=2026-10-29", handler.Requests[2].Body);
    }

    [Fact]
    public async Task The_sites_clock_is_in_the_sites_time_zone()
    {
        // US-1353: 23:30 UTC on Nov 4 is 00:30 on Nov 5 in Stockholm.
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, StockholmSite));
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        Assert.Equal(new DateTime(2026, 11, 5, 0, 30, 0), await provider.GetSiteNow());
    }

    [Fact]
    public async Task A_site_without_a_time_zone_uses_utc_and_is_asked_for_once()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, """{"idsite":"1","name":"Site"}"""),
            JsonResponse(HttpStatusCode.OK, SummaryRow),
            JsonResponse(HttpStatusCode.OK, SummaryRow));
        var services = BuildServices(handler, LateEvening);

        await services.GetRequiredService<IAnalyticsProvider>().GetSiteSummary(AnalyticsPeriod.Today, PeriodWindow.Previous);
        await services.GetRequiredService<IAnalyticsProvider>().GetSiteSummary(AnalyticsPeriod.Today, PeriodWindow.Previous);

        Assert.Single(handler.Requests, r => r.Body!.Contains("SitesManager.getSiteFromId"));
        // UTC's today is Nov 4, so the previous window is Oct 28.
        Assert.Contains("period=day&date=2026-10-28", handler.Requests[1].Body);
    }

    [Fact]
    public async Task Current_window_needs_no_time_zone()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, SummaryRow));
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        await provider.GetSiteSummary(AnalyticsPeriod.Last7Days);

        Assert.Contains("period=range&date=previous7", Assert.Single(handler.Requests).Body);
    }

    [Theory]
    [InlineData(AnalyticsPeriod.LastWeek, "period=week&date=2026-10-29")] // the week of 26 Oct-1 Nov
    [InlineData(AnalyticsPeriod.LastMonth, "period=month&date=2026-10-01")]
    public async Task Last_week_and_last_month_are_Matomo_calendar_periods_in_the_sites_time_zone(AnalyticsPeriod period, string expected)
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, SummaryRow));
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        await provider.GetSiteSummary(period);

        Assert.Contains("method=SitesManager.getSiteFromId", handler.Requests[0].Body);
        Assert.Contains(expected, handler.Requests[1].Body);
    }

    [Theory]
    [InlineData("2027-01-05", AnalyticsPeriod.LastWeek, "2026-12-29", "2026-12-22", "2026-12-28", "2027-01-03")] // a week across new year
    [InlineData("2027-01-04", AnalyticsPeriod.LastWeek, "2026-12-28", "2026-12-21", "2026-12-28", "2027-01-03")] // on a Monday
    [InlineData("2027-01-10", AnalyticsPeriod.LastWeek, "2027-01-03", "2026-12-27", "2026-12-28", "2027-01-03")] // on a Sunday
    [InlineData("2027-01-05", AnalyticsPeriod.LastMonth, "2026-12-01", "2026-11-01", "2026-12-01", "2026-12-31")]
    [InlineData("2027-03-31", AnalyticsPeriod.LastMonth, "2027-02-01", "2027-01-01", "2027-02-01", "2027-02-28")] // not Matomo's "lastMonth" (3 March)
    [InlineData("2027-02-15", AnalyticsPeriod.LastMonth, "2027-01-01", "2026-12-01", "2027-01-01", "2027-01-31")]
    public void Calendar_periods_and_the_one_before(string today, AnalyticsPeriod period, string current, string previous, string from, string to)
    {
        var day = DateOnly.Parse(today);
        var kind = period == AnalyticsPeriod.LastWeek ? "week" : "month";

        Assert.Equal((kind, current), MatomoSiteClock.CalendarWindow(period, day));
        Assert.Equal((kind, previous), MatomoSiteClock.PreviousWindow(period, day));
        Assert.Equal((DateOnly.Parse(from), DateOnly.Parse(to)), MatomoSiteClock.Days(period, day));
    }

    [Theory]
    [InlineData("2026-03-31", "2026-02-01,2026-02-28")]
    [InlineData("2026-03-15", "2026-02-01,2026-02-15")]
    [InlineData("2026-01-31", "2025-12-01,2025-12-31")]
    public void This_month_compares_with_the_same_days_last_month(string today, string expected)
    {
        Assert.Equal(("range", expected), MatomoSiteClock.PreviousWindow(AnalyticsPeriod.ThisMonth, DateOnly.Parse(today)));
    }

    [Theory]
    [InlineData("2026-10-01", "2026-10-14", "period=range&date=2026-10-01%2C2026-10-14")]
    [InlineData("2026-10-07", "2026-10-07", "period=day&date=2026-10-07")]
    public async Task A_custom_range_is_a_range_of_explicit_dates_or_a_single_day(string from, string to, string expected)
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, SummaryRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await provider.GetSiteSummary(ReportPeriod.Custom(DateOnly.Parse(from), DateOnly.Parse(to)));

        Assert.Contains(expected, Assert.Single(handler.Requests).Body);
    }

    [Theory]
    [InlineData("2026-10-15", "2026-10-28", "range", "2026-10-01,2026-10-14")] // 14 days: the 14 days before
    [InlineData("2026-10-07", "2026-10-07", "day", "2026-10-06")] // one day: the day before
    [InlineData("2026-03-01", "2026-03-31", "range", "2026-01-29,2026-02-28")] // 31 days back across a short month
    public void A_custom_ranges_previous_window_is_the_same_number_of_days_directly_before(string from, string to, string period, string date)
    {
        var custom = ReportPeriod.Custom(DateOnly.Parse(from), DateOnly.Parse(to));

        Assert.Equal((period, date), MatomoSiteClock.PreviousWindow(custom, DateOnly.Parse("2026-11-05")));
    }

    [Fact]
    public async Task A_custom_range_is_charted_daily_and_a_single_past_day_hourly_for_all_24_hours()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, """{"2026-10-01":{"nb_visits":5,"nb_actions":9},"2026-10-03":[]}"""),
            JsonResponse(HttpStatusCode.OK, Fixture("VisitTime.getVisitInformationPerServerTime/yesterday-last-hour.json")));
        var provider = BuildServices(handler, Morning).GetRequiredService<IAnalyticsProvider>();

        var days = await provider.GetSiteVisitsOverTime(ReportPeriod.Custom(DateOnly.Parse("2026-10-01"), DateOnly.Parse("2026-10-03")));
        var hours = await provider.GetSiteVisitsOverTime(ReportPeriod.Custom(DateOnly.Parse("2026-11-01"), DateOnly.Parse("2026-11-01")));

        Assert.Equal(TimeInterval.Day, days.Interval);
        Assert.Equal([5, 0, 0], days.Points.Select(p => p.Visits));
        Assert.Contains("period=day&date=2026-10-01%2C2026-10-03", handler.Requests[1].Body);
        Assert.Equal(TimeInterval.Hour, hours.Interval);
        Assert.Equal(24, hours.Points.Count);
        Assert.Contains("period=day&date=2026-11-01", handler.Requests[2].Body);
    }

    [Fact]
    public async Task A_custom_ranges_previous_page_figures_use_the_days_before()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, StockholmSite), JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        await provider.GetPageAnalytics("/about", ReportPeriod.Custom(DateOnly.Parse("2026-10-15"), DateOnly.Parse("2026-10-28")), PeriodWindow.Previous);

        Assert.Contains("period=range&date=2026-10-01%2C2026-10-14", handler.Requests[1].Body);
    }

    [Theory]
    [InlineData("UTC", 0)]
    [InlineData("UTC+2", 120)]
    [InlineData("UTC-3.5", -210)]
    [InlineData(null, 0)]
    [InlineData("Not/AZone", 0)]
    public void Matomo_time_zone_ids_are_understood(string? id, int offsetMinutes)
    {
        Assert.Equal(TimeSpan.FromMinutes(offsetMinutes), MatomoSiteClock.ParseZone(id).BaseUtcOffset);
    }

    private static readonly string PageRow = Fixture("Actions.getPageUrl/about.json");

    [Fact]
    public async Task GetPageAnalytics_returns_populated_PageAnalytics_from_Matomo_response()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageAnalytics("/about", AnalyticsPeriod.Last7Days);

        Assert.Equal(new PageAnalytics("/about", PageViews: 120, Visits: 90, BounceRate: 35, AvgTimeOnPageSeconds: 64, ExitRate: 41.5), result);
        var body = Assert.Single(handler.Requests).Body!;
        Assert.Contains("method=Actions.getPageUrl&", body);
        Assert.Contains("period=range&date=previous7", body);
        Assert.Contains("pageUrl=%2Fabout", body);
    }

    [Fact]
    public async Task GetPageAnalytics_reads_counters_sent_as_strings()
    {
        const string row = """[{"label":"/about","url":"https://example.test/about","nb_hits":"120","nb_visits":"90","nb_uniq_visitors":"80","bounce_rate":"35%","avg_time_on_page":"64","exit_rate":"41.5%"}]""";
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, row));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageAnalytics("/about", AnalyticsPeriod.Last7Days);

        Assert.Equal(new PageAnalytics("/about", PageViews: 120, Visits: 90, BounceRate: 35, AvgTimeOnPageSeconds: 64, ExitRate: 41.5), result);
    }

    [Theory]
    [InlineData("https://www.example.test/about?utm_source=x#top", "pageUrl=%2Fabout&")]
    [InlineData("http://localhost:8080/about", "pageUrl=%2Fabout&")]
    [InlineData("about", "pageUrl=%2Fabout&")]
    [InlineData("/", "pageUrl=%2F&")]
    public async Task GetPageAnalytics_matches_on_the_path_only(string url, string expectedParam)
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await provider.GetPageAnalytics(url, AnalyticsPeriod.Today);

        Assert.Contains(expectedParam, Assert.Single(handler.Requests).Body);
    }

    [Theory]
    [InlineData("/about/", "pageUrl=%2Fabout%2Findex&")]
    [InlineData("/about", "pageUrl=%2Fabout%2Findex&")]
    public async Task GetPageAnalytics_retries_with_the_index_form(string url, string secondParam)
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, "[]"),
            JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageAnalytics(url, AnalyticsPeriod.Today);

        Assert.Equal(2, handler.Requests.Count);
        Assert.Contains(secondParam, handler.Requests[1].Body);
        Assert.Equal(120, result?.PageViews);
    }

    [Theory]
    [InlineData("/about/", "pageUrl=%2Fabout&")]
    [InlineData("/about", "pageUrl=%2Fabout%2F&")]
    public async Task GetPageAnalytics_finally_tries_the_other_trailing_slash_form(string url, string thirdParam)
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, "[]"),
            JsonResponse(HttpStatusCode.OK, "[]"),
            JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageAnalytics(url, AnalyticsPeriod.Today);

        Assert.Equal(3, handler.Requests.Count);
        Assert.Contains(thirdParam, handler.Requests[2].Body);
        Assert.Equal(120, result?.PageViews);
    }

    [Fact]
    public async Task GetPageAnalytics_the_root_has_no_other_slash_form()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, "[]"),
            JsonResponse(HttpStatusCode.OK, "[]"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Null(await provider.GetPageAnalytics("/", AnalyticsPeriod.Today));
        Assert.Collection(handler.Requests,
            r => Assert.Contains("pageUrl=%2F&", r.Body),
            r => Assert.Contains("pageUrl=%2Findex&", r.Body));
    }

    [Fact]
    public async Task GetPageAnalytics_returns_null_when_Matomo_has_no_data_for_the_page()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, "[]"),
            JsonResponse(HttpStatusCode.OK, "[]"),
            JsonResponse(HttpStatusCode.OK, "[]"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Null(await provider.GetPageAnalytics("/new-page/", AnalyticsPeriod.Today));
        Assert.Equal(3, handler.Requests.Count);
    }

    [Fact]
    public async Task GetPageAnalytics_sends_token_in_body_not_query_string()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await provider.GetPageAnalytics("/about", AnalyticsPeriod.Today);

        var request = Assert.Single(handler.Requests);
        Assert.DoesNotContain("token_auth", request.RequestUri.Query);
        Assert.Contains("token_auth=test-token", request.Body);
    }

    [Fact]
    public async Task Client_errors_are_not_retried()
    {
        var handler = new FakeHttpMessageHandler(new HttpResponseMessage(HttpStatusCode.Forbidden));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAnyAsync<Exception>(() => provider.GetSiteSummary(AnalyticsPeriod.Today));
        Assert.Single(handler.Requests);
    }

    [Fact]
    public async Task Gives_up_after_three_retries()
    {
        var handler = new FakeHttpMessageHandler(
            new HttpResponseMessage(HttpStatusCode.BadGateway),
            new HttpResponseMessage(HttpStatusCode.BadGateway),
            new HttpResponseMessage(HttpStatusCode.BadGateway),
            new HttpResponseMessage(HttpStatusCode.BadGateway),
            JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAnyAsync<Exception>(() => provider.GetSiteSummary(AnalyticsPeriod.Today));
        Assert.Equal(4, handler.Requests.Count);
    }

    [Fact]
    public async Task GetPageAnalytics_retries_transient_failures_then_succeeds()
    {
        var handler = new FakeHttpMessageHandler(
            new HttpResponseMessage(HttpStatusCode.ServiceUnavailable),
            new HttpResponseMessage(HttpStatusCode.ServiceUnavailable),
            JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageAnalytics("/about", AnalyticsPeriod.Today);

        Assert.Equal(90, result?.Visits);
        Assert.Equal(3, handler.Requests.Count);
    }

    [Fact]
    public async Task GetPageAnalytics_throws_MatomoApiException_on_Matomo_error_payload()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, Fixture("errors/invalid-token.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAsync<MatomoApiException>(() => provider.GetPageAnalytics("/about", AnalyticsPeriod.Today));
    }

    [Fact]
    public async Task GetSiteSummary_returns_all_engagement_fields_from_Matomo_response()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("VisitsSummary.get/all-engagement-fields.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteSummary(AnalyticsPeriod.Today);

        Assert.Equal(200, result.Visits);
        Assert.Equal(500, result.PageViews);
        Assert.Equal(100, result.UniqueVisitors);
        Assert.Equal(10, result.GoalsConverted);
        Assert.Equal(180, result.AvgTimeOnSiteSeconds);
        Assert.Equal(25.0, result.BounceRate); // 50/200 * 100
    }

    [Fact]
    public async Task GetSiteSummary_computes_bounce_rate_from_count_and_visits()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("VisitsSummary.get/bounces.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteSummary(AnalyticsPeriod.Today);

        Assert.Equal(30.0, result.BounceRate); // 300/1000 * 100
    }

    [Fact]
    public async Task GetSiteSummary_rounds_a_bounce_rate_midpoint_to_even()
    {
        // 1/16 = 6.25%: Math.Round goes to the even digit. The Node provider must agree (ADR-011).
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("VisitsSummary.get/bounce-rate-midpoint.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteSummary(AnalyticsPeriod.Today);

        Assert.Equal(6.2, result.BounceRate);
    }

    [Fact]
    public async Task GetSiteSummary_returns_zero_bounce_rate_when_no_visits()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("VisitsSummary.get/no-visits.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteSummary(AnalyticsPeriod.Today);

        Assert.Equal(0.0, result.BounceRate);
    }

    [Fact]
    public async Task GetSiteSummary_throws_MatomoApiException_on_Matomo_error_payload()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, Fixture("errors/invalid-token.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAsync<MatomoApiException>(() => provider.GetSiteSummary(AnalyticsPeriod.Today));
    }

    [Theory]
    [InlineData(AnalyticsPeriod.Today, "period=day", "date=today")]
    [InlineData(AnalyticsPeriod.Yesterday, "period=day", "date=yesterday")]
    [InlineData(AnalyticsPeriod.Last7Days, "period=range", "date=previous7")]
    [InlineData(AnalyticsPeriod.Last30Days, "period=range", "date=previous30")]
    [InlineData(AnalyticsPeriod.ThisMonth, "period=month", "date=today")]
    public async Task GetSiteSummary_maps_AnalyticsPeriod_to_Matomo_period_and_date(
        AnalyticsPeriod period, string expectedPeriodParam, string expectedDateParam)
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, Fixture("VisitsSummary.get/minimal.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await provider.GetSiteSummary(period);

        var request = Assert.Single(handler.Requests);
        Assert.Contains(expectedPeriodParam, request.Body);
        Assert.Contains(expectedDateParam, request.Body);
    }

    [Fact]
    public async Task GetTopPages_returns_populated_PageTrafficSummary_list_from_Matomo_response()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrls/two-pages.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetTopPages(AnalyticsPeriod.Today, 10);

        Assert.Equal(2, result.Count);
        Assert.Equal("https://example.test/home", result[0].Url);
        Assert.Equal(300, result[0].PageViews);
        Assert.Equal(150, result[0].UniqueVisitors);
        Assert.Equal(25.0, result[0].BounceRate);
        Assert.Equal("https://example.test/pricing", result[1].Url);
        Assert.Equal(40.0, result[1].BounceRate);
    }

    [Fact]
    public async Task GetTopPages_reads_counters_sent_as_strings()
    {
        const string rows = """[{"label":"/home","url":"https://example.test/home","nb_hits":"300","nb_visits":"200","nb_uniq_visitors":"150","bounce_rate":"25%","avg_time_on_page":"30","exit_rate":"20%"}]""";
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, rows));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var page = Assert.Single(await provider.GetTopPages(AnalyticsPeriod.Today, 10));

        Assert.Equal(("https://example.test/home", 300, 150, 25.0), (page.Url, page.PageViews, page.UniqueVisitors, page.BounceRate));
    }

    [Fact]
    public async Task GetTopPages_returns_empty_list_when_no_page_traffic()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, "[]"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetTopPages(AnalyticsPeriod.Today, 10);

        Assert.Empty(result);
    }

    [Fact]
    public async Task GetTopPages_throws_MatomoApiException_on_Matomo_error_payload()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, Fixture("errors/invalid-token.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAsync<MatomoApiException>(() => provider.GetTopPages(AnalyticsPeriod.Today, 10));
    }

    [Fact]
    public async Task GetTopPages_sends_flat_and_sort_and_limit_params()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, "[]"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await provider.GetTopPages(AnalyticsPeriod.Last7Days, 5);

        var request = Assert.Single(handler.Requests);
        Assert.Contains("method=Actions.getPageUrls", request.Body);
        Assert.Contains("flat=1", request.Body);
        Assert.Contains("filter_sort_column=nb_hits", request.Body);
        Assert.Contains("filter_limit=5", request.Body);
        Assert.Contains("period=range", request.Body);
        Assert.Contains("date=previous7", request.Body);
    }

    [Fact]
    public async Task GetPages_returns_each_real_pages_figures_once_by_path()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrls/pages-with-figures.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var pages = await provider.GetPages(AnalyticsPeriod.Last30Days, PeriodWindow.Current, 50);

        // No Others row; the staging host's /about is the same page, and the first (most visited) row wins.
        Assert.Equal(
            [
                new PageAnalytics("/about", PageViews: 120, Visits: 90, BounceRate: 35, AvgTimeOnPageSeconds: 64, ExitRate: 41.5),
                new PageAnalytics("/blog/b", PageViews: 40, Visits: 30, BounceRate: 60, AvgTimeOnPageSeconds: 20, ExitRate: 70),
            ],
            pages);
        var body = Assert.Single(handler.Requests).Body;
        Assert.Contains("method=Actions.getPageUrls&", body);
        Assert.Contains("period=range&date=previous30&", body);
        Assert.Contains("flat=1&filter_column=url&filter_pattern=.&filter_sort_column=nb_visits&filter_sort_order=desc&filter_limit=50&", body);
    }

    [Fact]
    public async Task GetPages_for_the_previous_window_uses_dates_in_the_sites_time_zone()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, "[]"));
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        Assert.Empty(await provider.GetPages(AnalyticsPeriod.Last7Days, PeriodWindow.Previous, 10));
        Assert.Contains("period=range&date=2026-10-22%2C2026-10-28", handler.Requests[1].Body);
    }

    [Fact]
    public async Task GetPages_without_a_count_asks_Matomo_for_every_page()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrls/pages-with-figures.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Equal(2, (await provider.GetPages(AnalyticsPeriod.Last30Days, PeriodWindow.Current)).Count);
        Assert.Contains("filter_limit=-1&", Assert.Single(handler.Requests).Body);
    }

    [Fact]
    public async Task GetPages_throws_MatomoApiException_on_Matomo_error_payload()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("errors/invalid-token.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAsync<MatomoApiException>(() => provider.GetPages(AnalyticsPeriod.Today, PeriodWindow.Current, 10));
    }

    /// <summary>A Matomo answering goal reports: by method, Goals.get by idGoal (none = totals); pages by <paramref name="pages"/>.</summary>
    private static FakeHttpMessageHandler GoalsMatomo(string goals, string site, Func<string, string>? pages = null) => new()
    {
        Respond = body => JsonResponse(HttpStatusCode.OK,
            body!.Contains("method=Goals.getGoals") ? goals
            : body.Contains("method=SitesManager.getSiteFromId") ? site
            : body.Contains("method=Goals.get&") || body.Contains("method=Goals.get") && !body.Contains("method=Goals.getGoals")
                ? body.Contains("idGoal=ecommerceOrder") ? Fixture("Goals.get/ecommerce-orders.json")
                : body.Contains("idGoal=1&") ? Fixture("Goals.get/contact-form.json")
                : body.Contains("idGoal=2&") ? Fixture("Goals.get/newsletter.json")
                : Fixture("Goals.get/totals.json")
            : pages?.Invoke(body) ?? "[]"),
    };

    [Fact]
    public async Task Site_goals_list_each_goal_and_a_shops_orders_most_conversions_first()
    {
        var handler = GoalsMatomo(Fixture("Goals.getGoals/two-goals.json"), Fixture("SitesManager.getSiteFromId/stockholm-shop.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteGoals(AnalyticsPeriod.Last30Days);

        Assert.True(result.GoalsConfigured);
        Assert.Equal((2245, 3.94, 229316.59), (result.Conversions, result.ConversionRate, result.Revenue));
        Assert.Equal(
            [
                new GoalConversions("ecommerceOrder", "Ecommerce orders", 2231, 3.92, 229316.59),
                new GoalConversions("1", "Contact form", 9, 0.02, 0),
                new GoalConversions("2", "Newsletter sign-up", 5, 0.01, 0),
            ],
            result.Goals);
        var goalCalls = handler.Requests.Where(r => r.Body!.Contains("method=Goals.get&")).ToList();
        Assert.Equal(4, goalCalls.Count); // the totals and three goals
        Assert.All(goalCalls, r => Assert.Contains("period=range&date=previous30", r.Body));
    }

    [Fact]
    public async Task A_site_without_goals_says_so_and_still_lists_a_shops_orders()
    {
        var shop = await BuildServices(GoalsMatomo(Fixture("Goals.getGoals/none.json"), Fixture("SitesManager.getSiteFromId/stockholm-shop.json")))
            .GetRequiredService<IAnalyticsProvider>().GetSiteGoals(AnalyticsPeriod.Last30Days);
        var plain = await BuildServices(GoalsMatomo(Fixture("Goals.getGoals/none.json"), StockholmSite))
            .GetRequiredService<IAnalyticsProvider>().GetSiteGoals(AnalyticsPeriod.Last30Days);

        Assert.False(shop.GoalsConfigured);
        Assert.Equal("ecommerceOrder", Assert.Single(shop.Goals).Id);
        Assert.False(plain.GoalsConfigured);
        Assert.Empty(plain.Goals);
    }

    [Fact]
    public async Task Page_goals_segment_on_the_url_Matomo_tracked_for_the_page()
    {
        var handler = GoalsMatomo(Fixture("Goals.getGoals/two-goals.json"), StockholmSite,
            pages: body => body.Contains("pageUrl=%2Fcompany%2Fcontact%2Fcontact-174&") ? Fixture("Actions.getPageUrl/contact-174-without-slash.json") : "[]");
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageGoals("http://localhost:8080/company/contact/contact-174/", AnalyticsPeriod.Last30Days);

        Assert.Equal(["1", "2"], result.Goals.Select(g => g.Id)); // two goals; not a shop
        var goalCalls = handler.Requests.Where(r => r.Body!.Contains("method=Goals.get&")).ToList();
        Assert.Equal(3, goalCalls.Count); // the totals and the two goals
        Assert.All(goalCalls, r => Assert.Contains(
            "segment=pageUrl%3D%3Dhttps%253A%252F%252Fexample.test%252Fcompany%252Fcontact%252Fcontact-174", r.Body));
    }

    [Fact]
    public async Task A_page_Matomo_has_no_row_for_has_no_conversions_without_asking_for_goal_figures()
    {
        var handler = GoalsMatomo(Fixture("Goals.getGoals/two-goals.json"), StockholmSite);
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageGoals("/never-visited/", AnalyticsPeriod.Last30Days);

        Assert.Equal((0, true), (result.Conversions, result.GoalsConfigured));
        Assert.Empty(result.Goals);
        Assert.DoesNotContain(handler.Requests, r => r.Body!.Contains("method=Goals.get&"));
    }

    [Fact]
    public async Task Previous_goals_use_the_earlier_windows_dates()
    {
        var handler = GoalsMatomo(Fixture("Goals.getGoals/none.json"), StockholmSite);
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        await provider.GetSiteGoals(AnalyticsPeriod.Last7Days, PeriodWindow.Previous);

        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=Goals.get&") && r.Body.Contains("period=range&date=2026-10-22%2C2026-10-28"));
    }

    /// <summary>A Matomo answering event reports (US-1218): <paramref name="categories"/> for Events.getCategory; pages by <paramref name="pages"/>.</summary>
    private static FakeHttpMessageHandler EventsMatomo(string categories, Func<string, string>? pages = null) => new()
    {
        Respond = body => JsonResponse(HttpStatusCode.OK,
            body!.Contains("method=Events.getCategory") ? categories
            : body.Contains("method=Events.getName") ? Fixture("Events.getName/top-three.json")
            : pages?.Invoke(body) ?? "[]"),
    };

    [Fact]
    public async Task Site_events_total_every_category_and_action_and_list_the_top_ones()
    {
        var handler = EventsMatomo(Fixture("Events.getCategory/site-flat.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteEvents(AnalyticsPeriod.Last30Days, top: 3);

        Assert.Equal(11741, result.Events); // all 13 rows, not only the top 3
        Assert.Equal(
            [
                new EventCount("Social", "Share Click", 1635, 1635, 0),
                new EventCount("CTA", "Click", 1629, 1629, 0),
                new EventCount("UI", "Accordion Click", 843, 843, 0),
            ],
            result.TopEvents);
        Assert.Equal(
            [new EventNameCount("FAQ Section", 843), new EventNameCount("Product Demo", 836), new EventNameCount("Get Started", 834)],
            result.TopNames);
        var categories = Assert.Single(handler.Requests, r => r.Body!.Contains("method=Events.getCategory"));
        Assert.Contains("secondaryDimension=eventAction&flat=1&filter_limit=-1", categories.Body);
        Assert.Contains("period=range&date=previous30", categories.Body);
        var names = Assert.Single(handler.Requests, r => r.Body!.Contains("method=Events.getName"));
        Assert.Contains("filter_sort_column=nb_events&filter_limit=3", names.Body);
    }

    [Fact]
    public async Task Event_values_are_summed_per_category_and_action()
    {
        var provider = BuildServices(EventsMatomo(Fixture("Events.getCategory/site-flat.json"))).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteEvents(AnalyticsPeriod.Last30Days, top: 100);

        Assert.Equal(new EventCount("Engagement", "Scroll", 364, 364, 36400), result.TopEvents[^1]);
    }

    [Fact]
    public async Task No_events_recorded_is_None()
    {
        var provider = BuildServices(EventsMatomo("[]")).GetRequiredService<IAnalyticsProvider>();

        Assert.Same(EventsReport.None, await provider.GetSiteEvents(AnalyticsPeriod.Last30Days));
    }

    [Fact]
    public async Task Page_events_segment_on_the_event_url_Matomo_tracked_for_the_page()
    {
        var handler = EventsMatomo(Fixture("Events.getCategory/page-flat.json"),
            pages: body => body.Contains("pageUrl=%2Fcompany%2Fcontact%2Fcontact-174&") ? Fixture("Actions.getPageUrl/contact-174-without-slash.json") : "[]");
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageEvents("http://localhost:8080/company/contact/contact-174/", AnalyticsPeriod.Last30Days);

        Assert.Equal(2, result.Events);
        Assert.Equal(["Navigation", "UI"], result.TopEvents.Select(e => e.Category));
        var eventCalls = handler.Requests.Where(r => r.Body!.Contains("method=Events.")).ToList();
        Assert.Equal(2, eventCalls.Count); // categories and names
        Assert.All(eventCalls, r => Assert.Contains(
            "segment=eventUrl%3D%3Dhttps%253A%252F%252Fexample.test%252Fcompany%252Fcontact%252Fcontact-174", r.Body));
    }

    [Fact]
    public async Task A_page_Matomo_has_no_row_for_has_no_events_without_asking_for_them()
    {
        var handler = EventsMatomo(Fixture("Events.getCategory/site-flat.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Same(EventsReport.None, await provider.GetPageEvents("/never-visited/", AnalyticsPeriod.Last30Days));
        Assert.DoesNotContain(handler.Requests, r => r.Body!.Contains("method=Events."));
    }

    [Fact]
    public async Task Previous_events_use_the_earlier_windows_dates()
    {
        var handler = EventsMatomo("[]", pages: body => body.Contains("method=SitesManager.getSiteFromId") ? StockholmSite : "[]");
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        await provider.GetSiteEvents(AnalyticsPeriod.Last7Days, PeriodWindow.Previous);

        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=Events.getCategory") && r.Body.Contains("period=range&date=2026-10-22%2C2026-10-28"));
    }

    /// <summary>A Matomo answering site search reports (US-1219) for <paramref name="site"/>; <paramref name="following"/> for the pages after a search.</summary>
    private static FakeHttpMessageHandler SearchMatomo(string site, string? following = null) => new()
    {
        Respond = body => JsonResponse(HttpStatusCode.OK,
            body!.Contains("method=SitesManager.getSiteFromId") ? site
            : body.Contains("method=Actions.getSiteSearchKeywords") ? Fixture("Actions.getSiteSearchKeywords/top-three.json")
            : body.Contains("method=Actions.getSiteSearchNoResultKeywords") ? Fixture("Actions.getSiteSearchNoResultKeywords/two.json")
            : body.Contains("method=Actions.getPageTitlesFollowingSiteSearch") ? following ?? Fixture("Actions.getPageTitlesFollowingSiteSearch/flat-three.json")
            : body.Contains("method=Actions.get&") ? Fixture("Actions.get/with-searches.json")
            : "[]"),
    };

    [Fact]
    public async Task Site_search_lists_searches_keywords_no_result_keywords_and_pages_after_search()
    {
        var handler = SearchMatomo(StockholmSite);
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteSearch(AnalyticsPeriod.Last30Days, top: 3);

        Assert.True(result.Enabled);
        Assert.Equal(8314, result.Searches);
        Assert.Equal([new SearchKeyword("policy", 257, 38), new SearchKeyword("contact", 253, 40), new SearchKeyword("report", 249, 37)], result.TopKeywords);
        Assert.Equal(430, result.NoResultSearches);
        Assert.Equal([new SearchKeyword("data", 228, 41), new SearchKeyword("legal", 202, 37)], result.NoResultKeywords);
        Assert.Equal(
            [new PageAfterSearch("LoadTest PV 3/3", 745), new PageAfterSearch("LoadTest PV 4/4", 671), new PageAfterSearch("LoadTest PV 3/4", 551)],
            result.PagesAfterSearch);
        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=Actions.getSiteSearchKeywords") && r.Body.Contains("filter_sort_column=nb_hits&filter_limit=3"));
        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=Actions.getSiteSearchNoResultKeywords") && r.Body.Contains("filter_limit=-1"));
        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=Actions.getPageTitlesFollowingSiteSearch")
            && r.Body.Contains("flat=1&filter_sort_column=nb_hits_following_search&filter_limit=3"));
    }

    [Fact]
    public async Task Site_search_off_in_Matomo_is_Disabled_without_asking_for_reports()
    {
        var handler = SearchMatomo(Fixture("SitesManager.getSiteFromId/search-off.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Same(SiteSearchReport.Disabled, await provider.GetSiteSearch(AnalyticsPeriod.Last30Days));
        Assert.DoesNotContain(handler.Requests, r => r.Body!.Contains("method=Actions."));
    }

    [Theory]
    [InlineData("errors/method-not-available.json")]
    [InlineData(null)] // what Matomo sends when the report exceeds its execution time: text, not JSON
    public async Task Pages_after_search_are_null_when_Matomo_cannot_report_them(string? fixture)
    {
        var following = fixture is null
            ? "Matomo encountered an error: Maximum execution time of 30 seconds exceeded"
            : Fixture(fixture);
        var provider = BuildServices(SearchMatomo(StockholmSite, following)).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteSearch(AnalyticsPeriod.Last30Days);

        Assert.Null(result.PagesAfterSearch);
        Assert.Equal(8314, result.Searches);
    }

    [Fact]
    public async Task Site_search_with_top_0_gets_the_totals_without_the_lists()
    {
        var handler = SearchMatomo(StockholmSite);
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteSearch(AnalyticsPeriod.Last30Days, top: 0);

        Assert.Equal((8314, 430), (result.Searches, result.NoResultSearches));
        Assert.Empty(result.TopKeywords);
        Assert.DoesNotContain(handler.Requests, r => r.Body!.Contains("method=Actions.getSiteSearchKeywords") || r.Body.Contains("method=Actions.getPageTitlesFollowingSiteSearch"));
    }

    [Fact]
    public async Task Previous_site_search_uses_the_earlier_windows_dates()
    {
        var handler = SearchMatomo(StockholmSite);
        var provider = BuildServices(handler, LateEvening).GetRequiredService<IAnalyticsProvider>();

        await provider.GetSiteSearch(AnalyticsPeriod.Last7Days, PeriodWindow.Previous);

        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=Actions.getSiteSearchKeywords") && r.Body.Contains("period=range&date=2026-10-22%2C2026-10-28"));
    }

    /// <summary>A Matomo answering device and country reports (US-1221); contact-174 tracked without its slash.</summary>
    private static FakeHttpMessageHandler AudienceMatomo(string? types = null, string? regions = null) => new()
    {
        Respond = body => JsonResponse(HttpStatusCode.OK,
            body!.Contains("method=DevicesDetection.getType") ? types ?? Fixture("DevicesDetection.getType/all.json")
            : body.Contains("method=DevicesDetection.getBrowsers") ? Fixture("DevicesDetection.getBrowsers/top-three.json")
            : body.Contains("method=DevicesDetection.getOsFamilies") ? Fixture("DevicesDetection.getOsFamilies/top-three.json")
            : body.Contains("method=UserCountry.getCountry") ? Fixture("UserCountry.getCountry/top-three.json")
            : body.Contains("method=UserCountry.getRegion") ? regions ?? Fixture("UserCountry.getRegion/top-three.json")
            : body.Contains("pageUrl=%2Fcompany%2Fcontact%2Fcontact-174&") ? Fixture("Actions.getPageUrl/contact-174-without-slash.json")
            : "[]"),
    };

    [Fact]
    public async Task Site_audience_lists_devices_and_places_with_every_visit_in_the_total()
    {
        var handler = AudienceMatomo();
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var a = await provider.GetSiteAudience(AnalyticsPeriod.Last30Days, top: 3);

        Assert.Equal(56848, a.Visits);
        Assert.Equal([new DimensionVisits("Desktop", 42653), new DimensionVisits("Smartphone", 14195)], a.DeviceTypes); // no empty types
        Assert.Equal(["Chrome", "Mobile Safari", "Firefox"], a.Browsers.Select(b => b.Label));
        Assert.Equal(["GNU/Linux", "iOS", "Mac"], a.OperatingSystems.Select(o => o.Label));
        Assert.Equal([new CountryVisits("us", "United States", 13693), new CountryVisits("de", "Germany", 7476), new CountryVisits("ca", "Canada", 5827)], a.Countries);
        Assert.Equal(new DimensionVisits("California, United States", 5727), a.Regions[0]);
        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=DevicesDetection.getType") && r.Body.Contains("filter_limit=-1"));
        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=UserCountry.getCountry") && r.Body.Contains("filter_sort_column=nb_visits&filter_limit=3"));
        Assert.DoesNotContain(handler.Requests, r => r.Body!.Contains("segment="));
    }

    [Fact]
    public async Task Regions_are_empty_when_Matomo_cannot_place_visits()
    {
        var provider = BuildServices(AudienceMatomo(regions: Fixture("UserCountry.getRegion/unknown-only.json"))).GetRequiredService<IAnalyticsProvider>();

        Assert.Empty((await provider.GetSiteAudience(AnalyticsPeriod.Last30Days)).Regions);
    }

    [Fact]
    public async Task Page_audience_segments_on_the_url_Matomo_tracked_and_is_None_without_views()
    {
        var handler = AudienceMatomo();
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await provider.GetPageAudience("http://localhost:8080/company/contact/contact-174/", AnalyticsPeriod.Last30Days);
        var unknown = await provider.GetPageAudience("/never-visited/", AnalyticsPeriod.Last30Days);

        var calls = handler.Requests.Where(r => r.Body!.Contains("method=DevicesDetection.") || r.Body.Contains("method=UserCountry.")).ToList();
        Assert.Equal(5, calls.Count); // only for the page Matomo knows
        Assert.All(calls, r => Assert.Contains("segment=pageUrl%3D%3Dhttps%253A%252F%252Fexample.test%252Fcompany%252Fcontact%252Fcontact-174", r.Body));
        Assert.Same(AudienceReport.None, unknown);
    }

    [Fact]
    public async Task No_visits_is_None()
    {
        var provider = BuildServices(AudienceMatomo(types: "[]")).GetRequiredService<IAnalyticsProvider>();

        Assert.Same(AudienceReport.None, await provider.GetSiteAudience(AnalyticsPeriod.Today));
    }

    /// <summary>A Matomo with contact-174 tracked without its slash, answering Transitions with <paramref name="transitions"/> (US-1220).</summary>
    private static FakeHttpMessageHandler FlowMatomo(string transitions) => new()
    {
        Respond = body => JsonResponse(HttpStatusCode.OK,
            body!.Contains("method=Transitions.getTransitionsForPageUrl") ? transitions
            : body.Contains("pageUrl=%2Fcompany%2Fcontact%2Fcontact-174&") ? Fixture("Actions.getPageUrl/contact-174-without-slash.json")
            : "[]"),
    };

    [Fact]
    public async Task Page_flow_reads_Matomo_Transitions_for_the_url_Matomo_tracked()
    {
        var handler = FlowMatomo(Fixture("Transitions.getTransitionsForPageUrl/events-002.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var flow = await provider.GetPageFlow("http://localhost:8080/company/contact/contact-174/", AnalyticsPeriod.Last7Days);

        Assert.NotNull(flow);
        Assert.Equal((10, 4, 2, 0), (flow.PageViews, flow.Entries, flow.Exits, flow.Loops));
        Assert.Equal(
            ["/blog/announcements/announcements-187", "/company/contact/contact-087", "/company/leadership/leadership-083",
             "/products/enterprise/enterprise-307", "/products/enterprise/enterprise-371", "Others"],
            flow.PreviousPages.Select(s => s.Label));
        Assert.Equal(new FlowStep("Others", 3), flow.FollowingPages[^1]);
        Assert.Equal(
            [new FlowEntrySource(TrafficChannel.Search, 2), new FlowEntrySource(TrafficChannel.Social, 1), new FlowEntrySource(TrafficChannel.Websites, 1)],
            flow.EntrySources);
        Assert.Empty(flow.Outlinks);
        var call = Assert.Single(handler.Requests, r => r.Body!.Contains("method=Transitions.getTransitionsForPageUrl"));
        Assert.Contains("pageUrl=https%3A%2F%2Fexample.test%2Fcompany%2Fcontact%2Fcontact-174&period=range&date=previous7&limitBeforeGrouping=5", call.Body);
    }

    [Fact]
    public async Task Page_flow_is_null_when_the_page_had_no_views()
    {
        var unknown = BuildServices(FlowMatomo(Fixture("Transitions.getTransitionsForPageUrl/events-002.json")));
        var noData = BuildServices(FlowMatomo(Fixture("errors/no-data-for-action.json")));

        Assert.Null(await unknown.GetRequiredService<IAnalyticsProvider>().GetPageFlow("/never-visited/", AnalyticsPeriod.Last7Days));
        Assert.Null(await noData.GetRequiredService<IAnalyticsProvider>().GetPageFlow("/company/contact/contact-174/", AnalyticsPeriod.Last7Days));
    }

    [Fact]
    public async Task Page_flow_past_Matomos_time_limit_says_a_shorter_period_may_work()
    {
        var provider = BuildServices(FlowMatomo("Matomo encountered an error: Maximum execution time of 30 seconds exceeded"))
            .GetRequiredService<IAnalyticsProvider>();

        var ex = await Assert.ThrowsAsync<AnalyticsTimeLimitException>(() => provider.GetPageFlow("/company/contact/contact-174/", AnalyticsPeriod.Last30Days));
        Assert.Contains("Try a shorter period", ex.Message);
    }

    /// <summary>What PHP sends when Matomo passes its time limit (seen on the Demo Matomo, US-1382).</summary>
    private const string TimeLimitPage =
        "<html><body><h1>Matomo encountered an error</h1><p>Maximum execution time of 30 seconds exceeded</p></body></html>";

    [Theory]
    [InlineData(HttpStatusCode.InternalServerError)] // PHP's error page
    [InlineData(HttpStatusCode.OK)]                  // the same text where JSON should be
    public async Task Matomos_time_limit_is_a_time_limit_error_and_is_not_retried(HttpStatusCode status)
    {
        foreach (var call in new Func<IAnalyticsProvider, Task>[]
        {
            p => p.GetSiteSummary(AnalyticsPeriod.Last30Days),
            p => p.GetTopPages(AnalyticsPeriod.Last30Days, 5),
        })
        {
            var handler = new FakeHttpMessageHandler(new HttpResponseMessage(status)
            {
                Content = new StringContent(TimeLimitPage, Encoding.UTF8, "text/html"),
            });
            var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

            var ex = await Assert.ThrowsAsync<AnalyticsTimeLimitException>(() => call(provider));

            Assert.Equal(AnalyticsTimeLimitException.UserMessage, ex.Message);
            Assert.Single(handler.Requests);
        }
    }

    [Fact]
    public async Task Other_server_errors_are_still_retried()
    {
        HttpResponseMessage Error() => new(HttpStatusCode.InternalServerError) { Content = new StringContent("<html>Internal error</html>") };
        var handler = new FakeHttpMessageHandler(Error(), JsonResponse(HttpStatusCode.OK, PageRow));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Equal(90, (await provider.GetPageAnalytics("/about", AnalyticsPeriod.Today))?.Visits);
        Assert.Equal(2, handler.Requests.Count);
    }

    [Fact]
    public async Task GetLiveVisitorCount_returns_visitors_from_Live_getCounters()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("Live.getCounters/counters.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Equal(36, await provider.GetLiveVisitorCount());
    }

    [Fact]
    public async Task GetLiveVisitorCount_accepts_counters_returned_as_numeric_strings()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("Live.getCounters/counters-as-strings.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Equal(36, await provider.GetLiveVisitorCount());
    }

    [Fact]
    public async Task GetLiveVisitorCount_sends_Live_getCounters_with_last_30_minutes_and_no_period()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("Live.getCounters/no-visitors.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await provider.GetLiveVisitorCount();

        var request = Assert.Single(handler.Requests);
        Assert.Contains("method=Live.getCounters", request.Body);
        Assert.Contains("lastMinutes=30", request.Body);
        Assert.Contains("token_auth=test-token", request.Body);
        Assert.DoesNotContain("period=", request.Body);
        Assert.DoesNotContain("token_auth", request.RequestUri.Query);
    }

    [Fact]
    public async Task GetLiveVisitorCount_returns_zero_for_an_empty_counters_array()
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, "[]"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Equal(0, await provider.GetLiveVisitorCount());
    }

    [Fact]
    public async Task GetLiveVisitorCount_throws_MatomoApiException_on_Matomo_error_payload()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, Fixture("errors/invalid-token.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAsync<MatomoApiException>(() => provider.GetLiveVisitorCount());
    }

    // 08:56 UTC on Nov 5 is 09:56 in Stockholm: today's hourly series runs 00..09.
    private static readonly FixedTime Morning = new(new DateTimeOffset(2026, 11, 5, 8, 56, 0, TimeSpan.Zero));

    [Fact]
    public async Task GetSiteVisitsOverTime_today_is_hourly_up_to_the_sites_current_hour()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            // Matomo leaves out hours without visits and has sent nb_actions as a string.
            JsonResponse(HttpStatusCode.OK, Fixture("VisitTime.getVisitInformationPerServerTime/today-sparse.json")));
        var provider = BuildServices(handler, Morning).GetRequiredService<IAnalyticsProvider>();

        var series = await provider.GetSiteVisitsOverTime(AnalyticsPeriod.Today);

        Assert.Equal(TimeInterval.Hour, series.Interval);
        Assert.Equal(10, series.Points.Count);
        Assert.Equal(new VisitsPoint(new DateTime(2026, 11, 5, 0, 0, 0), 82, 350), series.Points[0]);
        Assert.Equal(new VisitsPoint(new DateTime(2026, 11, 5, 3, 0, 0), 5, 9), series.Points[3]);
        Assert.Equal(new VisitsPoint(new DateTime(2026, 11, 5, 9, 0, 0), 0, 0), series.Points[^1]);
        Assert.Contains("method=VisitTime.getVisitInformationPerServerTime", handler.Requests[1].Body);
        Assert.Contains("period=day&date=2026-11-05", handler.Requests[1].Body);
        Assert.Contains("hideFutureHoursWhenToday=1", handler.Requests[1].Body);
    }

    [Fact]
    public async Task GetSiteVisitsOverTime_yesterday_has_all_24_hours()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, Fixture("VisitTime.getVisitInformationPerServerTime/yesterday-last-hour.json")));
        var provider = BuildServices(handler, Morning).GetRequiredService<IAnalyticsProvider>();

        var series = await provider.GetSiteVisitsOverTime(AnalyticsPeriod.Yesterday);

        Assert.Equal(24, series.Points.Count);
        Assert.Equal(new VisitsPoint(new DateTime(2026, 11, 4, 23, 0, 0), 7, 20), series.Points[^1]);
        Assert.Contains("period=day&date=2026-11-04", handler.Requests[1].Body);
    }

    [Theory]
    [InlineData(AnalyticsPeriod.Last7Days, "2026-10-29", "2026-11-04", 7)]
    [InlineData(AnalyticsPeriod.Last30Days, "2026-10-06", "2026-11-04", 30)]
    [InlineData(AnalyticsPeriod.ThisMonth, "2026-11-01", "2026-11-05", 5)]
    [InlineData(AnalyticsPeriod.LastWeek, "2026-10-26", "2026-11-01", 7)]
    [InlineData(AnalyticsPeriod.LastMonth, "2026-10-01", "2026-10-31", 31)]
    public async Task GetSiteVisitsOverTime_multi_day_periods_are_daily(AnalyticsPeriod period, string from, string to, int days)
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, $$"""{"{{from}}":{"nb_visits":1915,"nb_actions":8542},"{{to}}":[]}"""));
        var provider = BuildServices(handler, Morning).GetRequiredService<IAnalyticsProvider>();

        var series = await provider.GetSiteVisitsOverTime(period);

        Assert.Equal(TimeInterval.Day, series.Interval);
        Assert.Equal(days, series.Points.Count);
        Assert.Equal(new VisitsPoint(DateTime.Parse(from), 1915, 8542), series.Points[0]);
        Assert.Equal(new VisitsPoint(DateTime.Parse(to), 0, 0), series.Points[^1]);
        Assert.Contains("method=VisitsSummary.get", handler.Requests[1].Body);
        Assert.Contains($"period=day&date={from}%2C{to}", handler.Requests[1].Body);
    }

    [Fact]
    public async Task GetPageVisitsOverTime_is_daily_and_tries_the_index_form()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrl/daily-empty.json")),
            JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrl/daily-about-index.json")));
        var provider = BuildServices(handler, Morning).GetRequiredService<IAnalyticsProvider>();

        var series = await provider.GetPageVisitsOverTime("https://example.test/about", AnalyticsPeriod.Last7Days);

        Assert.Equal(TimeInterval.Day, series.Interval);
        Assert.Equal(7, series.Points.Count);
        Assert.Equal(new VisitsPoint(new DateTime(2026, 11, 3), 4, 5), series.Points[5]);
        Assert.Contains("method=Actions.getPageUrl", handler.Requests[1].Body);
        Assert.Contains("pageUrl=%2Fabout&", handler.Requests[1].Body);
        Assert.Contains("pageUrl=%2Fabout%2Findex&", handler.Requests[2].Body);
    }

    [Fact]
    public async Task GetPageVisitsOverTime_for_today_is_a_single_day()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrl/today-root.json")));
        var provider = BuildServices(handler, Morning).GetRequiredService<IAnalyticsProvider>();

        var series = await provider.GetPageVisitsOverTime("/", AnalyticsPeriod.Today);

        Assert.Equal(new VisitsPoint(new DateTime(2026, 11, 5), 2, 3), Assert.Single(series.Points));
        Assert.Equal(2, handler.Requests.Count);
    }

    [Fact]
    public async Task GetSiteVisitsOverTime_throws_MatomoApiException_on_Matomo_error_payload()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, Fixture("errors/no-access.json")));
        var provider = BuildServices(handler, Morning).GetRequiredService<IAnalyticsProvider>();

        var ex = await Assert.ThrowsAsync<MatomoApiException>(() => provider.GetSiteVisitsOverTime(AnalyticsPeriod.Last7Days));
        Assert.Contains("No access", ex.Message);
    }

    [Theory]
    [InlineData("VisitsSummary.get/range-without-unique-visitors.json", null)] // range: Matomo leaves it out
    [InlineData("VisitsSummary.get/zero-unique-visitors.json", 0)] // a real zero
    public async Task GetSiteSummary_unique_visitors_are_null_when_Matomo_has_no_figure(string fixture, int? expected)
    {
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture(fixture)));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteSummary(AnalyticsPeriod.Last7Days);

        Assert.Equal(expected, result.UniqueVisitors);
    }

    [Fact]
    public async Task GetTopPages_unique_visitors_are_null_when_Matomo_only_has_daily_sums()
    {
        // Longer than a day, Matomo reports only sum_daily_nb_uniq_visitors - not unique visitors.
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrls/daily-unique-sums.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetTopPages(AnalyticsPeriod.ThisMonth, 10);

        Assert.Null(result[0].UniqueVisitors);
        Assert.Equal(0, result[1].UniqueVisitors);
    }

    [Fact]
    public async Task GetTopPages_asks_Matomo_for_real_pages_only_and_drops_Others_rows()
    {
        // A Matomo that ignored the url filter would still put the Others rows first.
        var handler = new FakeHttpMessageHandler(JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrls/others-row-first.json")));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetTopPages(AnalyticsPeriod.Last7Days, 2);

        Assert.Equal(["https://example.test/support/faq/faq-271", "https://example.test/blog/b"], result.Select(p => p.Url));
        var body = Assert.Single(handler.Requests).Body;
        Assert.Contains("filter_column=url&filter_pattern=.&", body);
        Assert.Contains("filter_limit=2&", body);
    }

    [Fact]
    public async Task GetPageAnalytics_never_matches_an_Others_row()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrl/others-row.json")),
            JsonResponse(HttpStatusCode.OK, "[]"),
            JsonResponse(HttpStatusCode.OK, "[]"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        Assert.Null(await provider.GetPageAnalytics("/company/careers/careers-12", AnalyticsPeriod.Last30Days));
    }

    [Fact]
    public async Task GetPageVisitsOverTime_skips_Others_rows()
    {
        var handler = new FakeHttpMessageHandler(
            JsonResponse(HttpStatusCode.OK, StockholmSite),
            JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrl/today-others-row.json")),
            JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrl/today-empty.json")),
            JsonResponse(HttpStatusCode.OK, Fixture("Actions.getPageUrl/today-empty.json")));
        var provider = BuildServices(handler, Morning).GetRequiredService<IAnalyticsProvider>();

        var series = await provider.GetPageVisitsOverTime("/company/careers/careers-12", AnalyticsPeriod.Today);

        Assert.Equal(new VisitsPoint(new DateTime(2026, 11, 5), 0, 0), Assert.Single(series.Points));
    }

    /// <summary>Answers each Referrers report (US-1151) by its method; page lookups by <paramref name="pages"/>.</summary>
    private static FakeHttpMessageHandler ReferrersMatomo(string types, string websites = "[]", string campaigns = "[]", Func<string, string>? pages = null) => new()
    {
        Respond = body => JsonResponse(HttpStatusCode.OK, body!.Contains("method=Referrers.getReferrerType") ? types
            : body.Contains("method=Referrers.getWebsites") ? websites
            : body.Contains("method=Referrers.getCampaigns") ? campaigns
            : pages?.Invoke(body) ?? "[]"),
    };

    [Fact]
    public async Task GetSiteTrafficSources_maps_referrer_types_to_channels_and_lists_top_websites_and_campaigns()
    {
        var handler = ReferrersMatomo(
            types: Fixture("Referrers.getReferrerType/site.json"),
            websites: Fixture("Referrers.getWebsites/two-websites.json"),
            campaigns: Fixture("Referrers.getCampaigns/one-campaign.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteTrafficSources(AnalyticsPeriod.Last7Days, top: 5);

        Assert.Equal(
            [
                new ChannelVisits(TrafficChannel.Search, 4852), new ChannelVisits(TrafficChannel.Direct, 4054),
                new ChannelVisits(TrafficChannel.Websites, 3110), new ChannelVisits(TrafficChannel.Social, 1407),
                new ChannelVisits(TrafficChannel.AiAssistants, 0), new ChannelVisits(TrafficChannel.Campaigns, 0),
                new ChannelVisits(TrafficChannel.Other, 12), // rows without a segment go by id; 8 isn't a known id
            ],
            result.Channels);
        Assert.Equal([new ReferrerVisits("www.producthunt.com", 209), new ReferrerVisits("medium.com", 206)], result.TopWebsites);
        Assert.Equal([new ReferrerVisits("autumn-sale", 31)], result.TopCampaigns);
        Assert.Equal(4, handler.Requests.Count); // + Referrers.getAIAssistants (US-1216)
        Assert.All(handler.Requests, r => Assert.Contains("period=range&date=previous7", r.Body));
        Assert.All(handler.Requests, r => Assert.DoesNotContain("segment=", r.Body));
        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=Referrers.getWebsites") && r.Body.Contains("filter_limit=5&"));
    }

    /// <summary>Answers each Referrers report, AI assistants included, by its method.</summary>
    private static FakeHttpMessageHandler ReferrersMatomo(string types, string assistants) => new()
    {
        Respond = body => JsonResponse(HttpStatusCode.OK, body!.Contains("method=Referrers.getReferrerType") ? types
            : body.Contains("method=Referrers.getAIAssistants") ? assistants
            : "[]"),
    };

    [Fact]
    public async Task AI_assistants_are_their_own_channel_by_segment_with_a_top_list()
    {
        var handler = ReferrersMatomo(Fixture("Referrers.getReferrerType/with-segments-and-ai.json"), Fixture("Referrers.getAIAssistants/two-assistants.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteTrafficSources(AnalyticsPeriod.Last30Days, top: 5);

        Assert.True(result.AiAssistantsAvailable);
        Assert.Equal(
            [
                new ChannelVisits(TrafficChannel.Search, 4852), new ChannelVisits(TrafficChannel.Direct, 4054),
                new ChannelVisits(TrafficChannel.Websites, 3110), new ChannelVisits(TrafficChannel.Social, 1407),
                new ChannelVisits(TrafficChannel.AiAssistants, 12), new ChannelVisits(TrafficChannel.Campaigns, 0),
                new ChannelVisits(TrafficChannel.Other, 2), // a type Matomo adds later
            ],
            result.Channels);
        Assert.Equal([new ReferrerVisits("ChatGPT", 9), new ReferrerVisits("Perplexity", 3)], result.TopAiAssistants);
        Assert.Contains(handler.Requests, r => r.Body!.Contains("method=Referrers.getAIAssistants") && r.Body.Contains("filter_limit=5&"));
    }

    [Fact]
    public async Task A_Matomo_without_the_AI_assistants_report_says_so_instead_of_reporting_zero()
    {
        var handler = ReferrersMatomo(Fixture("Referrers.getReferrerType/site.json"), Fixture("errors/method-not-available.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteTrafficSources(AnalyticsPeriod.Last30Days);

        Assert.False(result.AiAssistantsAvailable);
        Assert.DoesNotContain(result.Channels, c => c.Channel == TrafficChannel.AiAssistants);
        Assert.Empty(result.TopAiAssistants);
        Assert.Equal(4852, result.Channels.Single(c => c.Channel == TrafficChannel.Search).Visits); // the rest is unaffected
    }

    [Fact]
    public async Task Other_errors_from_the_AI_assistants_report_still_fail()
    {
        var handler = ReferrersMatomo(Fixture("Referrers.getReferrerType/site.json"), Fixture("errors/invalid-token.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAsync<MatomoApiException>(() => provider.GetSiteTrafficSources(AnalyticsPeriod.Last30Days));
    }

    [Fact]
    public async Task GetSiteTrafficSources_lists_every_channel_but_Other_when_nothing_came_in()
    {
        var provider = BuildServices(ReferrersMatomo(types: "[]")).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetSiteTrafficSources(AnalyticsPeriod.Today);

        Assert.Equal(TrafficSources.Empty.Channels, result.Channels);
        Assert.Empty(result.TopWebsites);
        Assert.Empty(result.TopCampaigns);
    }

    [Fact]
    public async Task GetPageTrafficSources_segments_by_the_url_Matomo_tracked_for_the_path()
    {
        // The CMS asks with a slash and its own host; Matomo tracked the page without the slash on another host.
        var handler = ReferrersMatomo(
            types: Fixture("Referrers.getReferrerType/social-only.json"),
            pages: body => body.Contains("pageUrl=%2Fcompany%2Fcontact%2Fcontact-174&")
                ? Fixture("Actions.getPageUrl/contact-174-without-slash.json")
                : "[]");
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageTrafficSources("http://localhost:8080/company/contact/contact-174/", AnalyticsPeriod.Last30Days);

        Assert.Equal(2, result.Channels.Single(c => c.Channel == TrafficChannel.Social).Visits);
        var segmented = handler.Requests.Where(r => r.Body!.Contains("method=Referrers.")).ToList();
        Assert.Equal(4, segmented.Count);
        // entryPageUrl==<URL-encoded url>, then form-encoded once more as a request parameter.
        Assert.All(segmented, r => Assert.Contains(
            "segment=entryPageUrl%3D%3Dhttps%253A%252F%252Fexample.test%252Fcompany%252Fcontact%252Fcontact-174&", r.Body));
    }

    [Fact]
    public async Task GetPageTrafficSources_is_empty_without_asking_Matomo_for_referrers_when_the_page_had_no_visits()
    {
        var handler = ReferrersMatomo(types: Fixture("Referrers.getReferrerType/direct-only.json"), pages: _ => Fixture("Actions.getPageUrl/others-row.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        var result = await provider.GetPageTrafficSources("/company/careers/careers-12", AnalyticsPeriod.Last7Days);

        Assert.Equal(TrafficSources.Empty.Channels, result.Channels);
        Assert.DoesNotContain(handler.Requests, r => r.Body!.Contains("method=Referrers."));
    }

    [Fact]
    public async Task GetSiteTrafficSources_throws_on_a_Matomo_error()
    {
        var handler = ReferrersMatomo(types: Fixture("errors/segment-not-allowed.json"));
        var provider = BuildServices(handler).GetRequiredService<IAnalyticsProvider>();

        await Assert.ThrowsAsync<MatomoApiException>(() => provider.GetSiteTrafficSources(AnalyticsPeriod.Today));
    }
}
