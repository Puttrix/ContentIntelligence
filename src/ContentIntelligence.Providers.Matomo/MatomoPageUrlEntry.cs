using System.Text.Json.Serialization;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// Deserializes one row of Matomo's Actions.getPageUrls response
/// (flat=1, so no nested folder hierarchy) or Actions.getPageUrl. nb_hits is used as the page
/// views figure, matching how nb_actions is used for site-wide page
/// views in MatomoVisitsSummaryResponse. bounce_rate comes back as a
/// formatted "X%" string, same as VisitsSummary.get. Counters may come as numbers or strings
/// ("12"), as elsewhere in Matomo's API, so both are read (US-1356).
/// </summary>
[JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)]
internal sealed class MatomoPageUrlEntry
{
    [JsonPropertyName("label")]
    public string? Label { get; set; }

    [JsonPropertyName("url")]
    public string? Url { get; set; }

    [JsonPropertyName("nb_hits")]
    public int NbHits { get; set; }

    /// <summary>Absent for periods Matomo doesn't compute unique visitors for (US-1154).</summary>
    [JsonPropertyName("nb_uniq_visitors")]
    public int? NbUniqVisitors { get; set; }

    [JsonPropertyName("bounce_rate")]
    public string? BounceRate { get; set; }

    // Also returned by Actions.getPageUrl (one page, US-671).
    [JsonPropertyName("nb_visits")]
    public int NbVisits { get; set; }

    [JsonPropertyName("avg_time_on_page")]
    public int AvgTimeOnPage { get; set; }

    [JsonPropertyName("exit_rate")]
    public string? ExitRate { get; set; }
}
