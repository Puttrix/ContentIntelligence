using System.Text.Json;
using ContentIntelligence.Assistant;
using ContentIntelligence.Assistant.Tests;
using Umbraco.AI.Core.EntityAdapter;
using Umbraco.AI.Core.RuntimeContext;
using Umbraco.Cms.Core.Security;
using AIKeys = Umbraco.AI.Core.Constants.ContextKeys;

namespace ContentIntelligence.Cms.Umbraco.AI.Tests;

public class OpenDocumentTests
{
    private static readonly Guid Home = Guid.Parse("8b3d3b0e-6c51-4f6e-9d0f-2a5d3c4b1a01");
    private static readonly Guid Draft = Guid.Parse("8b3d3b0e-6c51-4f6e-9d0f-2a5d3c4b1a02");
    private static readonly Guid Shop = Guid.Parse("8b3d3b0e-6c51-4f6e-9d0f-2a5d3c4b1a03");

    private static AIRuntimeContext Copilot(object? id, string type = "document", object? entity = null)
    {
        var context = new AIRuntimeContext([]);
        if (id is not null) context.Data[AIKeys.EntityId] = id;
        context.Data[AIKeys.EntityType] = type;
        if (entity is not null) context.Data[AIKeys.SerializedEntity] = entity;
        return context;
    }

    [Fact]
    public void Reads_the_open_document_and_the_culture_being_edited()
    {
        var open = OpenDocument.From(Copilot(Home.ToString(), entity: new AISerializedEntity
            { EntityType = "document", Unique = Home.ToString(), Name = "Hem", Culture = "sv-SE", Data = JsonSerializer.SerializeToElement(new { }) }));
        Assert.Equal(new OpenDocument(Home, "sv-SE", "Hem"), open);
    }

    [Fact]
    public void Reads_the_document_from_JSON_values_too()
    {
        var json = JsonSerializer.SerializeToElement(new { entityType = "document", unique = Home.ToString(), name = "Home", culture = (string?)null });
        Assert.Equal(new OpenDocument(Home, null, "Home"), OpenDocument.From(Copilot(JsonSerializer.SerializeToElement(Home.ToString()), entity: json)));
        Assert.Equal(new OpenDocument(Home, null, "Home"), OpenDocument.From(Copilot(null, entity: json)));
        Assert.Equal(Home, OpenDocument.From(Copilot(Home))?.Key);
    }

    [Theory]
    [InlineData("media")]
    [InlineData("document-type")]
    public void Ignores_anything_that_isnt_a_document(string type)
        => Assert.Null(OpenDocument.From(Copilot(Home.ToString(), type)));

    [Fact]
    public void No_document_outside_the_Copilot()
    {
        Assert.Null(OpenDocument.From(null));
        Assert.Null(OpenDocument.From(new AIRuntimeContext([])));
        Assert.Null(OpenDocument.From(Copilot("not-a-key")));
    }

    [Fact]
    public void A_page_uses_the_URL_of_the_culture_being_edited_else_its_first_URL()
    {
        var pages = new UmbracoDocumentPages(new Facts());
        Assert.Equal(new AssistantPage("/sv/hem/", "Home", "main"), pages.Describe(Home, "sv-SE"));
        Assert.Equal(new AssistantPage("/", "Home", "main"), pages.Describe(Home, "da-DK"));
        Assert.Equal(new AssistantPage("/", "Home", "main"), pages.Describe(Home, null));
    }

    [Fact]
    public void An_unpublished_page_has_a_name_but_no_URL_and_an_unknown_one_is_null()
    {
        var pages = new UmbracoDocumentPages(new Facts());
        Assert.Equal(new AssistantPage(null, "Draft plans", "main"), pages.Describe(Draft, null));
        Assert.Null(pages.Describe(Guid.NewGuid(), null));
    }

    [Fact]
    public async Task The_content_id_argument_is_a_document_key()
    {
        var pages = new UmbracoDocumentPages(new Facts());
        Assert.Equal("/shop/", (await pages.ResolveAsync($" {Shop} ", default))?.Url);
        Assert.Null(await pages.ResolveAsync("1234", default));
    }

