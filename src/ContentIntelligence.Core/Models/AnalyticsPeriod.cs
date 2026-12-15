namespace ContentIntelligence.Core.Models;

/// <summary>Dashboard date range presets for site-wide analytics (US-696, TRD §6).</summary>
public enum AnalyticsPeriod
{
    Today,
    Yesterday,
    /// <summary>The 7 days ending yesterday (today is not included, US-1144).</summary>
    Last7Days,
    /// <summary>The 30 days ending yesterday (today is not included, US-1144).</summary>
    Last30Days,
    ThisMonth,
    /// <summary>Monday to Sunday of the previous calendar week (US-1381): Matomo's period=week.</summary>
    LastWeek,
    /// <summary>The previous calendar month (US-1381): Matomo's period=month.</summary>
    LastMonth,
}
