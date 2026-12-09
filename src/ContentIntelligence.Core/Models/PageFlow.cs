namespace ContentIntelligence.Core.Models;

/// <summary>One row of a page's flow (US-1220): a page (by path), keyword, link or file, and how many times visitors took that step.</summary>
public sealed record FlowStep(string Label, int Count);

/// <summary>How visitors arrived at a page from outside the site (US-1220): a channel and its visits.</summary>
public sealed record FlowEntrySource(TrafficChannel Channel, int Visits);

/// <summary>
/// Where a page's visitors came from and went next in a period (US-1220, PRD-v1 section 7
/// "Engagement"; Matomo Transitions). Aggregates only. The lists are most-used first; a step
/// labelled "Others" groups the rest. <paramref name="PageViews"/> splits into arrivals from other
/// pages, entries from outside (<paramref name="EntrySources"/>) and reloads (<paramref name="Loops"/>);
/// it ends in following pages, searches, outlinks, downloads or <paramref name="Exits"/>.
/// </summary>
public sealed record PageFlow(
    int PageViews,
    int Entries,
    int Exits,
    int Loops,
    IReadOnlyList<FlowStep> PreviousPages,
    IReadOnlyList<FlowEntrySource> EntrySources,
    IReadOnlyList<FlowStep> PreviousSiteSearches,
    IReadOnlyList<FlowStep> FollowingPages,
    IReadOnlyList<FlowStep> FollowingSiteSearches,
    IReadOnlyList<FlowStep> Outlinks,
    IReadOnlyList<FlowStep> Downloads);
