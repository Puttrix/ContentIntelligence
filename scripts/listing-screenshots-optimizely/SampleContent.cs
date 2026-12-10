using System.ComponentModel.DataAnnotations;
using System.Net;
using EPiServer.Applications;
using EPiServer.DataAccess;
using EPiServer.Framework;
using EPiServer.Framework.Initialization;
using EPiServer.Security;
using EPiServer.ServiceLocation;
using EPiServer.Web;
using EPiServer.Web.Mvc;
using Microsoft.AspNetCore.Mvc;

namespace InstallTest;

// Listing screenshots (US-1240), test scaffolding only: a page type, a plain template and a few pages
// of the same imaginary outdoor-gear shop the sample figures describe, so the edit view has pages
// for the Insights gadget. Not part of the package.

[ContentType(GUID = "3f9a7c1e-5b2d-4e8a-9c41-7d2e6b0a1f55", DisplayName = "Page")]
public class SamplePage : PageData
{
    [Display(Name = "Introduction")]
    public virtual string? Intro { get; set; }
}

public class SamplePageController : PageController<SamplePage>
{
    public IActionResult Index(SamplePage currentPage) => Content(
        "<!doctype html><html><head><meta charset=\"utf-8\"><title>" + WebUtility.HtmlEncode(currentPage.Name) + "</title></head>" +
        "<body style=\"font-family:system-ui,sans-serif;margin:0;color:#1b264f\">" +
        "<header style=\"background:#2f5d50;color:#fff;padding:20px 48px;font-weight:600;letter-spacing:.04em\">SAMPLE OUTDOOR SHOP</header>" +
        "<main style=\"padding:40px 48px;max-width:720px\"><h1 style=\"font-size:40px;margin:0 0 16px\">" + WebUtility.HtmlEncode(currentPage.Name) + "</h1>" +
        "<p style=\"font-size:18px;line-height:1.6\">" + WebUtility.HtmlEncode(currentPage.Intro ?? "") + "</p></main></body></html>",
        "text/html");
}

[InitializableModule]
[ModuleDependency(typeof(EPiServer.Web.InitializationModule))]
public sealed class SampleContentModule : IConfigurableModule
{
    public void ConfigureContainer(ServiceConfigurationContext context) => context.Services.AddHostedService<SeedSampleContent>();

    public void Initialize(InitializationEngine context) { }

    public void Uninitialize(InitializationEngine context) { }
}

internal sealed class SeedSampleContent(IHostApplicationLifetime lifetime, IServiceScopeFactory scopes, ILogger<SeedSampleContent> logger) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        lifetime.ApplicationStarted.Register(() => _ = Task.Run(Seed));
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    private void Seed()
    {
        try
        {
            using var scope = scopes.CreateScope();
            var repository = scope.ServiceProvider.GetRequiredService<IContentRepository>();
            var applications = scope.ServiceProvider.GetRequiredService<IApplicationRepository>();
            if (applications.List().Any())
                return;

            ContentReference Page(ContentReference parent, string name, string segment, string intro)
            {
                var page = repository.GetDefault<SamplePage>(parent);
                page.Name = name;
                page.URLSegment = segment;
                page.Intro = intro;
                return repository.Save(page, SaveAction.Publish, AccessLevel.NoAccess);
            }

            var home = Page(ContentReference.RootPage, "Home", "home", "Gear for every trail, tested by people who walk them.");
            var products = Page(home, "Products", "products", "Jackets, boots, shoes and tents for the outdoors.");
            var rainJackets = Page(products, "Rain jackets", "rain-jackets", "Waterproof, breathable shells for wet days on the hill.");
            Page(products, "Trail running shoes", "trail-running-shoes", "Grip and cushioning for mud, rock and roots.");
            Page(products, "Hiking boots", "hiking-boots", "Supportive boots for long days and heavy packs.");
            var guides = Page(home, "Guides", "guides", "Advice from our staff for planning your next trip.");
            Page(guides, "Spring hiking checklist", "spring-hiking-checklist", "What to pack when the weather can't make up its mind.");
            Page(guides, "Choosing a tent", "choosing-a-tent", "Weight, space and weather: how to pick the right tent.");
            Page(home, "Pricing", "pricing", "Prices, delivery and returns.");

            // CMS 13: a website application instead of a site definition.
            var website = new InProcessWebsite("SampleOutdoorShop", home);
            website.Hosts.Add(new ApplicationHost("localhost:8090") { Type = ApplicationHostType.Primary });
            applications.SaveAsync(website, CancellationToken.None).GetAwaiter().GetResult();
            applications.MakeDefaultAsync((IRoutableApplication)applications.Get("SampleOutdoorShop"), true, CancellationToken.None).GetAwaiter().GetResult();
            logger.LogInformation("Sample content ready: rain-jackets={Id}", rainJackets.ID);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Sample content could not be created");
        }
    }
}
