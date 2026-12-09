namespace ContentIntelligence.Core.Models;

/// <summary>
/// <c>UniqueVisitors</c> is null when the analytics tool has no figure for the period
/// (US-1154): Matomo doesn't compute unique visitors for date ranges by default, nor per
/// page for anything longer than a day. Null means "unknown", never zero.
/// </summary>
public sealed record SiteSummary(
    int Visits,
    int PageViews,
    int? UniqueVisitors,
    double BounceRate,
    int AvgTimeOnSiteSeconds,
    int GoalsConverted);
