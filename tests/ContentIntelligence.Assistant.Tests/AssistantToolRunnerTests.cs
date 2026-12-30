using System.Text.Json;
using ContentIntelligence.Application.Status;
using ContentIntelligence.AspNetCore.Controllers;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.AspNetCore.Mvc;

namespace ContentIntelligence.Assistant.Tests;

/// <summary>US-1364: the CMS-neutral assistant tools (ADR-018).</summary>
public class AssistantToolRunnerTests
{
    private static AssistantToolRunner Runner(FakeAnalyticsProvider? provider = null, IAnalyticsProviderFactory? sites = null, IAssistantPageResolver? resolver = null)
        => new(provider ?? new FakeAnalyticsProvider(), sites, pageResolver: resolver);

    private static Task<string> Run(AssistantToolRunner runner, string tool, object? args = null, AssistantToolContext? context = null)
        => runner.RunAsync(tool, args, context ?? AssistantToolContext.None);

    // ---- definitions ----

    [Fact]
    public void Five_tools_with_ids_names_descriptions_and_argument_types()
    {
        Assert.Equal(5, AssistantTools.All.Count);
        Assert.Equal(5, AssistantTools.All.Select(t => t.Id).Distinct().Count());
        Assert.All(AssistantTools.All, t =>
        {
            Assert.Matches("^ci_[a-z_]+$", t.Id);
            Assert.StartsWith("Content Intelligence: ", t.Name);
            Assert.True(t.Description.Length > 40, t.Id);
            Assert.True(t.ArgsType.GetProperties().All(p => p.GetCustomAttributes(typeof(System.ComponentModel.DescriptionAttribute), true).Length == 1),
                $"{t.Id}: every argument has a description");
        });
    }

    [Fact]
    public void Tool_ids_are_the_published_contract()
    {
        // ADR-018: administrators enable these ids on their agents; changing one breaks their setup.
        Assert.Equal(
            ["ci_page_insights", "ci_site_overview", "ci_pages_needing_attention", "ci_top_pages", "ci_traffic_sources"],
            AssistantTools.All.Select(t => t.Id));
    }

    // ---- every tool: short, names its period and site ----

    public static TheoryData<string, object> EveryTool => new()
    {
        { AssistantToolIds.PageInsights, new PageInsightsArgs(Url: "/home") },
        { AssistantToolIds.SiteOverview, new SiteOverviewArgs() },
        { AssistantToolIds.PagesNeedingAttention, new PagesNeedingAttentionArgs() },
        { AssistantToolIds.TopPages, new TopPagesArgs() },
        { AssistantToolIds.TrafficSources, new TrafficSourcesArgs() },
    };

