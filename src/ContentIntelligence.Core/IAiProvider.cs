using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core;

/// <summary>
/// Explains a <see cref="PageReport"/> rather than just displaying it
/// (06-AI.md). TRD section 4. The first implementation is Providers.OpenAI
/// (US-675), called synchronously and cached by content version (ADR-003);
/// this interface must not depend on OpenAI, or any other vendor or CMS,
/// types.
/// </summary>
public interface IAiProvider
{
    /// <summary>Generates AI insights for the given aggregated page report.</summary>
    Task<AiInsights> GenerateInsights(PageReport report);
}
