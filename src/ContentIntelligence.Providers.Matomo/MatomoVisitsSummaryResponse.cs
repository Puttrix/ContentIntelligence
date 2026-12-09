using System.Text.Json.Serialization;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// Deserializes Matomo's VisitsSummary.get response for a single period
/// (period=day&amp;date=today). nb_actions approximates page views - it
/// also counts events/downloads/outlinks, which is a known simplification
/// until a dedicated Actions.get call is worth the extra round trip.
/// bounce_rate from Matomo is a "X%" string — BounceRate in SiteSummary is
/// computed from bounce_count / nb_visits instead to keep parsing simple.
/// </summary>
internal sealed class MatomoVisitsSummaryResponse
{
    [JsonPropertyName("nb_visits")]
    public int NbVisits { get; set; }

    [JsonPropertyName("nb_actions")]
    public int NbActions { get; set; }

    /// <summary>Absent for periods Matomo doesn't compute unique visitors for (US-1154).</summary>
    [JsonPropertyName("nb_uniq_visitors")]
    public int? NbUniqVisitors { get; set; }

    [JsonPropertyName("nb_visits_converted")]
    public int NbVisitsConverted { get; set; }

    [JsonPropertyName("bounce_count")]
    public int BounceCount { get; set; }

    /// <summary>Average time on site in seconds (e.g. 266 = 4m 26s).</summary>
    [JsonPropertyName("avg_time_on_site")]
    public int AvgTimeOnSite { get; set; }

    /// <summary>Set when Matomo returns an error object instead of a summary, e.g. invalid token.</summary>
    [JsonPropertyName("result")]
    public string? Result { get; set; }

    [JsonPropertyName("message")]
    public string? Message { get; set; }
}