    [Fact]
    public async Task In_the_Copilot_page_figures_are_for_the_open_page_on_its_own_site()
    {
        var (provider, shop) = (new FakeAnalyticsProvider(), new FakeAnalyticsProvider());
        var answer = await Run(Copilot(Shop.ToString()), provider, shop, new PageInsightsArgs());

        Assert.Contains("\"Shop\" (/shop/)", answer);
        Assert.Contains("site \"Shop\"", answer);
        Assert.Equal("/shop/", shop.LastUrl);
        Assert.Null(provider.LastUrl);
    }

    [Fact]
    public async Task In_the_Copilot_an_unpublished_page_gets_a_no_figures_yet_answer()
    {
        var provider = new FakeAnalyticsProvider();
        var answer = await Run(Copilot(Draft.ToString()), provider, new FakeAnalyticsProvider(), new PageInsightsArgs());

        Assert.StartsWith("\"Draft plans\" has no public URL yet", answer);
        Assert.Null(provider.LastPeriod);
    }

    [Fact]
    public async Task A_URL_argument_wins_over_the_open_page()
    {
        var provider = new FakeAnalyticsProvider();
        await Run(Copilot(Draft.ToString()), provider, new FakeAnalyticsProvider(), new PageInsightsArgs(Url: "/home"));
        Assert.Equal("/home", provider.LastUrl);
    }

    [Fact]
    public void In_the_Copilot_a_variant_page_uses_its_cultures_URL_and_name()
    {
        var entity = new AISerializedEntity { EntityType = "document", Unique = Home.ToString(), Name = "Hem", Culture = "sv-SE", Data = JsonSerializer.SerializeToElement(new { }) };
        Assert.Equal(new AssistantToolContext("/sv/hem/", "Hem", "main"), Tools(Copilot(Home.ToString(), entity: entity), new FakeAnalyticsProvider()).OpenPage());
    }

    [Fact]
    public void Outside_the_Copilot_or_for_an_unknown_document_there_is_no_open_page()
    {
        Assert.Equal(AssistantToolContext.None, Tools(new AIRuntimeContext([]), new FakeAnalyticsProvider()).OpenPage());
        Assert.Equal(AssistantToolContext.None, Tools(Copilot(Guid.NewGuid().ToString()), new FakeAnalyticsProvider()).OpenPage());
    }

    // The tool as the add-on runs it, past the access check (tested in UmbracoAssistantToolsTests).
    private static Task<string> Run(AIRuntimeContext context, FakeAnalyticsProvider main, FakeAnalyticsProvider shop, object args)
    {
        var sites = new FakeSites(main, shop);
        var pages = new UmbracoDocumentPages(new Facts());
        var runner = new AssistantToolRunner(main, sites, null, pages, null);
        var tools = new UmbracoAssistantTools(runner, new NoUser(), new Accessor(context), pages);
        return runner.RunAsync(AssistantToolIds.PageInsights, args, tools.OpenPage(), default);
    }

    private static UmbracoAssistantTools Tools(AIRuntimeContext context, FakeAnalyticsProvider provider)
    {
        var pages = new UmbracoDocumentPages(new Facts());
        return new UmbracoAssistantTools(new AssistantToolRunner(provider, null, null, pages, null), new NoUser(), new Accessor(context), pages);
    }

    private sealed class Facts : IDocumentFacts
    {
        public string? NameOf(Guid key) =>
            key == Home ? "Home" : key == Draft ? "Draft plans" : key == Shop ? "Shop" : null;

        public string? UrlOf(Guid key, string? culture) =>
            key == Home ? culture switch { null => "/", "sv-SE" => "/sv/hem/", _ => null } : key == Shop ? "/shop/" : null;

        public string SiteOf(Guid key) => key == Shop ? "shop" : "main";
    }

    private sealed class Accessor(AIRuntimeContext context) : IAIRuntimeContextAccessor
    {
        public AIRuntimeContext? Context => context;
    }

    private sealed class NoUser : IBackOfficeSecurityAccessor
    {
        public IBackOfficeSecurity? BackOfficeSecurity => null;
    }
}
