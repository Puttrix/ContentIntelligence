namespace ContentIntelligence.Core.Models;

/// <summary>One event category and action in a period (US-1218), e.g. <c>Form</c> / <c>Submit</c>, with its count, the visits that sent it and the sum of its values.</summary>
public sealed record EventCount(string Category, string Action, int Events, int Visits, double Value);

/// <summary>One event name in a period (US-1218), e.g. the form or file the event was about.</summary>
public sealed record EventNameCount(string Name, int Events);

/// <summary>
/// Tracked events for the site, or for those sent from one page (US-1218, PRD-v1 section 7
/// "Engagement"): the total, the top categories and actions, and the top names, most events first.
/// No events recorded is <see cref="None"/>, so the UI can say so instead of showing zeros.
/// </summary>
public sealed record EventsReport(int Events, IReadOnlyList<EventCount> TopEvents, IReadOnlyList<EventNameCount> TopNames)
{
    public static EventsReport None { get; } = new(0, [], []);
}
