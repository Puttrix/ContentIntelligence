using System.Text;
using System.Text.RegularExpressions;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// The editor-first wording for Matomo's reports (ADR-017, Epic 1309 "Editor-first rules"): plain-language
/// names and one-line explanations, the key figures to show, which reports start hidden (technical, or
/// summarised by a part the tab already shows), which link to CMS pages, and what is never shown
/// (reports on individual visitors). Reports not listed keep Matomo's own name and documentation.
/// </summary>
internal static partial class MatomoReportGuide
{
    /// <summary>A section's stable id and display name, in Matomo's menu order.</summary>
    internal sealed record Section(string Id, string Name);

    /// <summary>Matomo's English category names, in its menu order, with the dashboard's ids.</summary>
    internal static readonly IReadOnlyList<(string Category, Section Section)> Sections =
    [
        ("Visitors", new("visitors", "Visitors")),
        ("Behaviour", new("behaviour", "Behaviour")),
        ("Acquisition", new("acquisition", "Acquisition")),
        ("Goals", new("goals", "Goals")),
        ("Ecommerce", new("ecommerce", "Ecommerce")),
        ("Funnels", new("funnels", "Funnels")),
        ("Forms", new("forms", "Forms")),
        ("Media", new("media", "Media")),
        ("A/B Tests", new("ab-tests", "A/B Tests")),
        ("Custom Reports", new("custom-reports", "Custom Reports")),
        ("Crashes", new("crashes", "Crashes")),
        ("AI Assistants", new("ai-assistants", "AI Assistants")),
    ];

    /// <summary>
    /// Never shown (Putte 2026-12-13, and the package's promise that only totals reach the browser):
    /// heatmaps, session recordings, user IDs and the visits log show individual visitors. "All Websites"
    /// and "API" aren't about the site.
    /// </summary>
    private static readonly HashSet<string> ExcludedCategories = new(StringComparer.OrdinalIgnoreCase)
    {
        "Heatmaps", "Session Recordings", "Heatmap", "Session Recording", "All Websites", "API", "Visitor profile", "Visits Log",
    };

    private static readonly HashSet<string> ExcludedModules = new(StringComparer.OrdinalIgnoreCase)
    {
        "Live", "UserId", "HeatmapSessionRecording", "MultiSites", "API", "ScheduledReports",
    };

    internal static bool IsExcluded(string? category, string module) =>
        ExcludedModules.Contains(module) || (category is not null && ExcludedCategories.Contains(category));

    /// <summary>The section of a Matomo category: a known one, or one made from the name (new plugins).</summary>
    internal static Section SectionFor(string category)
    {
        foreach (var (name, section) in Sections)
            if (string.Equals(name, category, StringComparison.OrdinalIgnoreCase))
                return section;
        return new(Slug(category), category);
    }

    /// <summary>Position of a section in the menu; unknown sections after the known ones.</summary>
    internal static int Order(string sectionId)
    {
        for (var i = 0; i < Sections.Count; i++)
            if (Sections[i].Section.Id == sectionId)
                return i;
        return Sections.Count;
    }

    internal static string Slug(string name)
    {
        var slug = NonAlphanumeric().Replace(name.ToLowerInvariant(), "-").Trim('-');
        return slug.Length == 0 ? "other" : slug;
    }

    /// <summary>Editor wording and defaults for one report, keyed by "Module.action".</summary>
    internal sealed record Entry(
        string? Name = null,
        string? Description = null,
        string[]? Metrics = null,
        string? Hidden = null,
        bool LinksToPages = false);

    private const string Technical = "technical";
    private const string Summarised = "summarised";

