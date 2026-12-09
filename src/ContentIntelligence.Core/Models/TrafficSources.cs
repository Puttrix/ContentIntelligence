namespace ContentIntelligence.Core.Models;

/// <summary>
/// Where a visit came from (US-1151). <see cref="AiAssistants"/>: ChatGPT, Perplexity and the like
/// (US-1216; Matomo 5.5+). <see cref="Other"/> holds any type the analytics tool adds later.
/// </summary>
public enum TrafficChannel
{
    Search,
    Direct,
    Websites,
    Social,
    AiAssistants,
    Campaigns,
    Other,
}

public sealed record ChannelVisits(TrafficChannel Channel, int Visits);

/// <summary>A referring website (its domain), campaign or AI assistant (their names), with the visits it brought.</summary>
public sealed record ReferrerVisits(string Name, int Visits);

/// <summary>
/// Traffic sources for a period (US-1151, PRD-v1 sections 7/8 "Campaigns"): visits per channel,
/// and the top referring websites, campaigns and AI assistants (US-1216), most visits first. Every
/// channel except <see cref="TrafficChannel.Other"/> is present, with 0 when it brought no visits;
/// Other only when it did. For a page, these are the visits that landed on it (entered the site there).
/// When the analytics tool can't report AI assistants (Matomo before 5.5), <paramref name="AiAssistantsAvailable"/>
/// is false and the AI assistants channel is left out: unknown, not zero.
/// </summary>
public sealed record TrafficSources(
    IReadOnlyList<ChannelVisits> Channels,
    IReadOnlyList<ReferrerVisits> TopWebsites,
    IReadOnlyList<ReferrerVisits> TopCampaigns,
    IReadOnlyList<ReferrerVisits>? TopAiAssistants = null,
    bool AiAssistantsAvailable = true)
{
    public IReadOnlyList<ReferrerVisits> TopAiAssistants { get; init; } = TopAiAssistants ?? [];

    public static TrafficSources Empty { get; } = new(
        Enum.GetValues<TrafficChannel>().Where(c => c != TrafficChannel.Other).Select(c => new ChannelVisits(c, 0)).ToList(),
        [],
        []);
}
