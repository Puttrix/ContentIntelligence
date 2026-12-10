using System.Net;
using System.Text;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ContentIntelligence.Providers.Matomo.Tests;

/// <summary>
/// GitHub issue #6 (US-1233): "/about", "/about/" and "/about/index" are one page by default:
/// one row in Top pages and the pages list, summed in the Insights tab; a setting turns it off.
/// </summary>
public class MatomoUrlFormTests
{
    private static HttpResponseMessage Json(string json) => new(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static IAnalyticsProvider Provider(FakeHttpMessageHandler handler, bool merge = true)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ContentIntelligence:Matomo:BaseUrl"] = "https://matomo.example.test",
            ["ContentIntelligence:Matomo:SiteId"] = "1",
            ["ContentIntelligence:Matomo:ApiToken"] = "t",
            ["ContentIntelligence:Matomo:MergeUrlForms"] = merge ? "true" : "false",
        }).Build();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddMatomoAnalyticsProvider(configuration);
        services.AddHttpClient(MatomoAnalyticsProviderFactory.HttpClientName).ConfigurePrimaryHttpMessageHandler(() => handler);
        var factory = services.BuildServiceProvider().GetRequiredService<MatomoAnalyticsProviderFactory>();
        return factory.CreateUncached(factory.Sites[0]);
    }

    /// <summary>Top pages / pages list: Matomo's flat Actions.getPageUrls rows.</summary>
    private const string PageRows = """
        [
          {"label":"/about","url":"https://www.example.test/about","nb_hits":60,"nb_visits":50,"nb_uniq_visitors":40,"bounce_rate":"40%","exit_rate":"20%","avg_time_on_page":30},
          {"label":"/blog","url":"https://www.example.test/blog","nb_hits":70,"nb_visits":60,"nb_uniq_visitors":55,"bounce_rate":"10%","exit_rate":"10%","avg_time_on_page":20},
          {"label":"/about/index","url":"https://www.example.test/about/","nb_hits":40,"nb_visits":50,"nb_uniq_visitors":30,"bounce_rate":"60%","exit_rate":"40%","avg_time_on_page":60},
          {"label":"/about","url":"https://staging.example.test/about","nb_hits":5,"nb_visits":5,"nb_uniq_visitors":5,"bounce_rate":"0%","exit_rate":"0%","avg_time_on_page":10}
        ]
        """;

    [Fact]
    public async Task Top_pages_merges_the_forms_of_a_page_on_one_host_and_keeps_totals()
    {
        var handler = new FakeHttpMessageHandler(Json(PageRows));

        var pages = await Provider(handler).GetTopPages(AnalyticsPeriod.Last7Days, 10);

        Assert.Equal(["https://www.example.test/about", "https://www.example.test/blog", "https://staging.example.test/about"], pages.Select(p => p.Url));
        var about = pages[0];
        Assert.Equal(100, about.PageViews);
        Assert.Equal(70, about.UniqueVisitors);
        Assert.Equal(50.0, about.BounceRate); // weighted by visits: (40*50 + 60*50) / 100
        Assert.Equal(175, pages.Sum(p => p.PageViews)); // nothing lost
        Assert.Contains("filter_limit=40", handler.Requests[0].Body); // asks for more rows, as merging shrinks the list
    }

    [Fact]
    public async Task With_merging_off_top_pages_shows_Matomo_s_rows_as_they_are()
    {
        var pages = await Provider(new FakeHttpMessageHandler(Json(PageRows)), merge: false).GetTopPages(AnalyticsPeriod.Last7Days, 10);

        Assert.Equal(4, pages.Count);
        Assert.Equal([60, 70, 40, 5], pages.Select(p => p.PageViews));
    }

    [Fact]
    public async Task The_pages_list_has_one_row_per_page_with_summed_figures()
    {
        var pages = await Provider(new FakeHttpMessageHandler(Json(PageRows))).GetPages(AnalyticsPeriod.Last7Days, PeriodWindow.Current);

        var about = Assert.Single(pages, p => p.Url is "/about" or "/about/");
        Assert.Equal((100, 100), (about.PageViews, about.Visits));
        Assert.Equal(30.0, about.ExitRate); // (20*50 + 40*50) / 100
        Assert.Equal(42, about.AvgTimeOnPageSeconds); // weighted by views: (30*60 + 60*40) / 100
        Assert.Equal(2, pages.Count);
    }

    /// <summary>Actions.getPageUrl answers by pageUrl: "/about" and "/about/index" (= "/about/") have rows, "/about/" alone has none.</summary>
    private static FakeHttpMessageHandler PageLookups() => new()
    {
        Respond = body => body switch
        {
            _ when body!.Contains("pageUrl=%2Fabout%2Findex&") => Json("""[{"label":"/about/index","url":"https://www.example.test/about/","nb_hits":40,"nb_visits":30,"bounce_rate":"60%","exit_rate":"40%","avg_time_on_page":60}]"""),
            _ when body.Contains("pageUrl=%2Fabout&") => Json("""[{"label":"/about","url":"https://www.example.test/about","nb_hits":60,"nb_visits":70,"bounce_rate":"40%","exit_rate":"20%","avg_time_on_page":30}]"""),
            _ when body.Contains("method=Actions.getPageUrl&") => Json("[]"),
            _ when body.Contains("method=Goals.getGoals") => Json("[]"),
            _ => Json("{}"),
        },
    };

    [Fact]
    public async Task The_Insights_figures_sum_every_form_of_the_page()
    {
        var page = await Provider(PageLookups()).GetPageAnalytics("/about/", AnalyticsPeriod.Last7Days);

        Assert.NotNull(page);
        Assert.Equal((100, 100), (page.PageViews, page.Visits));
        Assert.Equal(46.0, page.BounceRate); // (40*70 + 60*30) / 100
        Assert.Equal(42, page.AvgTimeOnPageSeconds); // (30*60 + 60*40) / 100
    }

    [Fact]
    public async Task With_merging_off_the_Insights_figures_are_the_first_form_found()
    {
        var page = await Provider(PageLookups(), merge: false).GetPageAnalytics("/about", AnalyticsPeriod.Last7Days);

        Assert.Equal(60, page!.PageViews);
    }

    [Fact]
    public async Task Segments_match_any_form_of_the_page()
    {
        var handler = PageLookups();

        await Provider(handler).GetPageEvents("/about", AnalyticsPeriod.Last7Days);

        var segmented = handler.Requests.Select(r => r.Body!).Where(b => b.Contains("segment=")).ToList();
        Assert.NotEmpty(segmented);
        var segment = Uri.UnescapeDataString(segmented[0].Split("segment=")[1].Split('&')[0]);
        Assert.Equal("eventUrl==https%3A%2F%2Fwww.example.test%2Fabout,eventUrl==https%3A%2F%2Fwww.example.test%2Fabout%2F", segment);
    }

    [Theory]
    [InlineData("https://www.example.test/en/", "https://www.example.test/en", true)]
    [InlineData("https://www.example.test/en/index", "https://WWW.example.test/en", true)]
    [InlineData("https://www.example.test/en/?pk_medium=email", "https://www.example.test/en/", false)] // as seen in the Demo Matomo
    [InlineData("https://staging.example.test/en/", "https://www.example.test/en/", false)]
    public void Top_pages_groups_forms_but_not_query_strings_or_hosts(string a, string b, bool same) =>
        Assert.Equal(same, MatomoAnalyticsProvider.UrlFormGroup(a) == MatomoAnalyticsProvider.UrlFormGroup(b));

    [Theory]
    [InlineData("/about", "/about")]
    [InlineData("/about/", "/about")]
    [InlineData("/about/index", "/about")]
    [InlineData("/", "/")]
    [InlineData("/index", "/")]
    [InlineData("/About", "/About")]
    public void Url_form_key(string path, string key) => Assert.Equal(key, MatomoAnalyticsProvider.UrlFormKey(path));
}
