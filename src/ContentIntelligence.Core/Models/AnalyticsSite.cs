namespace ContentIntelligence.Core.Models;

/// <summary>
/// A site the analytics tool reports on (ADR-012, US-1212). <paramref name="Key"/> is opaque to Core:
/// the provider maps it to its own site (for Matomo, an idSite on a Matomo instance).
/// </summary>
public sealed record AnalyticsSite(string Key, string Name);
