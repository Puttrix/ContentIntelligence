using System.Reflection;
using ContentIntelligence.AspNetCore;
using ContentIntelligence.Cms.Umbraco.Content;
using ContentIntelligence.Providers.Matomo;
using Microsoft.Extensions.DependencyInjection;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;

namespace ContentIntelligence.Cms.Umbraco;

/// <summary>
/// Registers the Content Intelligence backoffice API controllers so that
/// ASP.NET Core's MVC pipeline discovers them from this class library assembly,
/// the page status thresholds (US-1214), the links from pages to the editor (US-1215), and the
/// Matomo provider with its response cache (US-1222), so a site needs no code in <c>Program.cs</c>:
/// installing the package and adding the <c>ContentIntelligence:Matomo</c> settings is enough.
/// A host that still calls <c>AddMatomoAnalyticsProvider</c> itself is fine; the second call does nothing.
/// </summary>
public sealed class ContentIntelligenceComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services
            .AddControllers()
            .AddApplicationPart(Assembly.GetExecutingAssembly());
        builder.Services.AddContentIntelligencePageStatus();
        builder.Services.AddContentIntelligenceEvents();
        builder.Services.AddSingleton<IContentEditLinks, UmbracoContentEditLinks>();
        builder.Services.AddSingleton<UmbracoDocumentSites>();
        builder.Services.AddMatomoAnalyticsProvider(builder.Config);
    }
}
