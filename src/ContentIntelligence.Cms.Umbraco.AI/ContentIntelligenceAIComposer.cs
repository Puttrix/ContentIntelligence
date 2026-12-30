using ContentIntelligence.Assistant;
using Microsoft.Extensions.DependencyInjection;
using Umbraco.Cms.Core.Composing;
using Umbraco.AI.Core.RuntimeContext;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Security;

namespace ContentIntelligence.Cms.Umbraco.AI;

/// <summary>
/// Registers the assistant tool layer (ADR-018). The tools themselves are found by Umbraco AI; they use the
/// analytics provider, sites and page-status settings ContentIntelligence.Umbraco registers.
/// </summary>
[ComposeAfter(typeof(ContentIntelligenceComposer))]
public sealed class ContentIntelligenceAIComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        // The page lookup first: the tool runner takes it, for the tools' content id argument.
        builder.Services.AddSingleton<IDocumentFacts, UmbracoDocumentFacts>();
        builder.Services.AddSingleton<UmbracoDocumentPages>();
        builder.Services.AddSingleton<IAssistantPageResolver>(sp => sp.GetRequiredService<UmbracoDocumentPages>());
        builder.Services.AddContentIntelligenceAssistantTools();
        // Singletons: Umbraco AI registers its tools as singletons. The signed-in user and the open document
        // are read per call.
        builder.Services.AddSingleton(sp => new UmbracoAssistantTools(
            sp.GetRequiredService<AssistantToolRunner>(),
            sp.GetRequiredService<IBackOfficeSecurityAccessor>(),
            sp.GetRequiredService<IAIRuntimeContextAccessor>(),
            sp.GetRequiredService<UmbracoDocumentPages>()));
    }
}
