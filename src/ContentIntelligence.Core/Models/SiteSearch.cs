namespace ContentIntelligence.Core.Models;

/// <summary>
/// One site search keyword in a period (US-1219): how often it was searched, and the share of those
/// searches (percent) after which the visitor left the site.
/// </summary>
public sealed record SearchKeyword(string Keyword, int Searches, double ExitRate);

/// <summary>
/// A page visitors opened right after a site search (US-1219), by its title: Matomo's report by URL is
/// too slow for a month of a busy site, and editors read titles more easily anyway.
/// </summary>
public sealed record PageAfterSearch(string Title, int Visits);

/// <summary>
/// The site's internal search in a period (US-1219, PRD-v1 section 7 "Engagement"): the number of
/// searches, the top keywords, the keywords that found nothing (possible content gaps) and their
/// total, and the pages visitors opened after searching. <paramref name="Enabled"/> is false when
/// site search tracking is off in the analytics tool, so the UI can say where to turn it on;
/// <paramref name="PagesAfterSearch"/> is null when the tool couldn't report them.
/// </summary>
public sealed record SiteSearchReport(
    bool Enabled,
    int Searches,
    IReadOnlyList<SearchKeyword> TopKeywords,
    int NoResultSearches,
    IReadOnlyList<SearchKeyword> NoResultKeywords,
    IReadOnlyList<PageAfterSearch>? PagesAfterSearch)
{
    public static SiteSearchReport Disabled { get; } = new(false, 0, [], 0, [], null);
}
