using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core;

/// <summary>
/// Hands out an <see cref="IAnalyticsProvider"/> bound to one site (ADR-012, US-1212), so a call can
/// never read another site's figures. The plain <see cref="IAnalyticsProvider"/> service is the
/// default site's provider.
/// </summary>
public interface IAnalyticsProviderFactory
{
    /// <summary>The configured sites, the default site first.</summary>
    IReadOnlyList<AnalyticsSite> Sites { get; }

    /// <summary>The provider for <paramref name="site"/>.</summary>
    /// <exception cref="ArgumentException"><paramref name="site"/> isn't one of <see cref="Sites"/>.</exception>
    IAnalyticsProvider For(AnalyticsSite site);

    /// <summary>
    /// The analytics tool's report sections for <paramref name="site"/> (ADR-017, Epic 1309); null when
    /// the provider has none, or isn't configured (the dashboard then shows its Overview only).
    /// </summary>
    /// <exception cref="ArgumentException"><paramref name="site"/> isn't one of <see cref="Sites"/>.</exception>
    IAnalyticsReports? ReportsFor(AnalyticsSite site) => null;

    /// <summary>
    /// What is missing or invalid in the provider's settings (US-1222), naming the settings, never
    /// their values; empty when configured. While not empty, every provider answers
    /// <see cref="AnalyticsNotConfiguredException"/>.
    /// </summary>
    IReadOnlyList<string> SetupProblems => [];
}
