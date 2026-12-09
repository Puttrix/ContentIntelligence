namespace ContentIntelligence.Core.Models;

/// <summary>How long each <see cref="VisitsPoint"/> of a <see cref="VisitsOverTime"/> covers.</summary>
public enum TimeInterval
{
    Hour,
    Day,
}

/// <summary>
/// Visits and page views for one hour or day, starting at <paramref name="Start"/> in the
/// analytics site's own time zone (no offset: it is the wall-clock time editors expect).
/// </summary>
public sealed record VisitsPoint(DateTime Start, int Visits, int PageViews);

/// <summary>
/// Visits over time for a period (US-1148, PRD-v1 sections 7/8 "Trends"): hourly for a single
/// day of the whole site, daily otherwise. Every hour/day of the period is present, in order,
/// with zeros where there was no traffic; today's series stops at the current hour/day.
/// </summary>
public sealed record VisitsOverTime(TimeInterval Interval, IReadOnlyList<VisitsPoint> Points);