    [Theory]
    [MemberData(nameof(EveryTool))]
    public async Task Each_result_is_short_and_names_its_period_and_site(string tool, object args)
    {
        var sites = new FakeSites(new FakeAnalyticsProvider(), new FakeAnalyticsProvider());
        var text = await Run(Runner(sites: sites), tool, args);

        Assert.True(text.Length <= AssistantToolRunner.MaxLength, $"{text.Length} characters");
        Assert.Contains("last month (the previous calendar month)", text);
        Assert.Contains("site \"Main site\"", text, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("Source: Matomo", text);
    }

    [Fact]
    public async Task Long_lists_are_cut_to_the_limit_and_say_how_many_are_left_out()
    {
        var many = Enumerable.Range(1, 200).Select(i => new PageTrafficSummary($"/a-rather-long-section-name/page-number-{i}/", 1000 - i, 500, 33.3)).ToList();
        var text = await Runner(new FakeAnalyticsProvider { TopPages = many }).TopPagesAsync(new TopPagesArgs(Count: 20), AssistantToolContext.None);

        Assert.True(text.Length <= AssistantToolRunner.MaxLength, $"{text.Length} characters");
        Assert.Contains("page-number-1/", text);
        Assert.EndsWith("Quote figures with their period; don't estimate figures that aren't listed.", text);
    }

    [Fact]
    public async Task A_long_attention_list_is_cut_to_the_limit()
    {
        var current = Enumerable.Range(1, 60).Select(i => new PageAnalytics($"/news/a-long-article-address-number-{i}/", 50, 30, 80, 10, 90)).ToList();
        var previous = current.Select(p => p with { Visits = 300, PageViews = 400, BounceRate = 30, ExitRate = 30 }).ToList();
        var text = await Runner(new FakeAnalyticsProvider { CurrentPages = current, PreviousPages = previous })
            .PagesNeedingAttentionAsync(new PagesNeedingAttentionArgs(), AssistantToolContext.None);

        Assert.True(text.Length <= AssistantToolRunner.MaxLength, $"{text.Length} characters");
        Assert.Contains("more not listed)", text);
    }

    [Fact]
    public async Task The_attention_list_says_how_many_pages_were_left_out()
    {
        // US-1484: two earlier top pages folded away this period, and no time for their day-by-day visits.
        var provider = new FakeAnalyticsProvider
        {
            CurrentPages = [new PageAnalytics("/now", 200, 100, 30, 60, 20)],
            PreviousPages = [new PageAnalytics("/gone-1/", 200, 100, 30, 60, 20), new PageAnalytics("/gone-2/", 200, 90, 30, 60, 20)],
        };
        var options = Microsoft.Extensions.Options.Options.Create(new PageStatusOptions { AttentionDailyLookupSeconds = 0 });
        var text = await new AssistantToolRunner(provider, pageStatusOptions: options).PagesNeedingAttentionAsync(new(), AssistantToolContext.None);

        Assert.Contains("Judged the 3 most visited pages. 2 of them weren't judged: the analytics tool took too long", text);
    }

    private sealed class SiteNames(IReadOnlyDictionary<string, string> names, IReadOnlyDictionary<string, string> urls) : IAnalyticsSiteNames
    {
        public Task<IReadOnlyDictionary<string, string>> GetNamesAsync(CancellationToken cancellationToken = default) => Task.FromResult(names);
        public Task<IReadOnlyDictionary<string, string>> GetUrlsAsync(CancellationToken cancellationToken = default) => Task.FromResult(urls);
    }

    private sealed class OneSite : IAnalyticsProviderFactory
    {
        public IReadOnlyList<AnalyticsSite> Sites { get; } = [new("8", "8")];
        public IReadOnlyList<string> SetupProblems { get; } = [];
        public IAnalyticsProvider For(AnalyticsSite site) => new FakeAnalyticsProvider();
        public IAnalyticsReports? ReportsFor(AnalyticsSite site) => null;
    }

    [Fact]
    public async Task Answers_name_the_site_by_its_Matomo_name_and_url_not_its_key()
    {
        // US-1371: Mark couldn't tell which site "8" was (US-1370's Mark test).
        var names = new SiteNames(new Dictionary<string, string> { ["8"] = "Alloy" }, new Dictionary<string, string> { ["8"] = "https://www.example.com/" });
        var text = await new AssistantToolRunner(new FakeAnalyticsProvider(), new OneSite(), siteNames: names).SiteOverviewAsync(new(), AssistantToolContext.None);

        Assert.StartsWith("Site \"Alloy\" (https://www.example.com/), period", text);
    }

    [Fact]
    public async Task Without_names_from_the_analytics_tool_the_configured_name_is_used()
    {
        var text = await new AssistantToolRunner(new FakeAnalyticsProvider(), new OneSite(), siteNames: new SiteNames(new Dictionary<string, string>(), new Dictionary<string, string>()))
            .SiteOverviewAsync(new(), AssistantToolContext.None);

        Assert.StartsWith("Site \"8\", period", text);
    }

    // ---- figures ----

    [Fact]
    public async Task Page_insights_for_the_open_page_need_no_url()
    {
        var provider = new FakeAnalyticsProvider();
        var text = await Runner(provider).PageInsightsAsync(new(), new AssistantToolContext("/falling", "Falling page"));

        Assert.Equal("/falling", provider.LastUrl);
        Assert.Contains("Page \"Falling page\" (/falling)", text);
        Assert.Contains("Visits: 40 (earlier period: 200, -80%)", text);
        Assert.Contains("Status: needs attention", text);
    }

    [Fact]
    public async Task Page_insights_by_content_id_use_the_cms_resolver()
    {
        var provider = new FakeAnalyticsProvider();
        var resolver = new FakeResolver(new() { ["1234"] = new("/steady", "Steady page") });
        var text = await Runner(provider, resolver: resolver).PageInsightsAsync(new(ContentId: "1234"), AssistantToolContext.None);

        Assert.Equal("/steady", provider.LastUrl);
        Assert.Contains("\"Steady page\" (/steady)", text);
    }

    [Fact]
    public async Task Site_overview_says_when_unique_visitors_are_not_calculated()
    {
        var text = await Runner().SiteOverviewAsync(new(), AssistantToolContext.None);

        Assert.Contains("Visits: 1,234 (earlier period: 1,000, +23.4%)", text);
        Assert.Contains("Unique visitors: not calculated by Matomo for this period", text);
        Assert.Contains("Average time on site: 1 min 35 s (earlier period: 1 min 40 s)", text);
    }

    [Fact]
    public async Task Traffic_sources_list_channels_with_shares_and_top_referrers()
    {
        var text = await Runner().TrafficSourcesAsync(new(), AssistantToolContext.None);

        Assert.Contains("(1,034 visits)", text);
        Assert.Contains("- Search engines: 600 (58%)", text);
        Assert.Contains("Top AI assistants: ChatGPT (30)", text);
    }

    [Fact]
    public async Task Top_pages_are_capped_at_twenty()
    {
        var provider = new FakeAnalyticsProvider();
        await Runner(provider).TopPagesAsync(new(Count: 500), AssistantToolContext.None);
        Assert.Equal(AssistantToolRunner.MaxTopPages, provider.LastCount);
    }

    [Theory]
    [InlineData("last 7 days", "the last 7 days (to yesterday)")]
    [InlineData("Last7Days", "the last 7 days (to yesterday)")]
    [InlineData("this_month", "this month (so far)")]
    [InlineData("2026-11-01..2026-11-30", "2026-11-01 to 2026-11-30")]
    public async Task Periods_are_read_leniently(string period, string described)
    {
        var text = await Runner().SiteOverviewAsync(new(Period: period), AssistantToolContext.None);
        Assert.Contains($"period {described}.", text);
    }

    [Fact]
    public async Task The_site_comes_from_the_argument_then_the_context()
    {
        var (main, shop) = (new FakeAnalyticsProvider(), new FakeAnalyticsProvider());
        var runner = Runner(main, new FakeSites(main, shop));

        Assert.StartsWith("Site \"Shop\",", await runner.SiteOverviewAsync(new(), new AssistantToolContext(SiteKey: "shop")));
        Assert.StartsWith("Site \"Main site\",", await runner.SiteOverviewAsync(new(Site: "MAIN"), new AssistantToolContext(SiteKey: "shop")));
    }

    // ---- problems come back as text, never exceptions ----

    public static TheoryData<Exception, string> Failures => new()
    {
        { new AnalyticsNotConfiguredException(["ContentIntelligence:Matomo:BaseUrl is missing."]), "Matomo isn't configured" },
        { new AnalyticsTimeLimitException(), AnalyticsTimeLimitException.UserMessage },
        { new HttpRequestException("Connection refused (matomo.internal:8080)"), "couldn't get figures from Matomo" },
    };

    [Theory]
    [MemberData(nameof(Failures))]
    public async Task Failures_become_a_short_explanation(Exception failure, string expected)
    {
        var runner = Runner(new FakeAnalyticsProvider { Failure = failure });
        foreach (var tool in AssistantTools.All)
        {
            var args = tool.Id == AssistantToolIds.PageInsights ? new PageInsightsArgs(Url: "/home") : null;
            var text = await runner.RunAsync(tool.Id, args, AssistantToolContext.None);
            Assert.Contains(expected, text);
            Assert.DoesNotContain("matomo.internal", text);
        }
    }

    [Theory]
    [InlineData(null, null, null, "No page given")]
    [InlineData(null, null, "Draft", "\"Draft\" has no public URL yet")]
    [InlineData(null, "99", null, "Content ids can't be looked up here")]
    public async Task Page_insights_explain_a_missing_page(string? url, string? contentId, string? openName, string expected)
    {
        var text = await Runner().PageInsightsAsync(new(url, contentId), new AssistantToolContext(OpenPageName: openName));
        Assert.Contains(expected, text);
    }

    [Fact]
    public async Task A_page_without_figures_says_so()
    {
        var text = await Runner().PageInsightsAsync(new(Url: "/never-visited"), AssistantToolContext.None);
        Assert.Contains("No figures: Matomo recorded no visits to this page", text);
    }

    [Theory]
    [InlineData("next year", "Unknown period")]
    [InlineData("2026-12-01..2026-11-01", "first day is after its last day")]
    [InlineData("2020-01-01..2026-01-01", "at most 366 days")]
    public async Task Bad_periods_are_explained(string period, string expected)
        => Assert.Contains(expected, await Runner().SiteOverviewAsync(new(Period: period), AssistantToolContext.None));

    [Fact]
    public async Task An_unknown_site_lists_the_sites()
    {
        var text = await Runner(sites: new FakeSites(new(), new())).SiteOverviewAsync(new(Site: "blog"), AssistantToolContext.None);
        Assert.Equal("Unknown site \"blog\". Sites: main (Main site), shop (Shop).", text);
    }

    [Fact]
    public async Task An_unknown_tool_is_explained()
        => Assert.Equal("Unknown Content Intelligence tool: ci_nope.", await Runner().RunAsync("ci_nope", null, AssistantToolContext.None));

    // ---- same figures as the dashboard API ----

    [Route("test")]
    private sealed class Api(IAnalyticsProvider provider) : ContentIntelligenceApiControllerBase(provider);

    private static JsonElement Json(IActionResult result) =>
        JsonSerializer.SerializeToElement(Assert.IsType<OkObjectResult>(result).Value, new JsonSerializerOptions(JsonSerializerDefaults.Web));

    [Fact]
    public async Task Page_figures_and_status_match_the_dashboard_api()
    {
        var provider = new FakeAnalyticsProvider();
        var api = Json(await new Api(provider).GetPage("/falling", AnalyticsPeriod.LastMonth));
        var text = await Runner(provider).PageInsightsAsync(new(Url: "/falling"), AssistantToolContext.None);

        Assert.Contains($"Visits: {api.GetProperty("visits").GetInt32()} (earlier period: {api.GetProperty("previous").GetProperty("visits").GetInt32()},", text);
        Assert.Contains($"Page views: {api.GetProperty("pageViews").GetInt32()} ", text);
        Assert.Contains($"Bounce rate: {api.GetProperty("bounceRate").GetDouble()}%", text);
        Assert.Equal("needsAttention", api.GetProperty("status").GetProperty("level").GetString());
        foreach (var reason in api.GetProperty("status").GetProperty("reasons").EnumerateArray())
            Assert.Contains("- " + reason.GetProperty("text").GetString(), text);
    }

    [Fact]
    public async Task The_attention_list_matches_the_dashboard_api()
    {
        var provider = new FakeAnalyticsProvider();
        var api = Json(await new Api(provider).GetAttention(AnalyticsPeriod.LastMonth));
        var text = await Runner(provider).PagesNeedingAttentionAsync(new(), AssistantToolContext.None);

        var urls = api.GetProperty("pages").EnumerateArray().Select(p => p.GetProperty("url").GetString()!).ToList();
        Assert.NotEmpty(urls);
        Assert.Contains($"Judged the {api.GetProperty("covered").GetInt32()} most visited pages. {(urls.Count == 1 ? "1 needs attention" : $"{urls.Count} need attention")}", text);
        for (var i = 0; i < urls.Count; i++)
            Assert.Contains($"{i + 1}. {urls[i]}:", text);
    }

    [Fact]
    public async Task Site_figures_match_the_dashboard_api()
    {
        var provider = new FakeAnalyticsProvider();
        var api = Json(await new Api(provider).GetAnalytics(AnalyticsPeriod.LastMonth));
        var text = await Runner(provider).SiteOverviewAsync(new(), AssistantToolContext.None);

        Assert.Contains($"Visits: {api.GetProperty("visits").GetInt32().ToString("N0", System.Globalization.CultureInfo.InvariantCulture)} ", text);
        Assert.Contains($"Goal conversions: {api.GetProperty("goalsConverted").GetInt32()}", text);
        Assert.Contains($"Bounce rate: {api.GetProperty("bounceRate").GetDouble()}%", text);
    }

    private sealed class FakeResolver(Dictionary<string, AssistantPage> pages) : IAssistantPageResolver
    {
        public Task<AssistantPage?> ResolveAsync(string contentId, CancellationToken cancellationToken) => Task.FromResult(pages.GetValueOrDefault(contentId));
    }
}