    /// <summary>
    /// Keyed by "Module.action". Hidden: <see cref="Technical"/> reports interest developers more than
    /// editors; <see cref="Summarised"/> ones repeat a part the tab already shows (traffic sources,
    /// audience, events, site search, top pages, goals). An administrator can show either.
    /// </summary>
    private static readonly Dictionary<string, Entry> Entries = new(StringComparer.Ordinal)
    {
        // Visitors
        ["VisitsSummary.get"] = new("Visits at a glance", "How many visits the site had, how long they lasted and how many pages they viewed.",
            ["nb_visits", "nb_actions", "nb_actions_per_visit", "avg_time_on_site", "bounce_rate"]),
        ["UserCountry.getCountry"] = new("Countries", "Which countries visitors came from.", Hidden: Summarised),
        ["UserCountry.getContinent"] = new("Continents", "Which parts of the world visitors came from."),
        ["UserCountry.getRegion"] = new("Regions", "Which regions or states visitors came from.", Hidden: Summarised),
        ["UserCountry.getCity"] = new("Cities", "Which cities visitors came from, as far as their location could be told."),
        ["UserLanguage.getLanguage"] = new("Browser languages", "The language visitors' browsers are set to: a hint of which languages to write content in."),
        ["UserLanguage.getLanguageCode"] = new("Language codes", "Browser languages with their regional variant (e.g. en-gb).", Hidden: Technical),
        ["DevicesDetection.getType"] = new("Device types", "Whether visitors used a phone, a tablet or a computer.", Hidden: Summarised),
        ["DevicesDetection.getBrand"] = new("Device brands", "The makers of visitors' devices.", Hidden: Technical),
        ["DevicesDetection.getModel"] = new("Device models", "The exact device models visitors used.", Hidden: Technical),
        ["Resolution.getResolution"] = new("Screen sizes", "Visitors' screen resolutions.", Hidden: Technical),
        ["DevicesDetection.getOsFamilies"] = new("Operating systems", "Windows, macOS, iOS, Android and others.", Hidden: Summarised),
        ["DevicesDetection.getOsVersions"] = new("Operating system versions", "The exact operating system versions visitors used.", Hidden: Technical),
        ["DevicesDetection.getBrowsers"] = new("Browsers", "Which web browsers visitors used.", Hidden: Summarised),
        ["DevicesDetection.getBrowserVersions"] = new("Browser versions", "The exact browser versions visitors used.", Hidden: Technical),
        ["DevicesDetection.getBrowserEngines"] = new("Browser engines", "The engine behind each browser (Blink, WebKit, Gecko).", Hidden: Technical),
        ["DevicePlugins.getPlugin"] = new("Browser plugins", "Browser features such as PDF viewing and cookies.", Hidden: Technical),
        ["Resolution.getConfiguration"] = new("Device configurations", "Combinations of operating system, browser and screen size.", Hidden: Technical),
        ["VisitTime.getVisitInformationPerLocalTime"] = new("Visits by visitors' local time", "The hour of the day in the visitor's own time zone: when people read."),
        ["VisitTime.getVisitInformationPerServerTime"] = new("Visits by hour", "The hour of the day in the site's time zone: a hint of when to publish."),
        ["VisitTime.getByDayOfWeek"] = new("Visits by weekday", "Which days of the week the site is busiest."),

        // Behaviour
        ["Actions.get"] = new("Page views at a glance", "Page views, downloads, outbound links and searches in the period.",
            ["nb_pageviews", "nb_uniq_pageviews", "nb_downloads", "nb_outlinks", "nb_searches"]),
        ["Actions.getPageUrls"] = new("Pages", "Every page that was viewed, most viewed first.", ["nb_hits", "avg_time_on_page", "bounce_rate"],
            Hidden: Summarised, LinksToPages: true),
        ["Actions.getEntryPageUrls"] = new("Landing pages", "The pages visits started on: the site's front doors.", ["entry_nb_visits", "entry_bounce_count", "bounce_rate"],
            LinksToPages: true),
        ["Actions.getEntryPageTitles"] = new("Landing page titles", "The same, by page title."),
        ["Actions.getExitPageUrls"] = new("Exit pages", "The pages visits ended on. A high exit rate on a page meant to lead on is worth a look.",
            ["exit_nb_visits", "exit_rate"], LinksToPages: true),
        ["Actions.getExitPageTitles"] = new("Exit page titles", "The same, by page title."),
        ["Actions.getPageTitles"] = new("Page titles", "Pages by their title: useful when one page is reached by several URLs.", ["nb_hits", "avg_time_on_page", "bounce_rate"]),
        ["Actions.getSiteSearchKeywords"] = new("Search terms", "What visitors searched for on the site.", Hidden: Summarised),
        ["Actions.getSiteSearchNoResultKeywords"] = new("Searches that found nothing", "Search terms with no results: possible content gaps.", Hidden: Summarised),
        ["Actions.getSiteSearchCategories"] = new("Search categories", "The categories visitors searched in, when the site search has them."),
        ["Actions.getPageUrlsFollowingSiteSearch"] = new("Pages opened after searching", "Where visitors went from the search results.", LinksToPages: true),
        ["Actions.getPageTitlesFollowingSiteSearch"] = new("Page titles opened after searching", "The same, by page title.", Hidden: Summarised),
        ["Actions.getOutlinks"] = new("Links to other sites", "Links visitors followed to other websites."),
        ["Actions.getDownloads"] = new("Downloads", "Files visitors downloaded."),
        ["Events.getCategory"] = new("Event categories", "Tracked interactions (videos, clicks, forms) by category.", Hidden: Summarised),
        ["Events.getAction"] = new("Event actions", "Tracked interactions by what was done.", Hidden: Summarised),
        ["Events.getName"] = new("Event names", "Tracked interactions by name.", Hidden: Summarised),
        ["Contents.getContentNames"] = new("Content blocks", "Tracked content blocks (banners, teasers): how often each was seen and clicked."),
        ["Contents.getContentPieces"] = new("Content pieces", "The images or texts inside tracked content blocks.", Hidden: Technical),
        ["VisitorInterest.getNumberOfVisitsPerVisitDuration"] = new("How long visits last", "Visits grouped by length: are people reading or bouncing?"),
        ["VisitorInterest.getNumberOfVisitsPerPage"] = new("Pages per visit", "Visits grouped by how many pages they viewed."),
        ["VisitorInterest.getNumberOfVisitsByVisitCount"] = new("Returning visits", "Visits grouped by how many times the visitor had been before."),
        ["VisitorInterest.getNumberOfVisitsByDaysSinceLast"] = new("Days since last visit", "How long returning visitors stayed away.", Hidden: Technical),
        ["VisitFrequency.get"] = new("New and returning visitors", "How visits from new and returning visitors compare.",
            ["nb_visits_new", "nb_visits_returning", "avg_time_on_site_new", "avg_time_on_site_returning", "bounce_rate_new", "bounce_rate_returning"]),
        ["PagePerformance.get"] = new("Page speed", "How long pages take to load and show. Slow pages lose readers.",
            ["avg_page_load_time", "avg_time_network", "avg_time_server", "avg_time_dom_completion"]),

        // Acquisition
        ["Referrers.get"] = new("Where visits came from, at a glance", "Visits by kind of source: search, other websites, social, AI assistants, campaigns, direct.",
            ["Referrers_visitorsFromSearchEngines", "Referrers_visitorsFromDirectEntry", "Referrers_visitorsFromWebsites",
             "Referrers_visitorsFromSocialNetworks", "Referrers_visitorsFromAIAssistants", "Referrers_visitorsFromCampaigns"]),
        ["Referrers.getReferrerType"] = new("Channels", "Visits by kind of source.", Hidden: Summarised),
        ["Referrers.getAll"] = new("All sources", "Every source of visits in one list."),
        ["Referrers.getKeywords"] = new("Search keywords", "What people searched for in search engines. Most engines hide it, so expect \"Keyword not defined\"."),
        ["Referrers.getSearchEngines"] = new("Search engines", "Which search engines sent visitors."),
        ["Referrers.getWebsites"] = new("Websites", "Other websites that linked visitors here.", Hidden: Summarised),
        ["Referrers.getSocials"] = new("Social networks", "Visits from social networks."),
        ["Referrers.getCampaigns"] = new("Campaigns", "Visits from tagged campaigns (newsletters, ads).", Hidden: Summarised),
        ["Referrers.getAIAssistants"] = new("AI assistants", "Visitors who came from AI assistants such as ChatGPT or Perplexity.", Hidden: Summarised),

        // Goals and ecommerce
        ["Goals.get"] = new(Description: "Conversions, conversion rate and revenue for the period.",
            Metrics: ["nb_conversions", "conversion_rate", "revenue", "nb_visits_converted"]),
        ["Goals.getVisitsUntilConversion"] = new(Description: "How many visits it took before people converted."),
        ["Goals.getDaysToConversion"] = new(Description: "How many days it took before people converted."),
        ["Goals.getItemsName"] = new("Products sold", "Products sold, with revenue and quantity.", ["revenue", "quantity", "orders"]),
        ["Goals.getItemsSku"] = new("Products by SKU", "Products sold, by stock-keeping unit.", ["revenue", "quantity", "orders"], Hidden: Technical),
        ["Goals.getItemsCategory"] = new("Product categories", "Revenue and quantity per product category.", ["revenue", "quantity", "orders"]),

        // AI assistants (Matomo 5.4+/6)
        ["BotTracking.get"] = new("AI chatbots at a glance", "How often AI chatbots fetched the site's content to answer people's questions."),
        ["BotTracking.getAIChatbotRequests"] = new("AI chatbots", "Which AI chatbots fetched content, and how often."),
        ["BotTracking.getAIChatbotContentPages"] = new("Pages AI chatbots read", "The pages AI chatbots fetched most: what AI answers are built from.",
            ["requests", "page_not_found_404_requests"], LinksToPages: true),
        ["BotTracking.getAIChatbotContentDocuments"] = new("Documents AI chatbots read", "Files (such as PDFs) AI chatbots fetched."),
        ["BotTracking.getAIChatbotBrokenContent"] = new("Broken pages AI chatbots found", "Pages and documents AI chatbots asked for that didn't load: worth fixing.", LinksToPages: true),
        ["BotTracking.getAIChatbotHumanFavouredPages"] = new("Pages people prefer", "Pages people visit much more than AI chatbots fetch them.", LinksToPages: true),
        ["BotTracking.getAIChatbotAIFavouredPages"] = new("Pages AI prefers", "Pages AI chatbots fetch much more than people visit them.", LinksToPages: true),
        ["AIAgents.get"] = new("AI agent visits", "Visits by AI agents that browse the site on someone's behalf, next to visits by people.",
            ["nb_visits_ai_agent", "nb_visits_human", "avg_time_on_site_ai_agent", "avg_time_on_site_human"]),

        // Premium and bundled plugins (Matomo Cloud, Marketplace): only when the site's Matomo has them.
        ["Provider.getProvider"] = new("Internet providers", "Which internet providers visitors used.", Hidden: Technical),
        ["UsersFlow.getUsersFlowPretty"] = new("Paths through the site", "The order in which visitors went from page to page.", Hidden: Technical),
        ["MarketingCampaignsReporting.getName"] = new("Campaigns", "Visits from tagged campaigns (newsletters, ads), by campaign name."),
        ["MarketingCampaignsReporting.getSourceMedium"] = new("Campaign sources", "Where campaign visits came from, such as \"newsletter - email\"."),
        ["MarketingCampaignsReporting.getKeyword"] = new("Campaign keywords", "Visits from campaigns, by the campaign's keyword.", Hidden: Technical),
        ["MarketingCampaignsReporting.getSource"] = new("Campaign sources only", "Visits from campaigns, by source.", Hidden: Summarised),
        ["MarketingCampaignsReporting.getMedium"] = new("Campaign mediums", "Visits from campaigns, by medium (email, cpc).", Hidden: Summarised),
        ["MarketingCampaignsReporting.getContent"] = new("Campaign content", "Visits from campaigns, by the campaign's content tag.", Hidden: Technical),
        ["MarketingCampaignsReporting.getId"] = new("Campaign ids", "Visits from campaigns, by campaign id.", Hidden: Technical),
        ["MarketingCampaignsReporting.getGroup"] = new("Campaign groups", "Visits from campaigns, by campaign group.", Hidden: Technical),
        ["MarketingCampaignsReporting.getPlacement"] = new("Campaign placements", "Visits from campaigns, by placement.", Hidden: Technical),
        ["Funnels.getFunnelsSummary"] = new("Funnels", "Each funnel's entries, conversions and conversion rate: where visitors drop off on the way to a goal.",
            ["funnel_sum_entries", "funnel_nb_conversions", "funnel_conversion_rate", "funnel_abandonment_rate"]),
        ["FormAnalytics.get"] = new("Forms at a glance", "How many visitors saw, started and submitted the site's forms.",
            ["nb_form_viewers", "nb_form_starters", "nb_form_submitters", "nb_form_conversions", "form_starters_rate", "form_conversion_rate"]),
        ["FormAnalytics.getSummary"] = new("Forms", "Each form's viewers, starters and submitters: forms people start but don't send need a look.",
            ["nb_form_viewers", "nb_form_starters", "nb_form_submitters", "form_conversion_rate"]),
        ["FormAnalytics.getPageUrls"] = new(Description: "The pages the form is on, with its views, starts and submissions on each.",
            Metrics: ["nb_form_views", "nb_form_starts", "nb_form_submissions"], LinksToPages: true),
        ["MediaAnalytics.get"] = new("Video and audio at a glance", "How often media was shown, played and finished.",
            ["nb_impressions", "nb_plays", "play_rate", "nb_finishes", "finish_rate", "sum_total_time_watched"]),
        ["MediaAnalytics.getVideoTitles"] = new("Videos", "Which videos were played, and how often people watched them to the end.", ["nb_plays", "nb_impressions", "nb_finishes"]),
        ["MediaAnalytics.getAudioTitles"] = new("Audio", "Which audio was played, and how often people listened to the end.", ["nb_plays", "nb_impressions", "nb_finishes"]),
        ["MediaAnalytics.getVideoResources"] = new("Video files", "Plays per video file address.", Hidden: Technical),
        ["MediaAnalytics.getAudioResources"] = new("Audio files", "Plays per audio file address.", Hidden: Technical),
        ["MediaAnalytics.getGroupedVideoResources"] = new("Video files, grouped", "Plays per video file address, grouped.", Hidden: Technical),
        ["MediaAnalytics.getGroupedAudioResources"] = new("Audio files, grouped", "Plays per audio file address, grouped.", Hidden: Technical),
        ["MediaAnalytics.getVideoHours"] = new("Video plays by hour", "When in the day videos were played.", Hidden: Summarised),
        ["MediaAnalytics.getAudioHours"] = new("Audio plays by hour", "When in the day audio was played.", Hidden: Summarised),
        ["MediaAnalytics.getVideoResolutions"] = new("Video resolutions", "Plays per video resolution.", Hidden: Technical),
        ["MediaAnalytics.getPlayer"] = new("Media players", "Plays per media player.", Hidden: Technical),
    };

