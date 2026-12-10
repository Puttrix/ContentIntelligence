using ContentIntelligence.Providers.Matomo;
using EPiServer.Framework;
using EPiServer.Framework.Initialization;
using EPiServer.ServiceLocation;

namespace ContentIntelligence.Cms.Optimizely;

/// <summary>
/// Registers Content Intelligence and the bundled Matomo provider during <c>AddCms()</c>
/// (US-1237), so an Optimizely site needs only the package and the <c>ContentIntelligence:Matomo</c>
/// settings, like the Umbraco package's composer. Optimizely finds this module by scanning the
/// assemblies of installed packages. The Matomo settings are read from the host's configuration
/// in DI, since a module has no <c>IConfiguration</c> of its own.
/// </summary>
[InitializableModule]
[ModuleDependency(typeof(EPiServer.Web.InitializationModule))]
public sealed class ContentIntelligenceInitialization : IConfigurableModule
{
    public void ConfigureContainer(ServiceConfigurationContext context)
    {
        context.Services.AddContentIntelligenceOptimizely();
        context.Services.AddMatomoAnalyticsProvider();
    }

    public void Initialize(InitializationEngine context) { }

    public void Uninitialize(InitializationEngine context) { }
}
