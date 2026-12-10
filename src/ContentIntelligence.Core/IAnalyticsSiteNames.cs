namespace ContentIntelligence.Core;

/// <summary>
/// Names for sites that have no name in the settings (GitHub issue #5, US-1232), from the analytics
/// service itself (e.g. the site's name in Matomo). A name set in the settings always wins.
/// </summary>
public interface IAnalyticsSiteNames
{
    /// <summary>Site key to name, for sites without a configured name whose name could be read; empty otherwise.</summary>
    Task<IReadOnlyDictionary<string, string>> GetNamesAsync(CancellationToken cancellationToken = default);
}
