namespace ContentIntelligence.Core.Models;

/// <summary>
/// AI-generated explanation of a <see cref="PageReport"/>, as returned by an
/// <see cref="IAiProvider"/>. 06-AI.md: explain data rather than simply
/// display it. Shape will grow when the OpenAI provider implementation
/// lands (US-675).
/// </summary>
public sealed record AiInsights(string Summary);
