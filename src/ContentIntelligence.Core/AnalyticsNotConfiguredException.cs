namespace ContentIntelligence.Core;

/// <summary>
/// The analytics provider's settings are missing or invalid (US-1222), so nothing can be fetched.
/// <see cref="Problems"/> name the settings to fix, never their values.
/// </summary>
public sealed class AnalyticsNotConfiguredException(IReadOnlyList<string> problems)
    : InvalidOperationException("Analytics is not configured: " + string.Join(" ", problems))
{
    public IReadOnlyList<string> Problems { get; } = problems;
}
