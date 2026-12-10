namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// Config-driven so the same provider works against Matomo Cloud or a
/// self-hosted instance (TRD section 6-7). ApiToken must be a read-only
/// Matomo API token - never logged, never sent as a query-string parameter
/// (Matomo supports posting it in the request body specifically to avoid
/// it leaking into web server access logs).
/// Read from <c>ContentIntelligence:Matomo</c>; the old <c>Matomo</c> section still works (ADR-012).
/// </summary>
public sealed class MatomoOptions
{
    public const string SectionName = "ContentIntelligence:Matomo";

    /// <summary>The section used before ADR-012; read when the new one is absent, with a warning.</summary>
    public const string LegacySectionName = "Matomo";

    public required string BaseUrl { get; set; }

    /// <summary>The default site's Matomo idSite; also the only site when <see cref="Sites"/> is empty.</summary>
    public required int SiteId { get; set; }

    public required string ApiToken { get; set; }

    /// <summary>
    /// Several sites (US-1212, ADR-012). The site whose <see cref="MatomoSiteOptions.SiteId"/> equals
    /// <see cref="SiteId"/> is the default, otherwise the first.
    /// </summary>
    public List<MatomoSiteOptions> Sites { get; set; } = [];

    /// <summary>
    /// GitHub issue #6 (US-1233): Matomo records whatever URL form was requested, so "/about",
    /// "/about/" and "/about/index" can be separate rows for one page. When true (the default) they
    /// count as one page: one row in Top pages and "needs attention", and summed in the Insights tab.
    /// False shows Matomo's rows as they are.
    /// </summary>
    public bool MergeUrlForms { get; set; } = true;
}

/// <summary>One site in <see cref="MatomoOptions.Sites"/>.</summary>
public sealed class MatomoSiteOptions
{
    /// <summary>The site's key in the API (<c>site=</c>); defaults to <see cref="SiteId"/> as text.</summary>
    public string? Key { get; set; }

    /// <summary>The name in the dashboard's site selector; defaults to the key.</summary>
    public string? Name { get; set; }

    public int SiteId { get; set; }

    /// <summary>The site's public URL, for display.</summary>
    public string? SiteUrl { get; set; }

    /// <summary>The CMS content root of the site; read by the CMS adapter only (ADR-012).</summary>
    public string? RootContentKey { get; set; }

    /// <summary>This site's own Matomo instance, e.g. another Matomo Cloud account; defaults to the top-level one.</summary>
    public string? BaseUrl { get; set; }

    /// <summary>This site's own Matomo token; defaults to the top-level one. Keep it in a secret store.</summary>
    public string? ApiToken { get; set; }
}