    /// <summary>Matomo's sub-headings in plain words; others are shown as Matomo names them.</summary>
    private static readonly Dictionary<string, string> GroupNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Entry pages"] = "Landing pages",
        ["Page titles"] = "Pages",
        ["Outlinks"] = "Links and downloads",
        ["Downloads"] = "Links and downloads",
        ["Site Search"] = "Site search",
        ["Contents"] = "Content blocks",
        ["Performance"] = "Page speed",
        ["All Channels"] = "Channels",
        ["Search Engines & Keywords"] = "Search engines",
        ["Websites"] = "Other websites",
        ["Social Networks"] = "Social networks",
        ["AI Assistants"] = "AI assistants",
        ["AI Chatbots Overview"] = "AI chatbots",
        ["AI Chatbots Content Requests"] = "What AI chatbots read",
        ["AI Agents Overview"] = "AI agents",
    };

    /// <summary>A report's sub-heading: Matomo's, in plain words; null for none.</summary>
    internal static string? GroupName(string? subcategory) =>
        string.IsNullOrWhiteSpace(subcategory) || subcategory == "None" ? null
            : GroupNames.TryGetValue(subcategory, out var name) ? name : subcategory;

    /// <summary>
    /// Matomo names per-item reports "&lt;item&gt; - &lt;report&gt;" (a goal, form, funnel or ecommerce
    /// order type): the dashboard groups them by item, with these plain names for the report.
    /// </summary>
    private static readonly Dictionary<string, string> ItemReportNames = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Forms Overview"] = "At a glance",
        ["Page URLs"] = "Pages with this form",
        ["Visits to Conversion"] = "Visits before converting",
        ["Days to Conversion"] = "Days before converting",
    };

    /// <summary>
    /// The group and name of a per-item report (one with parameters), from Matomo's name:
    /// 'Form "contact" - Forms Overview' → ('Form "contact"', "At a glance");
    /// "Goal Newsletter" → ("Newsletter", "At a glance").
    /// </summary>
    internal static (string Group, string Name) ItemGroupAndName(string originalName)
    {
        var split = originalName.LastIndexOf(" - ", StringComparison.Ordinal);
        if (split > 0)
        {
            var report = originalName[(split + 3)..].Trim();
            return (originalName[..split].Trim(), ItemReportNames.TryGetValue(report, out var plain) ? plain : report);
        }
        var item = originalName.StartsWith("Goal ", StringComparison.Ordinal) ? originalName[5..].Trim() : originalName;
        return (item, "At a glance");
    }

    internal static Entry? Find(string module, string action) =>
        Entries.TryGetValue($"{module}.{action}", out var entry) ? entry : null;

    /// <summary>Count figures, in order of preference, for a table's main column and its share.</summary>
    internal static readonly string[] MainMetrics =
    [
        "nb_visits", "nb_hits", "nb_conversions", "nb_events", "nb_pageviews", "hits", "nb_plays", "nb_impressions",
        "nb_form_views", "nb_form_viewers", "funnel_sum_entries", "nb_crashes", "nb_crash_occurrences", "nb_uniq_visitors", "entry_nb_visits", "exit_nb_visits", "requests", "revenue",
    ];

    /// <summary>Second and third columns for a table, in order of preference, when the guide names none.</summary>
    internal static readonly string[] SecondaryMetrics =
    [
        "conversion_rate", "bounce_rate", "avg_time_on_page", "avg_time_on_site", "exit_rate", "revenue",
        "nb_actions_per_visit", "sum_event_value", "avg_event_value", "nb_visits_converted",
    ];

    /// <summary>Plain text from Matomo's documentation, which can contain HTML; null when empty.</summary>
    internal static string? PlainText(string? html)
    {
        if (string.IsNullOrWhiteSpace(html))
            return null;
        var text = Tags().Replace(html.Replace("<br />", " ").Replace("<br/>", " ").Replace("<br>", " "), "");
        text = System.Net.WebUtility.HtmlDecode(text);
        text = Spaces().Replace(text, " ").Trim();
        if (text.Length <= 280)
            return text.Length == 0 ? null : text;
        // Keep it to the first sentences: the dashboard shows one line.
        var cut = text.LastIndexOf(". ", 280, StringComparison.Ordinal);
        return cut > 40 ? text[..(cut + 1)] : new StringBuilder(text[..277]).Append('…').ToString();
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAlphanumeric();

    [GeneratedRegex("<[^>]*>")]
    private static partial Regex Tags();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
