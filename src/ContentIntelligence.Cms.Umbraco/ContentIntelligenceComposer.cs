using System.Reflection;
using ContentIntelligence.Application.Reports;
using ContentIntelligence.AspNetCore;
using ContentIntelligence.Cms.Umbraco.Content;
using ContentIntelligence.Cms.Umbraco.Manifest;
using ContentIntelligence.Cms.Umbraco.Reports;
using ContentIntelligence.Providers.Matomo;
using Microsoft.Extensions.DependencyInjection;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Infrastructure.Manifest;

namespace ContentIntelligence.Cms.Umbraco;

/// <summary>
/// Registers the Content Intelligence backoffice API controllers so that
/// ASP.NET Core's MVC pipeline discovers them from this class library assembly,
/// the page status thresholds (US-1214), the links from pages to the editor (US-1215), and the
/// Matomo provider with its response cache (US-1222), so a site needs no code in <c>Program.cs</c>:
/// installing the package and adding the <c>ContentIntelligence:Matomo</c> settings is enough.
/// The backoffice extensions are registered from an embedded manifest that carries the package version.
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
        // ADR-017: the settings screen's overrides in Umbraco's key-value store, before the in-memory fallback.
        builder.Services.AddSingleton<IReportSettingsStore, UmbracoReportSettingsStore>();
        builder.Services.AddContentIntelligenceReports();
        builder.Services.AddSingleton<IContentEditLinks, UmbracoContentEditLinks>();
        builder.Services.AddSingleton<UmbracoDocumentSites>();
        builder.Services.AddMatomoAnalyticsProvider(builder.Config);
        // The backoffice extensions, with the package version (GitHub issue #1).
        builder.Services.AddSingleton<IPackageManifestReader, ContentIntelligencePackageManifestReader>();
    }
}
