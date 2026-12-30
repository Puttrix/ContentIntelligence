using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace ContentIntelligence.Assistant;

public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Registers <see cref="AssistantToolRunner"/> (ADR-018). It uses the analytics provider, sites and page-status
    /// options the CMS package already registers; a CMS add-on may also register an <see cref="IAssistantPageResolver"/>.
    /// </summary>
    public static IServiceCollection AddContentIntelligenceAssistantTools(this IServiceCollection services)
    {
        services.TryAddSingleton<AssistantToolRunner>();
        return services;
    }
}
