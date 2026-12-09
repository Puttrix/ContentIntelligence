namespace ContentIntelligence.Core.Models;

/// <summary>
/// Performance figures for a single page (Insights panel, US-671), as returned by an
/// <see cref="IAnalyticsProvider"/>. The page is identified by its URL, not a CMS
/// content ID (ADR-009): the CMS adapter resolves the content item to its public URL.
/// Rates are percentages (0-100). Further breakdown (campaigns, devices, geography -
/// PRD-v1 section 7) lands when those become real backlog items.
/// </summary>
public sealed record PageAnalytics(
    string Url,
    int PageViews,
    int Visits,
    double BounceRate,
    int AvgTimeOnPageSeconds,
    double ExitRate);
