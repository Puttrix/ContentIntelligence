using ContentIntelligence.Assistant;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Optimizely.Opal.Tools;

namespace ContentIntelligence.Cms.Optimizely.Mark;

public static class MarkServiceCollectionExtensions
{
    /// <summary>
    /// Registers Content Intelligence's tools for Mark (ADR-019, US-1371) with Optimizely's Opal tools SDK. The site maps
    /// them with <c>endpoints.MapOpalTools("/opal/")</c>, the same line as Optimizely's own CMS tools
    /// (<c>AddCmsOpalTools()</c>), and both share one discovery document, <c>/opal/discovery</c>. Every tool
    /// requires the editor's Opti ID. Needs ContentIntelligence.Optimizely (its Matomo settings and sites).
    /// </summary>
    public static IServiceCollection AddContentIntelligenceMarkTools(this IServiceCollection services)
    {
        services.AddContentIntelligenceAssistantTools();
        services.TryAddScoped<MarkCaller>();
        services.AddOptions<MarkToolOptions>().BindConfiguration(MarkToolOptions.SectionName);
        services.TryAddSingleton(TimeProvider.System);
        services.TryAddSingleton<MarkCallLimit>();
        services.TryAddTransient<IPageLookup, OptimizelyPageLookup>();
        services.TryAddTransient<IAssistantPageResolver, OptimizelyAssistantPages>();
        services.AddOpalToolService();
        services.AddOpalTool<ContentIntelligenceMarkTools>();
        return services;
    }
}
