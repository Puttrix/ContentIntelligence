using ContentIntelligence.Assistant;
using ContentIntelligence.Assistant.Tests;

namespace ContentIntelligence.Cms.Optimizely.Mark.Tests;

/// <summary>US-1371: URLs as Mark's model writes them are matched to the CMS page, whose own public URL gives the figures.</summary>
public class PageMatchingTests
{
    /// <summary>Routes only the forms listed; the page with id 5 is "Alloy Meet" at /en/alloy-meet/.</summary>
    private sealed class Pages(params string[] routed) : IPageLookup
    {
        public List<string> Tried { get; } = [];
        public bool Readable { get; init; } = true;
        private FoundPage Page => new("Alloy Meet", Readable ? "/en/alloy-meet/" : null, Readable);

        public FoundPage? Route(string url)
        {
            Tried.Add(url);
            return routed.Contains(url) ? Page : null;
        }

        public FoundPage? ById(string contentId) => contentId == "5" ? Page : null;
    }

    [Theory]
    [InlineData("/en/alloy-meet/", new[] { "/en/alloy-meet/", "/en/alloy-meet" })]
    [InlineData("/en/alloy-meet", new[] { "/en/alloy-meet", "/en/alloy-meet/" })]
    [InlineData("/en/alloy-meet/index", new[] { "/en/alloy-meet/index", "/en/alloy-meet/" })]
    [InlineData("https://www.example.com/en/alloy-meet?utm=x#top", new[] { "https://www.example.com/en/alloy-meet", "https://www.example.com/en/alloy-meet/" })]
    [InlineData("/", new[] { "/" })]
    public void A_url_is_tried_as_given_then_with_the_slash_toggled_or_without_index(string url, string[] forms) =>
        Assert.Equal(forms, OptimizelyAssistantPages.Forms(url));

    [Theory]
    [InlineData("/en/alloy-meet/")]
    [InlineData("/en/alloy-meet")]
    [InlineData("https://www.example.com/en/alloy-meet")]
    public async Task Any_form_of_the_url_finds_the_page_and_its_public_url(string asked)
    {
        var pages = new Pages("/en/alloy-meet/", "https://www.example.com/en/alloy-meet/");
        var page = await new OptimizelyAssistantPages(pages).ResolveUrlAsync(asked, default);

        Assert.Equal(new AssistantPage("/en/alloy-meet/", "Alloy Meet"), page);
    }

    [Fact]
    public async Task A_cms_preview_url_is_read_by_its_content_id()
    {
        var pages = new Pages();
        var page = await new OptimizelyAssistantPages(pages).ResolveUrlAsync("https://cms.example.com/EPiServer/CMS/Content/en/alloy-meet,,5_12/?epieditmode=false", default);

        Assert.Equal("/en/alloy-meet/", page?.Url);
        Assert.Empty(pages.Tried);
    }

    [Fact]
    public async Task A_page_the_editor_may_not_read_is_refused()
    {
        var page = await new OptimizelyAssistantPages(new Pages("/en/alloy-meet/") { Readable = false }).ResolveUrlAsync("/en/alloy-meet/", default);

        Assert.True(page?.NoAccess);
        Assert.Null(page?.Url);
    }

    [Fact]
    public async Task No_page_for_the_url_means_no_match()
    {
        Assert.Null(await new OptimizelyAssistantPages(new Pages()).ResolveUrlAsync("/nowhere/", default));
    }

    // ---- through the tool layer ----

    private static AssistantToolRunner Runner(FakeAnalyticsProvider provider, IPageLookup pages) =>
        new(provider, pageResolver: new OptimizelyAssistantPages(pages));

    [Fact]
    public async Task Page_figures_for_another_form_of_the_url_are_the_pages_own()
    {
        var provider = new FakeAnalyticsProvider
        {
            CurrentPages = [new("/en/alloy-meet/", 90, 60, 30, 45, 20)],
            PreviousPages = [new("/en/alloy-meet/", 80, 50, 30, 45, 20)],
        };
        var text = await Runner(provider, new Pages("/alloy-meet/")).PageInsightsAsync(new(Url: "/alloy-meet"), AssistantToolContext.None);

        Assert.Equal("/en/alloy-meet/", provider.LastUrl);
        Assert.StartsWith("Page \"Alloy Meet\" (/en/alloy-meet/), site", text);
        Assert.Contains("Visits: 60", text);
    }

    [Fact]
    public async Task A_url_with_no_cms_page_is_looked_up_as_given_and_says_so()
    {
        var provider = new FakeAnalyticsProvider();
        var text = await Runner(provider, new Pages()).PageInsightsAsync(new(Url: "/campaign/landing"), AssistantToolContext.None);

        Assert.Equal("/campaign/landing", provider.LastUrl);
        Assert.Contains("No page in the CMS has the URL /campaign/landing; these are Matomo's figures for that address as given.", text);
        Assert.Contains("No figures: Matomo recorded no visits to this page in this period or the earlier one.", text);
    }

    [Fact]
    public async Task Page_figures_for_a_page_the_editor_may_not_read_are_refused()
    {
        var provider = new FakeAnalyticsProvider();
        var text = await Runner(provider, new Pages("/en/alloy-meet/") { Readable = false }).PageInsightsAsync(new(Url: "/en/alloy-meet/"), AssistantToolContext.None);

        Assert.Equal("You may not read the page at /en/alloy-meet/ in the CMS, so its figures aren't shown.", text);
        Assert.Null(provider.LastUrl);
    }

    [Fact]
    public async Task Traffic_sources_for_a_page_use_its_public_url_too()
    {
        var provider = new FakeAnalyticsProvider();
        await Runner(provider, new Pages("/alloy-meet/")).TrafficSourcesAsync(new(Url: "/alloy-meet/"), AssistantToolContext.None);

        Assert.Equal("/en/alloy-meet/", provider.LastUrl);
    }
}
