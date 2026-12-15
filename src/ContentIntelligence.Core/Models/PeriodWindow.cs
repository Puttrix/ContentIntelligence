namespace ContentIntelligence.Core.Models;

/// <summary>
/// Which window of an <see cref="AnalyticsPeriod"/> to report (US-1145, trends):
/// the period itself, or the comparable window before it.
/// <list type="bullet">
/// <item>Yesterday: the day before.</item>
/// <item>Last7Days / Last30Days: the 7 / 30 days before those.</item>
/// <item>ThisMonth (1st..today): the same days of last month.</item>
/// <item>LastWeek / LastMonth: the calendar week / month before (US-1381).</item>
/// <item>Today: the same weekday last week, as a full day (Putte, 2026-11-04).</item>
/// </list>
/// </summary>
public enum PeriodWindow
{
    Current,
    Previous,
}
