using System.Reflection;
using System.Text.Json;
using ContentIntelligence.Application.Events;
using ContentIntelligence.AspNetCore.Controllers;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.AspNetCore.Tests;

/// <summary>
/// ADR-007: the shared Dashboard API must keep the exact JSON shape and
/// 503-on-failure behaviour the Umbraco dashboard already relies on (US-670,
/// US-695, US-697, US-698), whichever CMS adapter subclasses it.
/// </summary>
public class ContentIntelligenceApiControllerBaseTests
{
    [Route("test/api/content-intelligence")]
    private sealed class TestController(
        IAnalyticsProvider analyticsProvider, IContentEditLinks? editLinks = null, IAnalyticsProviderFactory? sites = null, EventsOptions? events = null)
        : ContentIntelligenceApiControllerBase(analyticsProvider, editLinks: editLinks, sites: sites,
            eventsOptions: events is null ? null : Options.Create(events));

    /// <summary>Two sites, "main" (the default) and "shop", each with its own fake provider.</summary>
    private sealed class FakeSites : IAnalyticsProviderFactory
    {
        public FakeAnalyticsProvider Main { get; } = new();
        public FakeAnalyticsProvider Shop { get; } = new();
        public IReadOnlyList<AnalyticsSite> Sites { get; } = [new("main", "Main site"), new("shop", "Shop")];
        public IAnalyticsProvider For(AnalyticsSite site) => site.Key switch
        {
            "main" => Main,
            "shop" => Shop,
            _ => throw new ArgumentException(site.Key),
        };
    }

    /// <summary>Links every path except "/no-link" to a made-up editor URL.</summary>
    private sealed class FakeEditLinks : IContentEditLinks
    {
        public string? EditUrlFor(string path) => path == "/no-link" ? null : "/edit" + path;
    }

    /// <param name="fail">Every call throws.</param>
    /// <param name="failPrevious">Only the comparison window (US-1145) throws.</param>
    /// <param name="error">What is thrown; a network error naming the Matomo host when null.</param>
    private sealed class FakeAnalyticsProvider(bool fail = false, bool failPrevious = false, Exception? error = null) : IAnalyticsProvider
    {
        private Exception Failure() => error ?? new HttpRequestException("Connection refused (matomo.internal:8080)");

        public ReportPeriod? LastPeriod { get; private set; }
        public int? LastCount { get; private set; }
        public string? LastUrl { get; private set; }

        public Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
        {
            if (window == PeriodWindow.Previous)
            {
                if (fail || failPrevious) throw Failure();
                return Task.FromResult(url == "/no-data/"
                    ? null
                    : new PageAnalytics("/about/", PageViews: 100, Visits: 80, BounceRate: 40, AvgTimeOnPageSeconds: 50, ExitRate: 45));
            }
            (LastUrl, LastPeriod) = (url, period);
            if (fail) throw Failure();
            return Task.FromResult(url is "/no-data/" or "/folded/" // "/folded/": no range row now, but rows before
                ? null
                : new PageAnalytics("/about/", PageViews: 120, Visits: 90, BounceRate: 35, AvgTimeOnPageSeconds: 64, ExitRate: 41.5));
        }

        public Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
        {
            if (window == PeriodWindow.Previous)
            {
                if (fail || failPrevious) throw Failure();
                return Task.FromResult(new SiteSummary(
                    Visits: 8, PageViews: 24, UniqueVisitors: 7,
                    BounceRate: 30, AvgTimeOnSiteSeconds: 100, GoalsConverted: 1));
            }
            LastPeriod = period;
            if (fail) throw Failure();
            return Task.FromResult(new SiteSummary(
                Visits: 10, PageViews: 30, UniqueVisitors: 8,
                BounceRate: 25.5, AvgTimeOnSiteSeconds: 120, GoalsConverted: 2));
        }

        public Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count)
        {
            (LastPeriod, LastCount) = (period, count);
            if (fail) throw Failure();
            return Task.FromResult<IReadOnlyList<PageTrafficSummary>>(
                [new PageTrafficSummary("/home", PageViews: 300, UniqueVisitors: 150, BounceRate: 25.0)]);
        }

        public Task<int> GetLiveVisitorCount()
        {
            if (fail) throw Failure();
            return Task.FromResult(36);
        }

        /// <summary>The site's clock (US-1353); UTC now unless a test sets it.</summary>
        public DateTime SiteNow { get; init; } = DateTime.UtcNow;

        public Task<DateTime> GetSiteNow() => Task.FromResult(SiteNow);

        public IReadOnlyList<PageAnalytics> CurrentPages { get; init; } = [];
        public IReadOnlyList<PageAnalytics> PreviousPages { get; init; } = [];
        public GoalsReport Goals { get; init; } = new(12, 2.5, 980.5,
            [new GoalConversions("ecommerceOrder", "Ecommerce orders", 8, 1.7, 980.5), new GoalConversions("1", "Contact form", 4, 0.8, 0)], true);
        public GoalsReport PreviousGoals { get; init; } = new(10, 2.1, 900, [new GoalConversions("ecommerceOrder", "Ecommerce orders", 10, 2.1, 900)], true);

        public Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
        {
            if (window == PeriodWindow.Previous)
            {
                if (fail || failPrevious) throw Failure();
                return Task.FromResult(PreviousGoals);
            }
            (LastUrl, LastPeriod) = (null, period);
            if (fail) throw Failure();
            return Task.FromResult(Goals);
        }

        public Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
        {
            if (window == PeriodWindow.Previous)
            {
                if (fail || failPrevious) throw Failure();
                return Task.FromResult(GoalsReport.None);
            }
            (LastUrl, LastPeriod) = (url, period);
            if (fail) throw Failure();
            return Task.FromResult(Goals with { Conversions = 2, Goals = [new GoalConversions("1", "Contact form", 2, 20, 0)] });
        }

        /// <summary>Twelve rows: "Form" / "Submit" is the twelfth, below the top ten.</summary>
        public EventsReport Events { get; init; } = new(1200,
            [
                .. Enumerable.Range(1, 11).Select(i => new EventCount("UI", $"Click {i}", 200 - i, 100 - i, 0)),
                new EventCount("Form", "Submit", 40, 38, 0),
            ],
            [new EventNameCount("FAQ", 300), new EventNameCount("Contact", 40)]);
        public EventsReport PreviousEvents { get; init; } = new(900, [new EventCount("UI", "Click 1", 150, 80, 0), new EventCount("Form", "Submit", 30, 29, 0)], []);
        public int? LastEventTop { get; private set; }

