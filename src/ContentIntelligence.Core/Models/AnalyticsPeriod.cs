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
}
