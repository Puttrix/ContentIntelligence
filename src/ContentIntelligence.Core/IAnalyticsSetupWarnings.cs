namespace ContentIntelligence.Core;

/// <summary>
/// Warnings about a working but unwise setup (GitHub issue #2, US-1231), such as an analytics token
/// that can change settings when reading is enough. Shown on the dashboard; never blocks anything.
/// </summary>
public interface IAnalyticsSetupWarnings
{
    /// <summary>The warnings, in plain words, never containing secrets; empty when there is nothing to warn about.</summary>
    Task<IReadOnlyList<string>> GetWarningsAsync(CancellationToken cancellationToken = default);
}
