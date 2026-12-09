namespace ContentIntelligence.Core.Models;

/// <summary>
/// One goal's conversions in a period (US-1217). <paramref name="Id"/> is the analytics tool's own id
/// (Matomo: the idGoal, or "ecommerceOrder" for a shop's orders). <paramref name="ConversionRate"/> is a percentage.
/// </summary>
public sealed record GoalConversions(string Id, string Name, int Conversions, double ConversionRate, double Revenue);

/// <summary>
/// Goal conversions for the site, or for the visits that viewed one page (US-1217, PRD-v1 section 7
/// "Goals"): the totals and each goal, most conversions first. <paramref name="GoalsConfigured"/> is false
/// when the site has no goals set up in the analytics tool (a shop's orders may still be listed), so the UI
/// can say where to set them up instead of showing zeros.
/// </summary>
public sealed record GoalsReport(
    int Conversions,
    double ConversionRate,
    double Revenue,
    IReadOnlyList<GoalConversions> Goals,
    bool GoalsConfigured)
{
    public static GoalsReport None { get; } = new(0, 0, 0, [], false);
}