        public Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10)
        {
            if (window == PeriodWindow.Previous)
            {
                if (fail || failPrevious) throw Failure();
                return Task.FromResult(PreviousEvents);
            }
            (LastUrl, LastPeriod, LastEventTop) = (null, period, top);
            if (fail) throw Failure();
            return Task.FromResult(Events);
        }

        public SiteSearchReport Search { get; init; } = new(true, 500,
            [new SearchKeyword("pricing", 120, 30), new SearchKeyword("contact", 80, 45.5)], 25, [new SearchKeyword("refund", 25, 60)],
            [new PageAfterSearch("Pricing", 70)]);
        public SiteSearchReport PreviousSearch { get; init; } = new(true, 400, [], 40, [], []);

        public PageFlow? Flow { get; init; } = new(10, 4, 2, 1,
            [new FlowStep("/home/", 3), new FlowStep("Others", 1)], [new FlowEntrySource(TrafficChannel.Search, 3), new FlowEntrySource(TrafficChannel.Direct, 1)],
            [new FlowStep("pricing", 1)], [new FlowStep("/contact/", 2)], [], [new FlowStep("example.org", 1)], [new FlowStep("/files/brochure.pdf", 1)]);

        public AudienceReport Audience { get; init; } = new(200,
            [new DimensionVisits("Desktop", 150), new DimensionVisits("Smartphone", 50)], [new DimensionVisits("Chrome", 120)], [new DimensionVisits("Windows", 90)],
            [new CountryVisits("se", "Sweden", 100), new CountryVisits("xx", "Unknown", 3)], [new DimensionVisits("Stockholm, Sweden", 60)]);

        public Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5)
        {
            (LastUrl, LastPeriod) = (null, period);
            if (fail) throw Failure();
            return Task.FromResult(Audience);
        }

        public Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5)
        {
            (LastUrl, LastPeriod) = (url, period);
            if (fail) throw Failure();
            return Task.FromResult(new AudienceReport(4, [new DimensionVisits("Desktop", 3), new DimensionVisits("Smartphone", 1)], [], [], [], []));
        }

        public Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5)
        {
            (LastUrl, LastPeriod) = (url, period);
            if (fail) throw Failure();
            return Task.FromResult(Flow);
        }

        public int? LastPreviousSearchTop { get; private set; }

        public Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10)
        {
            if (window == PeriodWindow.Previous)
            {
                LastPreviousSearchTop = top;
                if (fail || failPrevious) throw Failure();
                return Task.FromResult(PreviousSearch);
            }
            (LastUrl, LastPeriod) = (null, period);
            if (fail) throw Failure();
            return Task.FromResult(Search);
        }

        public Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10)
        {
            if (window == PeriodWindow.Previous)
            {
                if (fail || failPrevious) throw Failure();
                return Task.FromResult(EventsReport.None);
            }
            (LastUrl, LastPeriod, LastEventTop) = (url, period, top);
            if (fail) throw Failure();
            return Task.FromResult(new EventsReport(3, [new EventCount("Form", "Submit", 3, 3, 0)], [new EventNameCount("Contact", 3)]));
        }

        /// <summary>The count asked for per window (null: every page).</summary>
        public Dictionary<PeriodWindow, int?> PagesCounts { get; } = [];

        public Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null)
        {
            lock (PagesCounts) PagesCounts[window] = count;
            if (window == PeriodWindow.Previous)
            {
                if (fail || failPrevious) throw Failure();
                return Task.FromResult(PreviousPages);
            }
            LastPeriod = period;
            if (fail) throw Failure();
            return Task.FromResult(CurrentPages);
        }

        public Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period)
        {
            (LastUrl, LastPeriod) = (null, period);
            if (fail) throw Failure();
            return Task.FromResult(new VisitsOverTime(TimeInterval.Hour,
            [
                new VisitsPoint(new DateTime(2026, 11, 5, 0, 0, 0), Visits: 82, PageViews: 350),
                new VisitsPoint(new DateTime(2026, 11, 5, 1, 0, 0), Visits: 80, PageViews: 358),
            ]));
        }

        /// <summary>Day-by-day visits per path for <see cref="GetPageVisitsOverTime"/>; 4 when not listed.</summary>
        public Dictionary<string, int> DailyVisits { get; init; } = [];

        public Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period)
        {
            (LastUrl, LastPeriod) = (url, period);
            if (fail) throw Failure();
            return Task.FromResult(new VisitsOverTime(TimeInterval.Day,
                [new VisitsPoint(new DateTime(2026, 11, 3), Visits: DailyVisits.GetValueOrDefault(url, 4), PageViews: 5)]));
        }

        /// <summary>What <see cref="GetSiteTrafficSources"/> answers; the default below when null.</summary>
        public TrafficSources? SiteSources { get; set; }

        public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5)
        {
            (LastUrl, LastPeriod) = (null, period);
            if (fail) throw Failure();
            if (SiteSources is not null) return Task.FromResult(SiteSources);
            return Task.FromResult(new TrafficSources(
                [new ChannelVisits(TrafficChannel.Search, 60), new ChannelVisits(TrafficChannel.Direct, 30), new ChannelVisits(TrafficChannel.Campaigns, 0), new ChannelVisits(TrafficChannel.Other, 10)],
                [new ReferrerVisits("medium.com", 20)],
                [new ReferrerVisits("autumn-sale", 5)],
                [new ReferrerVisits("ChatGPT", 3)]));
        }

        public Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5)
        {
            (LastUrl, LastPeriod) = (url, period);
            if (fail) throw Failure();
            return Task.FromResult(TrafficSources.Empty);
        }
    }

    private static string Json(IActionResult result) =>
        JsonSerializer.Serialize(Assert.IsAssignableFrom<ObjectResult>(result).Value);

    [Fact]
    public async Task GetAnalytics_returns_site_summary_json_for_requested_period()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetAnalytics(AnalyticsPeriod.Last7Days);

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal(AnalyticsPeriod.Last7Days, provider.LastPeriod);
        Assert.Equal(
            """{"visits":10,"pageViews":30,"uniqueVisitors":8,"bounceRate":25.5,"avgTimeOnSiteSeconds":120,"goalsConverted":2,"previous":{"visits":8,"pageViews":24,"uniqueVisitors":7,"bounceRate":30,"avgTimeOnSiteSeconds":100,"goalsConverted":1}}""",
            Json(result));
    }

    [Fact]
    public async Task GetAnalytics_still_returns_the_period_when_the_comparison_fails()
    {
        var result = await new TestController(new FakeAnalyticsProvider(failPrevious: true)).GetAnalytics(AnalyticsPeriod.Last7Days);

        Assert.IsType<OkObjectResult>(result);
        Assert.EndsWith(""","goalsConverted":2,"previous":null}""", Json(result));
    }

    [Theory]
    [InlineData(-1, 1)]
    [InlineData(0, 1)]
    [InlineData(100, 100)]
    [InlineData(int.MaxValue, 100)]
    public async Task GetTopPages_clamps_count_to_1_to_100(int count, int asked)
    {
        // US-1347 (review S2): -1 meant every row in Matomo, and a huge count overflowed count * 3 + 10.
        var provider = new FakeAnalyticsProvider();

        await new TestController(provider).GetTopPages(AnalyticsPeriod.Last30Days, count);

        Assert.Equal(asked, provider.LastCount);
    }

    [Fact]
    public async Task GetTopPages_returns_page_list_json_for_requested_period_and_count()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetTopPages(AnalyticsPeriod.ThisMonth, 5);

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal(AnalyticsPeriod.ThisMonth, provider.LastPeriod);
        Assert.Equal(5, provider.LastCount);
        Assert.Equal(
            """[{"url":"/home","pageViews":300,"uniqueVisitors":150,"bounceRate":25}]""",
            Json(result));
    }

    [Fact]
    public async Task GetAnalytics_returns_503_when_provider_throws()
    {
        var result = await new TestController(new FakeAnalyticsProvider(fail: true)).GetAnalytics();

        Assert.Equal(503, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.Equal("""{"error":"Analytics unavailable","detail":"The analytics service could not be reached or gave an unexpected answer. The site log has the details."}""", Json(result));
    }

    /// <summary>A factory whose settings are missing (US-1222).</summary>
    private sealed class UnconfiguredSites : IAnalyticsProviderFactory
    {
        public IReadOnlyList<string> SetupProblems { get; } = ["ContentIntelligence:Matomo:BaseUrl is missing."];
        public IReadOnlyList<AnalyticsSite> Sites { get; } = [new("default", "Default")];
        public IAnalyticsProvider For(AnalyticsSite site) => new NotConfiguredAnalyticsProvider(SetupProblems);
    }

    private sealed class FixedWarnings(params string[] warnings) : IAnalyticsSetupWarnings
    {
        public int Calls { get; private set; }
        public Task<IReadOnlyList<string>> GetWarningsAsync(CancellationToken cancellationToken = default)
        {
            Calls++;
            return Task.FromResult<IReadOnlyList<string>>(warnings);
        }
    }

    /// <summary>Keeps every log entry (US-1349).</summary>
    private sealed class CapturingLoggerFactory : Microsoft.Extensions.Logging.ILoggerFactory, Microsoft.Extensions.Logging.ILogger
    {
        public List<(Microsoft.Extensions.Logging.LogLevel Level, string Message, Exception? Exception)> Entries { get; } = [];
        public Microsoft.Extensions.Logging.ILogger CreateLogger(string categoryName) => this;
        public void AddProvider(Microsoft.Extensions.Logging.ILoggerProvider provider) { }
        public void Dispose() { }
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(Microsoft.Extensions.Logging.LogLevel logLevel) => true;
        public void Log<TState>(Microsoft.Extensions.Logging.LogLevel logLevel, Microsoft.Extensions.Logging.EventId eventId, TState state,
            Exception? exception, Func<TState, Exception?, string> formatter) => Entries.Add((logLevel, formatter(state, exception), exception));
    }

    private static TestController WithLogging(TestController controller, CapturingLoggerFactory logs)
    {
        var services = new Microsoft.Extensions.DependencyInjection.ServiceCollection();
        Microsoft.Extensions.DependencyInjection.ServiceCollectionServiceExtensions.AddSingleton<Microsoft.Extensions.Logging.ILoggerFactory>(services, logs);
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new Microsoft.AspNetCore.Http.DefaultHttpContext
            {
                RequestServices = Microsoft.Extensions.DependencyInjection.ServiceCollectionContainerBuilderExtensions.BuildServiceProvider(services),
            },
        };
        return controller;
    }

    [Fact]
    public async Task A_network_error_is_logged_but_the_browser_gets_a_generic_text()
    {
        var logs = new CapturingLoggerFactory();

        var result = await WithLogging(new TestController(new FakeAnalyticsProvider(fail: true)), logs).GetAnalytics();

        Assert.Equal(503, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.DoesNotContain("matomo.internal", Json(result));
        Assert.Contains("The site log has the details.", Json(result));
        var entry = Assert.Single(logs.Entries);
        Assert.Equal(Microsoft.Extensions.Logging.LogLevel.Warning, entry.Level);
        Assert.Contains("matomo.internal:8080", Assert.IsType<HttpRequestException>(entry.Exception).Message);
    }

    [Fact]
    public async Task The_analytics_service_s_own_error_message_reaches_the_browser()
    {
        var logs = new CapturingLoggerFactory();
        var provider = new FakeAnalyticsProvider(fail: true, error: new AnalyticsProviderException("Matomo API error: token_auth is invalid."));

        var result = await WithLogging(new TestController(provider), logs).GetAnalytics();

        Assert.Equal(503, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.Equal("""{"error":"Analytics unavailable","detail":"Matomo API error: token_auth is invalid."}""", Json(result));
        Assert.Single(logs.Entries);
    }

    [Fact]
    public async Task Matomos_time_limit_has_its_own_code_and_says_what_to_try()
    {
        var logs = new CapturingLoggerFactory();
        var provider = new FakeAnalyticsProvider(fail: true, error: new AnalyticsTimeLimitException());

        var result = await WithLogging(new TestController(provider), logs).GetAnalytics();

        Assert.Equal(503, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.Equal(
            """{"error":"Analytics unavailable","code":"matomoTimeLimit","detail":"Matomo took too long to build this report. Try a shorter period, or ask your Matomo administrator to process reports by cron."}""",
            Json(result));
        Assert.Empty(logs.Entries); // the provider has logged the report and period
    }

    [Fact]
    public async Task Settings_that_are_not_configured_still_list_their_problems()
    {
        var provider = new FakeAnalyticsProvider(fail: true, error: new AnalyticsNotConfiguredException(["ContentIntelligence:Matomo:BaseUrl is missing."]));

        var result = await new TestController(provider).GetAnalytics();

        Assert.Equal("""{"error":"Analytics is not configured","notConfigured":true,"problems":["ContentIntelligence:Matomo:BaseUrl is missing."]}""", Json(result));
    }

    private static TestController WithServices(TestController controller, IAnalyticsSetupWarnings? warnings)
    {
        var services = new Microsoft.Extensions.DependencyInjection.ServiceCollection();
        if (warnings is not null)
            Microsoft.Extensions.DependencyInjection.ServiceCollectionServiceExtensions.AddSingleton(services, warnings);
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new Microsoft.AspNetCore.Http.DefaultHttpContext
            {
                RequestServices = Microsoft.Extensions.DependencyInjection.ServiceCollectionContainerBuilderExtensions.BuildServiceProvider(services),
            },
        };
        return controller;
    }

    [Fact]
    public async Task GetSetup_says_configured_when_there_are_no_problems()
    {
        var result = await WithServices(new TestController(new FakeAnalyticsProvider(), sites: new FakeSites()), null).GetSetup();

        Assert.Equal("""{"configured":true,"problems":[],"warnings":[]}""", Json(result));
    }

    [Fact]
    public async Task GetSetup_includes_setup_warnings_such_as_an_over_privileged_token()
    {
        var warnings = new FixedWarnings("The Matomo token for m.test has admin access to site 5.");
        var result = await WithServices(new TestController(new FakeAnalyticsProvider(), sites: new FakeSites()), warnings).GetSetup();

        Assert.Equal("""{"configured":true,"problems":[],"warnings":["The Matomo token for m.test has admin access to site 5."]}""", Json(result));
    }

    [Fact]
    public async Task GetSetup_lists_the_settings_to_fix_when_not_configured_and_asks_for_no_warnings()
    {
        var sites = new UnconfiguredSites();
        var warnings = new FixedWarnings("never shown");
        var result = await WithServices(new TestController(sites.For(sites.Sites[0]), sites: sites), warnings).GetSetup();

        Assert.Equal("""{"configured":false,"problems":["ContentIntelligence:Matomo:BaseUrl is missing."],"warnings":[]}""", Json(result));
        Assert.Equal(0, warnings.Calls);
    }

    [Fact]
    public async Task A_data_endpoint_answers_not_configured_with_the_problems_instead_of_a_bare_error()
    {
        var sites = new UnconfiguredSites();
        var controller = new TestController(sites.For(sites.Sites[0]), sites: sites);

        foreach (var result in new[] { await controller.GetAnalytics(), await controller.GetLive(), await controller.GetPage("/about/") })
        {
            Assert.Equal(503, Assert.IsType<ObjectResult>(result).StatusCode);
            Assert.Equal(
                """{"error":"Analytics is not configured","notConfigured":true,"problems":["ContentIntelligence:Matomo:BaseUrl is missing."]}""",
                Json(result));
        }
    }

    [Fact]
    public async Task GetTopPages_returns_503_when_provider_throws()
    {
        var result = await new TestController(new FakeAnalyticsProvider(fail: true)).GetTopPages();

        Assert.Equal(503, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.Equal("""{"error":"Analytics unavailable","detail":"The analytics service could not be reached or gave an unexpected answer. The site log has the details."}""", Json(result));
    }

    [Theory]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetAnalytics), "analytics")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetTopPages), "top-pages")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetLive), "live")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetPage), "page")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetVisitsOverTime), "visits-over-time")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetSources), "sources")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetAttention), "attention")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetSites), "sites")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetGoals), "goals")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetEvents), "events")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetSiteSearch), "site-search")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetPageFlow), "page-flow")]
    [InlineData(nameof(ContentIntelligenceApiControllerBase.GetAudience), "audience")]
    public void Action_routes_are_inherited_by_cms_subclasses(string action, string expectedTemplate)
    {
        var method = typeof(TestController).GetMethod(action)!;

        Assert.Equal(expectedTemplate, method.GetCustomAttribute<HttpGetAttribute>()!.Template);
        Assert.NotNull(typeof(TestController).GetCustomAttribute<ApiControllerAttribute>(inherit: true));
    }

    [Fact]
    public async Task GetPage_returns_page_figures_json_for_requested_url_and_period()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetPage("https://www.example.test/about/", AnalyticsPeriod.Last30Days);

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal(("https://www.example.test/about/", AnalyticsPeriod.Last30Days), (provider.LastUrl, provider.LastPeriod));
        Assert.Equal(
            """{"url":"/about/","hasData":true,"pageViews":120,"visits":90,"bounceRate":35,"avgTimeOnPageSeconds":64,"exitRate":41.5,"previous":{"pageViews":100,"visits":80,"bounceRate":40,"avgTimeOnPageSeconds":50,"exitRate":45},"status":{"level":"healthy","reasons":[{"code":"visits-steady","level":"healthy","text":"Visits steady vs the previous 30 days (\u002B13%)."}]}}""",
            Json(result));
    }

    [Fact]
    public async Task GetPage_reports_hasData_false_when_the_provider_has_nothing_for_the_page()
    {
        var result = await new TestController(new FakeAnalyticsProvider()).GetPage("/no-data/");

        Assert.Equal(
            """{"url":"/no-data/","hasData":false,"pageViews":0,"visits":0,"bounceRate":0,"avgTimeOnPageSeconds":0,"exitRate":0,"previous":null,"status":{"level":"notEnoughData","reasons":[{"code":"no-visits","level":"notEnoughData","text":"No visits in this period."}]}}""",
            Json(result));
    }

    [Fact]
    public async Task GetPage_still_returns_the_page_when_the_comparison_fails()
    {
        var result = await new TestController(new FakeAnalyticsProvider(failPrevious: true)).GetPage("/about/", AnalyticsPeriod.Yesterday);

        Assert.IsType<OkObjectResult>(result);
        Assert.Contains(""","exitRate":41.5,"previous":null,""", Json(result));
        // Without the earlier window there is no trend to judge, and the status says so.
        Assert.EndsWith(""""
            "status":{"level":"healthy","reasons":[{"code":"no-comparison","level":"healthy","text":"No comparison: no figures for the day before."}]}}
            """", Json(result));
    }

    // US-1353 (review C2): 09:36 on Dec 14 in the site's own time zone.
    private static readonly DateTime SiteMorning = new(2026, 12, 14, 9, 36, 0);

    [Fact]
    public async Task GetPage_today_has_no_visits_comparison_until_the_day_is_over()
    {
        var result = await new TestController(new FakeAnalyticsProvider { SiteNow = SiteMorning }).GetPage("/about/", AnalyticsPeriod.Today);

        Assert.Contains("""{"code":"no-comparison","level":"healthy","text":"No comparison yet: today isn\u0027t over."}""", Json(result));
    }

    [Fact]
    public async Task GetPage_a_range_ending_today_compares_with_the_part_of_the_earlier_window_it_has_had()
    {
        // 9 full days and 0.4 of today, out of 10: the earlier 80 visits count as 75.2, so 90 is up 20%.
        var result = await new TestController(new FakeAnalyticsProvider { SiteNow = SiteMorning })
            .GetPage("/about/", AnalyticsPeriod.Today, new DateOnly(2026, 12, 5), new DateOnly(2026, 12, 14));

        Assert.Contains("""{"code":"visits-up","level":"healthy","text":"Visits up 20% vs the previous 10 days, allowing for today not being over."}""", Json(result));
    }

    [Fact]
    public async Task GetPage_a_range_that_ended_before_today_compares_with_the_whole_earlier_window()
    {
        var result = await new TestController(new FakeAnalyticsProvider { SiteNow = SiteMorning })
            .GetPage("/about/", AnalyticsPeriod.Today, new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 10));

        Assert.Contains("""{"code":"visits-steady","level":"healthy","text":"Visits steady vs the previous 10 days (\u002B13%)."}""", Json(result));
    }

    [Theory]
    [InlineData(AnalyticsPeriod.LastWeek, "the week before")]
    [InlineData(AnalyticsPeriod.LastMonth, "the month before")]
    public async Task GetPage_last_week_and_last_month_are_finished_periods(AnalyticsPeriod period, string window)
    {
        // US-1381: compared with the whole earlier week or month, with no allowance for today.
        var result = await new TestController(new FakeAnalyticsProvider { SiteNow = SiteMorning }).GetPage("/about/", period);

        Assert.Contains($$"""{"code":"visits-steady","level":"healthy","text":"Visits steady vs {{window}} (\u002B13%)."}""", Json(result));
    }

    [Fact]
    public void Page_status_levels_are_camel_case_for_the_client()
    {
        Assert.Equal("needsAttention", System.Text.Json.JsonNamingPolicy.CamelCase.ConvertName(nameof(PageStatusLevel.NeedsAttention)));
    }

    [Theory]
    [InlineData(null)]
    [InlineData(" ")]
    public async Task GetPage_returns_400_without_a_url(string? url)
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetPage(url);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Null(provider.LastUrl);
    }

    [Fact]
    public async Task GetPage_returns_400_for_urls_over_2048_characters()
    {
        var result = await new TestController(new FakeAnalyticsProvider()).GetPage("/" + new string('a', 2048));

        Assert.IsType<BadRequestObjectResult>(result);
    }

    [Fact]
    public async Task GetPage_returns_503_when_provider_throws()
    {
        var result = await new TestController(new FakeAnalyticsProvider(fail: true)).GetPage("/about/");

        Assert.Equal(503, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.Equal("""{"error":"Analytics unavailable","detail":"The analytics service could not be reached or gave an unexpected answer. The site log has the details."}""", Json(result));
    }

    [Fact]
    public async Task GetLive_returns_live_visitor_count_json()
    {
        var result = await new TestController(new FakeAnalyticsProvider()).GetLive();

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal("""{"visitors":36,"lastMinutes":30}""", Json(result));
    }

    [Fact]
    public async Task GetLive_returns_503_when_provider_throws()
    {
        var result = await new TestController(new FakeAnalyticsProvider(fail: true)).GetLive();

        Assert.Equal(503, Assert.IsType<ObjectResult>(result).StatusCode);
        Assert.Equal("""{"error":"Analytics unavailable","detail":"The analytics service could not be reached or gave an unexpected answer. The site log has the details."}""", Json(result));
    }

    [Fact]
    public void GetLive_is_never_cached()
    {
        var cache = typeof(TestController).GetMethod(nameof(ContentIntelligenceApiControllerBase.GetLive))!
            .GetCustomAttribute<ResponseCacheAttribute>();

        Assert.NotNull(cache);
        Assert.True(cache.NoStore);
        Assert.Equal(ResponseCacheLocation.None, cache.Location);
    }

    [Fact]
    public async Task GetVisitsOverTime_returns_the_sites_hourly_points()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetVisitsOverTime(url: null, AnalyticsPeriod.Today);

        Assert.IsType<OkObjectResult>(result);
        Assert.Null(provider.LastUrl);
        Assert.Equal(
            """{"interval":"hour","points":[{"start":"2026-11-05T00:00","visits":82,"pageViews":350},{"start":"2026-11-05T01:00","visits":80,"pageViews":358}]}""",
            Json(result));
    }

    [Fact]
    public async Task GetVisitsOverTime_with_a_url_returns_the_pages_daily_points()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetVisitsOverTime("/about/", AnalyticsPeriod.Last7Days);

        Assert.Equal(("/about/", AnalyticsPeriod.Last7Days), (provider.LastUrl, provider.LastPeriod));
        Assert.Equal("""{"interval":"day","points":[{"start":"2026-11-03T00:00","visits":4,"pageViews":5}]}""", Json(result));
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    public async Task GetVisitsOverTime_rejects_an_empty_url(string url)
    {
        var result = await new TestController(new FakeAnalyticsProvider()).GetVisitsOverTime(url, AnalyticsPeriod.Last7Days);

        Assert.IsType<BadRequestObjectResult>(result);
    }

    [Fact]
    public async Task GetVisitsOverTime_returns_503_when_provider_throws()
    {
        var result = await new TestController(new FakeAnalyticsProvider(fail: true)).GetVisitsOverTime(url: null);

        Assert.Equal(503, Assert.IsAssignableFrom<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task GetSources_returns_channels_with_their_share_and_the_top_referrers()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetSources(url: null, AnalyticsPeriod.Last30Days);

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal((null, AnalyticsPeriod.Last30Days), (provider.LastUrl, provider.LastPeriod));
        Assert.Equal(
            """{"totalVisits":100,"channels":[{"channel":"search","visits":60,"share":60},{"channel":"direct","visits":30,"share":30},{"channel":"campaigns","visits":0,"share":0},{"channel":"other","visits":10,"share":10}],"websites":[{"name":"medium.com","visits":20}],"campaigns":[{"name":"autumn-sale","visits":5}],"aiAssistants":[{"name":"ChatGPT","visits":3}],"aiAssistantsAvailable":true}""",
            Json(result));
    }

    [Fact]
    public async Task GetSources_with_a_url_returns_the_pages_sources_and_zero_shares_when_nothing_landed()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetSources("/about/", AnalyticsPeriod.Last7Days);

        Assert.Equal(("/about/", AnalyticsPeriod.Last7Days), (provider.LastUrl, provider.LastPeriod));
        Assert.Equal(
            """{"totalVisits":0,"channels":[{"channel":"search","visits":0,"share":0},{"channel":"direct","visits":0,"share":0},{"channel":"websites","visits":0,"share":0},{"channel":"social","visits":0,"share":0},{"channel":"aiassistants","visits":0,"share":0},{"channel":"campaigns","visits":0,"share":0}],"websites":[],"campaigns":[],"aiAssistants":[],"aiAssistantsAvailable":true}""",
            Json(result));
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    public async Task GetSources_rejects_an_empty_url(string url)
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetSources(url, AnalyticsPeriod.Last7Days);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Null(provider.LastPeriod);
    }

    [Fact]
    public async Task GetSources_returns_503_when_provider_throws()
    {
        var result = await new TestController(new FakeAnalyticsProvider(fail: true)).GetSources(url: null);

        Assert.Equal(503, Assert.IsAssignableFrom<ObjectResult>(result).StatusCode);
        Assert.Equal("""{"error":"Analytics unavailable","detail":"The analytics service could not be reached or gave an unexpected answer. The site log has the details."}""", Json(result));
    }

    private static PageAnalytics Page(string path, int visits, double bounce = 30) =>
        new(path, PageViews: visits, Visits: visits, BounceRate: bounce, AvgTimeOnPageSeconds: 60, ExitRate: 30);

    [Fact]
    public async Task GetAttention_judges_this_and_the_earlier_windows_pages_and_returns_the_flagged_ones_worst_first()
    {
        var provider = new FakeAnalyticsProvider
        {
            CurrentPages = [Page("/a", 100), Page("/b", 100), Page("/c", 100, bounce: 40), Page("/e", 5)],
            PreviousPages = [Page("/a", 200), Page("/b", 115), Page("/c", 100), Page("/d", 80)],
            DailyVisits = { ["/d"] = 0 },
        };

        var result = await new TestController(provider, new FakeEditLinks()).GetAttention(AnalyticsPeriod.Last30Days);

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal(AnalyticsPeriod.Last30Days, provider.LastPeriod);
        Assert.Equal(new Dictionary<PeriodWindow, int?> { [PeriodWindow.Current] = null, [PeriodWindow.Previous] = 50 }, provider.PagesCounts);
        // /a halved and /d lost all its visits (NeedsAttention, most visits first); /c bounces 14.5 points
        // above the site's 25.5% (Watch). /b is steady and /e has too few visits: not listed, but covered.
        Assert.Equal(
            """{"covered":5,"leftOut":0,"pages":[""" +
            """{"url":"/a","visits":100,"previousVisits":200,"editUrl":"/edit/a","status":{"level":"needsAttention","reasons":[{"code":"visits-down","level":"needsAttention","text":"Visits down 50% vs the previous 30 days."}]}},""" +
            """{"url":"/d","visits":0,"previousVisits":80,"editUrl":"/edit/d","status":{"level":"needsAttention","reasons":[{"code":"visits-down","level":"needsAttention","text":"Visits down 100% vs the previous 30 days."}]}},""" +
            """{"url":"/c","visits":100,"previousVisits":100,"editUrl":"/edit/c","status":{"level":"watch","reasons":[{"code":"bounce-rate","level":"watch","text":"Bounce rate 40% is 14.5 points above the site\u0027s 25.5%."},{"code":"visits-steady","level":"healthy","text":"Visits steady vs the previous 30 days (\u002B0%)."}]}}""" +
            "]}",
            Json(result));
    }

    [Fact]
    public async Task GetAttention_has_no_edit_link_where_the_cms_cant_resolve_the_page()
    {
        var provider = new FakeAnalyticsProvider { CurrentPages = [Page("/no-link", 10)], PreviousPages = [Page("/no-link", 100)] };

        Assert.Contains("\"editUrl\":null", Json(await new TestController(provider, new FakeEditLinks()).GetAttention(AnalyticsPeriod.Last30Days)));
        Assert.Contains("\"editUrl\":null", Json(await new TestController(provider).GetAttention(AnalyticsPeriod.Last30Days)));
    }

    [Theory]
    [InlineData(null, 50)]
    [InlineData(10, 10)]
    [InlineData(0, 1)]
    [InlineData(1000, 200)]
    public async Task GetAttention_judges_a_capped_number_of_pages(int? count, int expected)
    {
        var provider = new FakeAnalyticsProvider();

        await new TestController(provider).GetAttention(AnalyticsPeriod.Last7Days, count);

        Assert.Equal(expected, provider.PagesCounts[PeriodWindow.Previous]);
    }

    [Fact]
    public async Task GetAttention_judges_an_earlier_top_page_on_its_real_visits_even_when_it_slipped_down_the_list()
    {
        // count=2: this period's top 2 are /a and /b; /x was the earlier window's top page and is now 3rd.
        var provider = new FakeAnalyticsProvider
        {
            CurrentPages = [Page("/a", 100), Page("/b", 90), Page("/x", 50)],
            PreviousPages = [Page("/x", 100), Page("/a", 100)],
        };

        var json = Json(await new TestController(provider).GetAttention(AnalyticsPeriod.Last30Days, count: 2));

        Assert.StartsWith("""{"covered":3,"leftOut":0,"pages":[{"url":"/x","visits":50,"previousVisits":100,""", json);
        Assert.Contains("Visits down 50% vs the previous 30 days.", json);
    }

    [Fact]
    public async Task GetAttention_still_judges_this_periods_pages_when_the_earlier_window_fails()
    {
        var provider = new FakeAnalyticsProvider(failPrevious: true) { CurrentPages = [Page("/a", 100, bounce: 60)] };

        var result = await new TestController(provider).GetAttention(AnalyticsPeriod.Last7Days);

        Assert.IsType<OkObjectResult>(result);
        Assert.StartsWith("""{"covered":1,"leftOut":0,"pages":[{"url":"/a","visits":100,"previousVisits":null""", Json(result));
    }

    [Fact]
    public async Task GetAttention_returns_503_when_provider_throws()
    {
        var result = await new TestController(new FakeAnalyticsProvider(fail: true)).GetAttention();

        Assert.Equal(503, Assert.IsAssignableFrom<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task GetAttention_uses_day_by_day_visits_for_an_earlier_top_page_this_periods_report_folded_away()
    {
        // Matomo's range report has no row for /folded (folded into "Others"), but its days add up to 6 visits.
        var provider = new FakeAnalyticsProvider
        {
            CurrentPages = [Page("/a", 100)],
            PreviousPages = [Page("/a", 100), Page("/folded", 40, bounce: 99)],
            DailyVisits = { ["/folded"] = 6 },
        };

        var json = Json(await new TestController(provider).GetAttention(AnalyticsPeriod.Last30Days));

        Assert.Contains("""{"url":"/folded","visits":6,"previousVisits":40,""", json);
        Assert.Contains("Visits down 85% vs the previous 30 days.", json);
        Assert.DoesNotContain("bounce-rate", json); // day-by-day figures have no rates to judge
    }

    [Fact]
    public async Task GetPage_status_uses_day_by_day_visits_when_the_range_report_has_no_row_for_the_page()
    {
        var provider = new FakeAnalyticsProvider { DailyVisits = { ["/folded/"] = 6 } };

        var json = Json(await new TestController(provider).GetPage("/folded/", AnalyticsPeriod.Last30Days));

        // The figures stay as Matomo's range report has them (no data); only the status uses the days.
        Assert.Contains("\"hasData\":false", json);
        Assert.Contains("\"level\":\"needsAttention\"", json);
        Assert.Contains("Visits down 93% vs the previous 30 days.", json); // 6 day-by-day visits vs 80
    }

    [Fact]
    public async Task A_custom_range_replaces_the_preset_on_every_period_aware_endpoint()
    {
        var provider = new FakeAnalyticsProvider();
        var controller = new TestController(provider);
        var (from, to) = (new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 14));
        var expected = ReportPeriod.Custom(from, to);

        await controller.GetAnalytics(AnalyticsPeriod.Today, from, to);
        Assert.Equal(expected, provider.LastPeriod);
        await controller.GetTopPages(AnalyticsPeriod.Today, 10, from, to);
        Assert.Equal(expected, provider.LastPeriod);
        await controller.GetPage("/about/", AnalyticsPeriod.Today, from, to);
        Assert.Equal(expected, provider.LastPeriod);
        await controller.GetVisitsOverTime(null, AnalyticsPeriod.Today, from, to);
        Assert.Equal(expected, provider.LastPeriod);
        await controller.GetSources(null, AnalyticsPeriod.Today, from, to);
        Assert.Equal(expected, provider.LastPeriod);
        await controller.GetAttention(AnalyticsPeriod.Today, null, from, to);
        Assert.Equal(expected, provider.LastPeriod);
    }

    [Fact]
    public async Task A_custom_ranges_page_status_names_the_days_before()
    {
        var json = Json(await new TestController(new FakeAnalyticsProvider())
            .GetPage("/about/", AnalyticsPeriod.Today, new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 14)));

        Assert.Contains("vs the previous 14 days", json);
    }

    public static TheoryData<DateOnly?, DateOnly?, string> InvalidRanges()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        return new()
        {
            { new DateOnly(2026, 11, 1), null, "from and to must be given together (yyyy-MM-dd)" },
            { null, new DateOnly(2026, 11, 1), "from and to must be given together (yyyy-MM-dd)" },
            { new DateOnly(2026, 11, 30), new DateOnly(2026, 11, 1), "from must not be after to" },
            { today, today.AddDays(2), "to must not be in the future" },
            { new DateOnly(2025, 1, 1), new DateOnly(2026, 1, 2), "a custom range covers at most 366 days" },
        };
    }

    [Theory]
    [MemberData(nameof(InvalidRanges))]
    public async Task An_invalid_custom_range_is_400_and_never_reaches_the_provider(DateOnly? from, DateOnly? to, string error)
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetAnalytics(AnalyticsPeriod.Today, from, to);

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal($$"""{"error":"{{error}}"}""", Json(result));
        Assert.Null(provider.LastPeriod);
    }

    [Fact]
    public async Task A_366_day_range_ending_today_is_allowed()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        Assert.IsType<OkObjectResult>(await new TestController(new FakeAnalyticsProvider()).GetAnalytics(AnalyticsPeriod.Today, today.AddDays(-365), today));
    }

    [Fact]
    public async Task A_site_key_routes_every_endpoint_to_that_sites_provider()
    {
        var sites = new FakeSites();
        var controller = new TestController(sites.Main, sites: sites);

        await controller.GetAnalytics(AnalyticsPeriod.Last7Days, site: "shop");
        await controller.GetTopPages(AnalyticsPeriod.Last7Days, 10, site: "shop");
        await controller.GetPage("/about/", AnalyticsPeriod.Last7Days, site: "shop");
        await controller.GetVisitsOverTime(null, AnalyticsPeriod.Last7Days, site: "shop");
        await controller.GetSources(null, AnalyticsPeriod.Last7Days, site: "shop");
        await controller.GetAttention(AnalyticsPeriod.Last7Days, site: "shop");
        Assert.Equal(AnalyticsPeriod.Last7Days, sites.Shop.LastPeriod);
        Assert.Null(sites.Main.LastPeriod);

        Assert.Equal("""{"visitors":36,"lastMinutes":30}""", Json(await controller.GetLive(site: "shop")));
    }

    [Fact]
    public async Task Without_a_site_key_the_default_site_answers()
    {
        var sites = new FakeSites();

        await new TestController(sites.Main, sites: sites).GetAnalytics(AnalyticsPeriod.Yesterday);

        Assert.Equal(AnalyticsPeriod.Yesterday, sites.Main.LastPeriod);
        Assert.Null(sites.Shop.LastPeriod);
    }

    [Fact]
    public async Task An_unknown_site_key_is_400_and_never_reaches_a_provider()
    {
        var sites = new FakeSites();
        var controller = new TestController(sites.Main, sites: sites);

        var result = await controller.GetAnalytics(AnalyticsPeriod.Today, site: "nope");

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("""{"error":"unknown site: nope"}""", Json(result));
        Assert.IsType<BadRequestObjectResult>(await controller.GetLive(site: "nope"));
        Assert.IsType<BadRequestObjectResult>(await new TestController(new FakeAnalyticsProvider()).GetAnalytics(site: "shop")); // no sites configured
        Assert.Null(sites.Main.LastPeriod);
    }

    [Fact]
    public async Task Sites_lists_the_configured_sites_default_first()
    {
        Assert.Equal("""[{"key":"main","name":"Main site","isDefault":true},{"key":"shop","name":"Shop","isDefault":false}]""",
            Json(await WithServices(new TestController(new FakeAnalyticsProvider(), sites: new FakeSites()), null).GetSites()));
        Assert.Equal("[]", Json(await WithServices(new TestController(new FakeAnalyticsProvider()), null).GetSites()));
    }

    private sealed class FixedNames(Dictionary<string, string> names) : IAnalyticsSiteNames
    {
        public Task<IReadOnlyDictionary<string, string>> GetNamesAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyDictionary<string, string>>(names);
    }

    [Fact]
    public async Task Sites_use_the_analytics_service_s_name_for_a_site_without_a_configured_name()
    {
        var controller = new TestController(new FakeAnalyticsProvider(), sites: new FakeSites());
        var services = new Microsoft.Extensions.DependencyInjection.ServiceCollection();
        Microsoft.Extensions.DependencyInjection.ServiceCollectionServiceExtensions.AddSingleton<IAnalyticsSiteNames>(services, new FixedNames(new() { ["shop"] = "Webshop (Matomo)" }));
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new Microsoft.AspNetCore.Http.DefaultHttpContext
            {
                RequestServices = Microsoft.Extensions.DependencyInjection.ServiceCollectionContainerBuilderExtensions.BuildServiceProvider(services),
            },
        };

        Assert.Equal("""[{"key":"main","name":"Main site","isDefault":true},{"key":"shop","name":"Webshop (Matomo)","isDefault":false}]""",
            Json(await controller.GetSites()));
    }

    [Fact]
    public async Task Sources_say_when_the_analytics_tool_cant_report_AI_assistants()
    {
        var provider = new FakeAnalyticsProvider();
        provider.SiteSources = new TrafficSources([new ChannelVisits(TrafficChannel.Search, 10)], [], [], AiAssistantsAvailable: false);

        var json = Json(await new TestController(provider).GetSources(null, AnalyticsPeriod.Last7Days));

        Assert.EndsWith(""""aiAssistants":[],"aiAssistantsAvailable":false}"""", json);
        Assert.DoesNotContain("aiassistants", json);
    }

    [Fact]
    public async Task Goals_returns_totals_each_goal_with_its_earlier_conversions_and_the_earlier_totals()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetGoals(null, AnalyticsPeriod.Last30Days);

        Assert.IsType<OkObjectResult>(result);
        Assert.Equal((null, AnalyticsPeriod.Last30Days), (provider.LastUrl, provider.LastPeriod));
        Assert.Equal(
            """{"configured":true,"conversions":12,"conversionRate":2.5,"revenue":980.5,"goals":[""" +
            """{"id":"ecommerceOrder","name":"Ecommerce orders","conversions":8,"conversionRate":1.7,"revenue":980.5,"previousConversions":10},""" +
            """{"id":"1","name":"Contact form","conversions":4,"conversionRate":0.8,"revenue":0,"previousConversions":0}],""" +
            "\"previous\":{\"conversions\":10,\"conversionRate\":2.1,\"revenue\":900}}",
            Json(result));
    }

    [Fact]
    public async Task Goals_for_a_page_are_those_of_the_visits_that_viewed_it()
    {
        var provider = new FakeAnalyticsProvider();

        var json = Json(await new TestController(provider).GetGoals("/about/", AnalyticsPeriod.Last7Days));

        Assert.Equal(("/about/", AnalyticsPeriod.Last7Days), (provider.LastUrl, provider.LastPeriod));
        Assert.StartsWith("""{"configured":true,"conversions":2,""", json);
    }

    [Fact]
    public async Task Goals_without_an_earlier_window_have_no_previous()
    {
        var json = Json(await new TestController(new FakeAnalyticsProvider(failPrevious: true)).GetGoals(null, AnalyticsPeriod.Last30Days));

        Assert.Contains("\"previousConversions\":null", json);
        Assert.EndsWith("\"previous\":null}", json);
    }

    [Fact]
    public async Task Goals_say_when_none_are_set_up()
    {
        var provider = new FakeAnalyticsProvider { Goals = GoalsReport.None };

        Assert.StartsWith("""{"configured":false,"conversions":0""", Json(await new TestController(provider).GetGoals(null, AnalyticsPeriod.Today)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    public async Task Goals_reject_an_empty_url(string url)
    {
        Assert.IsType<BadRequestObjectResult>(await new TestController(new FakeAnalyticsProvider()).GetGoals(url, AnalyticsPeriod.Today));
    }

    [Fact]
    public async Task Goals_return_503_when_provider_throws()
    {
        Assert.Equal(503, Assert.IsAssignableFrom<ObjectResult>(await new TestController(new FakeAnalyticsProvider(fail: true)).GetGoals(null)).StatusCode);
    }

    [Fact]
    public async Task Events_return_the_top_ten_with_their_earlier_counts_and_the_names()
    {
        var provider = new FakeAnalyticsProvider();

        var json = Json(await new TestController(provider).GetEvents(null, AnalyticsPeriod.Last30Days));

        Assert.Equal((null, AnalyticsPeriod.Last30Days, ContentIntelligenceApiControllerBase.EventRowsFetched), (provider.LastUrl, provider.LastPeriod, provider.LastEventTop));
        Assert.StartsWith("""{"total":1200,"highlightCategories":[],"highlightedEvents":0,"events":[""" +
            """{"category":"UI","action":"Click 1","events":199,"visits":99,"value":0,"highlighted":false,"previousEvents":150},""" +
            """{"category":"UI","action":"Click 2","events":198,"visits":98,"value":0,"highlighted":false,"previousEvents":0},""", json);
        Assert.Equal(10, JsonDocument.Parse(json).RootElement.GetProperty("events").GetArrayLength());
        Assert.EndsWith("""],"names":[{"name":"FAQ","events":300},{"name":"Contact","events":40}],"previous":{"total":900,"highlightedEvents":0}}""", json);
    }

    [Fact]
    public async Task Highlighted_categories_are_marked_totalled_and_listed_even_below_the_top_ten()
    {
        var controller = new TestController(new FakeAnalyticsProvider(), events: new EventsOptions { HighlightCategories = ["form ", "Download"] });

        var root = JsonDocument.Parse(Json(await controller.GetEvents(null, AnalyticsPeriod.Last30Days))).RootElement;

        Assert.Equal(["form", "Download"], root.GetProperty("highlightCategories").EnumerateArray().Select(c => c.GetString()));
        Assert.Equal(40, root.GetProperty("highlightedEvents").GetInt32());
        Assert.Equal(30, root.GetProperty("previous").GetProperty("highlightedEvents").GetInt32());
        var events = root.GetProperty("events").EnumerateArray().ToList();
        Assert.Equal(11, events.Count);
        Assert.Equal(("Form", true, 30), (events[^1].GetProperty("category").GetString(), events[^1].GetProperty("highlighted").GetBoolean(), events[^1].GetProperty("previousEvents").GetInt32()));
        Assert.All(events[..^1], e => Assert.False(e.GetProperty("highlighted").GetBoolean()));
    }

    [Fact]
    public async Task Events_for_a_page_are_those_sent_from_it()
    {
        var provider = new FakeAnalyticsProvider();

        var json = Json(await new TestController(provider).GetEvents("/contact/", AnalyticsPeriod.Last7Days));

        Assert.Equal(("/contact/", AnalyticsPeriod.Last7Days), (provider.LastUrl, provider.LastPeriod));
        Assert.StartsWith("""{"total":3,""", json);
        Assert.EndsWith("\"previous\":{\"total\":0,\"highlightedEvents\":0}}", json);
    }

    [Fact]
    public async Task Events_without_an_earlier_window_have_no_previous()
    {
        var json = Json(await new TestController(new FakeAnalyticsProvider(failPrevious: true)).GetEvents(null, AnalyticsPeriod.Last30Days));

        Assert.Contains("\"previousEvents\":null", json);
        Assert.EndsWith("\"previous\":null}", json);
    }

    [Fact]
    public async Task No_events_recorded_is_a_zero_total_and_empty_lists()
    {
        var provider = new FakeAnalyticsProvider { Events = EventsReport.None };

        Assert.StartsWith("""{"total":0,"highlightCategories":[],"highlightedEvents":0,"events":[],"names":[]""",
            Json(await new TestController(provider).GetEvents(null, AnalyticsPeriod.Today)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    public async Task Events_reject_an_empty_url(string url)
    {
        Assert.IsType<BadRequestObjectResult>(await new TestController(new FakeAnalyticsProvider()).GetEvents(url, AnalyticsPeriod.Today));
    }

    [Fact]
    public async Task Events_return_503_when_provider_throws()
    {
        Assert.Equal(503, Assert.IsAssignableFrom<ObjectResult>(await new TestController(new FakeAnalyticsProvider(fail: true)).GetEvents(null)).StatusCode);
    }

    [Fact]
    public async Task Site_search_returns_keywords_no_result_keywords_pages_after_search_and_the_earlier_totals()
    {
        var provider = new FakeAnalyticsProvider();

        var result = await new TestController(provider).GetSiteSearch(AnalyticsPeriod.Last30Days);

        Assert.Equal((null, AnalyticsPeriod.Last30Days, 0), (provider.LastUrl, provider.LastPeriod, provider.LastPreviousSearchTop)); // earlier: totals only
        Assert.Equal(
            """{"enabled":true,"searches":500,"keywords":[{"keyword":"pricing","searches":120,"exitRate":30},{"keyword":"contact","searches":80,"exitRate":45.5}],""" +
            "\"noResultSearches\":25,\"noResultKeywords\":[{\"keyword\":\"refund\",\"searches\":25,\"exitRate\":60}]," +
            "\"pagesAfterSearch\":[{\"title\":\"Pricing\",\"visits\":70}],\"previous\":{\"searches\":400,\"noResultSearches\":40}}",
            Json(result));
    }

    [Fact]
    public async Task Site_search_says_when_tracking_is_off_or_pages_after_search_are_unknown()
    {
        var off = Json(await new TestController(new FakeAnalyticsProvider { Search = SiteSearchReport.Disabled, PreviousSearch = SiteSearchReport.Disabled })
            .GetSiteSearch(AnalyticsPeriod.Last30Days));
        var unknown = Json(await new TestController(new FakeAnalyticsProvider { Search = new(true, 5, [], 0, [], null) })
            .GetSiteSearch(AnalyticsPeriod.Last30Days));

        Assert.StartsWith("""{"enabled":false,"searches":0,""", off);
        Assert.EndsWith("\"previous\":null}", off);
        Assert.Contains("\"pagesAfterSearch\":null", unknown);
    }

    [Fact]
    public async Task Site_search_without_an_earlier_window_has_no_previous()
    {
        Assert.EndsWith("\"previous\":null}", Json(await new TestController(new FakeAnalyticsProvider(failPrevious: true)).GetSiteSearch(AnalyticsPeriod.Last30Days)));
    }

    [Fact]
    public async Task Site_search_returns_503_when_provider_throws()
    {
        Assert.Equal(503, Assert.IsAssignableFrom<ObjectResult>(await new TestController(new FakeAnalyticsProvider(fail: true)).GetSiteSearch()).StatusCode);
    }

    [Fact]
    public async Task Page_flow_returns_where_visitors_came_from_and_went_next()
    {
        var provider = new FakeAnalyticsProvider();

        var json = Json(await new TestController(provider).GetPageFlow("/about/", AnalyticsPeriod.Last7Days));

        Assert.Equal(("/about/", AnalyticsPeriod.Last7Days), (provider.LastUrl, provider.LastPeriod));
        Assert.Equal(
            "{\"hasData\":true,\"pageViews\":10,\"entries\":4,\"exits\":2,\"loops\":1," +
            "\"previousPages\":[{\"label\":\"/home/\",\"count\":3},{\"label\":\"Others\",\"count\":1}]," +
            "\"entrySources\":[{\"channel\":\"search\",\"visits\":3},{\"channel\":\"direct\",\"visits\":1}]," +
            "\"previousSiteSearches\":[{\"label\":\"pricing\",\"count\":1}],\"followingPages\":[{\"label\":\"/contact/\",\"count\":2}]," +
            "\"followingSiteSearches\":[],\"outlinks\":[{\"label\":\"example.org\",\"count\":1}],\"downloads\":[{\"label\":\"/files/brochure.pdf\",\"count\":1}]}",
            json);
    }

    [Fact]
    public async Task Page_flow_says_when_the_page_had_no_views()
    {
        Assert.Equal("{\"hasData\":false}", Json(await new TestController(new FakeAnalyticsProvider { Flow = null }).GetPageFlow("/about/", AnalyticsPeriod.Today)));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    public async Task Page_flow_requires_a_url(string? url)
    {
        Assert.IsType<BadRequestObjectResult>(await new TestController(new FakeAnalyticsProvider()).GetPageFlow(url, AnalyticsPeriod.Today));
    }

    [Fact]
    public async Task Page_flow_returns_503_when_provider_throws()
    {
        Assert.Equal(503, Assert.IsAssignableFrom<ObjectResult>(await new TestController(new FakeAnalyticsProvider(fail: true)).GetPageFlow("/about/")).StatusCode);
    }

    [Fact]
    public async Task Audience_returns_devices_and_places_with_their_shares()
    {
        var provider = new FakeAnalyticsProvider();

        var json = Json(await new TestController(provider).GetAudience(null, AnalyticsPeriod.Last30Days));

        Assert.Equal((null, AnalyticsPeriod.Last30Days), (provider.LastUrl, provider.LastPeriod));
        Assert.Equal(
            "{\"visits\":200,\"deviceTypes\":[{\"label\":\"Desktop\",\"visits\":150,\"share\":75},{\"label\":\"Smartphone\",\"visits\":50,\"share\":25}]," +
            "\"browsers\":[{\"label\":\"Chrome\",\"visits\":120,\"share\":60}],\"operatingSystems\":[{\"label\":\"Windows\",\"visits\":90,\"share\":45}]," +
            "\"countries\":[{\"code\":\"se\",\"name\":\"Sweden\",\"visits\":100,\"share\":50},{\"code\":\"xx\",\"name\":\"Unknown\",\"visits\":3,\"share\":1.5}]," +
            "\"regions\":[{\"label\":\"Stockholm, Sweden\",\"visits\":60,\"share\":30}]}",
            json);
    }

    [Fact]
    public async Task Audience_for_a_page_is_that_of_the_visits_that_viewed_it()
    {
        var provider = new FakeAnalyticsProvider();

        var json = Json(await new TestController(provider).GetAudience("/about/", AnalyticsPeriod.Last7Days));

        Assert.Equal(("/about/", AnalyticsPeriod.Last7Days), (provider.LastUrl, provider.LastPeriod));
        Assert.StartsWith("{\"visits\":4,\"deviceTypes\":[{\"label\":\"Desktop\",\"visits\":3,\"share\":75}", json);
    }

    [Fact]
    public async Task Audience_without_visits_is_zero_and_empty_lists()
    {
        var provider = new FakeAnalyticsProvider { Audience = AudienceReport.None };

        Assert.Equal("{\"visits\":0,\"deviceTypes\":[],\"browsers\":[],\"operatingSystems\":[],\"countries\":[],\"regions\":[]}",
            Json(await new TestController(provider).GetAudience(null, AnalyticsPeriod.Today)));
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    public async Task Audience_rejects_an_empty_url(string url)
    {
        Assert.IsType<BadRequestObjectResult>(await new TestController(new FakeAnalyticsProvider()).GetAudience(url, AnalyticsPeriod.Today));
    }

    [Fact]
    public async Task Audience_returns_503_when_provider_throws()
    {
        Assert.Equal(503, Assert.IsAssignableFrom<ObjectResult>(await new TestController(new FakeAnalyticsProvider(fail: true)).GetAudience(null)).StatusCode);
    }

    private sealed class NoUniquesProvider : IAnalyticsProvider
    {
        public Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            Task.FromResult(new SiteSummary(Visits: 10, PageViews: 30, UniqueVisitors: null, BounceRate: 25, AvgTimeOnSiteSeconds: 120, GoalsConverted: 2));
        public Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count) =>
            Task.FromResult<IReadOnlyList<PageTrafficSummary>>([new PageTrafficSummary("/home", PageViews: 300, UniqueVisitors: null, BounceRate: 25)]);
        public Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null) => throw new NotSupportedException();
        public Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<int> GetLiveVisitorCount() => throw new NotSupportedException();
        public Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period) => throw new NotSupportedException();
        public Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period) => throw new NotSupportedException();
        public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
    }

    [Fact]
    public async Task Unknown_unique_visitors_are_returned_as_null_not_zero()
    {
        var controller = new TestController(new NoUniquesProvider());

        Assert.Contains("\"uniqueVisitors\":null", Json(await controller.GetAnalytics(AnalyticsPeriod.Last7Days)));
        Assert.Contains("\"previous\":{\"visits\":10,\"pageViews\":30,\"uniqueVisitors\":null", Json(await controller.GetAnalytics(AnalyticsPeriod.Last7Days)));
        Assert.Equal("""[{"url":"/home","pageViews":300,"uniqueVisitors":null,"bounceRate":25}]""", Json(await controller.GetTopPages(AnalyticsPeriod.Last7Days)));
    }
}
