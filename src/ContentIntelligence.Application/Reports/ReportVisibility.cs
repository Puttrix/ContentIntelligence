using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Application.Reports;

/// <summary>
/// Which report sections and reports to show (ADR-017, US-1314), from the
/// <c>ContentIntelligence:Reports</c> config section. Ids are section ids (<c>visitors</c>) or report ids
/// (<c>UserCountry.getCity</c>), matched case-insensitively.
/// </summary>
/// <example>
/// <code>
/// "ContentIntelligence": { "Reports": {
///   "Hide": [ "ecommerce" ],
///   "Show": [ "Resolution.getResolution" ],
///   "Sites": { "shop": { "Show": [ "ecommerce" ] } } } }
/// </code>
/// </example>
public sealed class ReportVisibilityOptions
{
    public const string SectionName = "ContentIntelligence:Reports";

    /// <summary>Sections or reports to hide on every site.</summary>
    public string[] Hide { get; set; } = [];

    /// <summary>Sections or reports to show on every site, e.g. a report that starts hidden.</summary>
    public string[] Show { get; set; } = [];

    /// <summary>Per site (by site key): overrides <see cref="Hide"/> and <see cref="Show"/> for that site.</summary>
    public Dictionary<string, ReportVisibilitySiteOptions> Sites { get; set; } = new(StringComparer.OrdinalIgnoreCase);
}

public sealed class ReportVisibilitySiteOptions
{
    public string[] Hide { get; set; } = [];

    public string[] Show { get; set; } = [];
}

/// <summary>Where an item's visibility comes from, weakest first (ADR-017).</summary>
public enum VisibilitySource
{
    /// <summary>The built-in editor default: technical and summarised reports hidden, the rest shown.</summary>
    Default,

    /// <summary><c>ContentIntelligence:Reports:Hide</c>/<c>Show</c>.</summary>
    Config,

    /// <summary><c>ContentIntelligence:Reports:Sites:&lt;key&gt;:Hide</c>/<c>Show</c>.</summary>
    SiteConfig,

    /// <summary>The settings screen, stored in the CMS.</summary>
    Settings,
}

/// <summary>Whether one section or report is shown, and why.</summary>
public sealed record VisibilityState(bool Visible, VisibilitySource Source);

/// <summary>A section with its visibility and its reports' visibility.</summary>
public sealed record SectionVisibility(ReportSection Section, VisibilityState State, IReadOnlyList<(ReportInfo Report, VisibilityState State)> Reports);

/// <summary>
/// Resolves visibility (ADR-017): built-in default, then all-sites config, then the site's config, then
/// the settings screen's overrides; each later step overrides the earlier ones. A hidden section hides
/// its reports whatever their own state; a report's own state is still reported, for the settings screen.
/// </summary>
public static class ReportVisibility
{
    public static IReadOnlyList<SectionVisibility> Resolve(
        ReportCatalog catalog, ReportVisibilityOptions? options, string siteKey, IReadOnlyDictionary<string, bool>? overrides)
    {
        options ??= new ReportVisibilityOptions();
        var site = options.Sites.TryGetValue(siteKey, out var s) ? s : null;
        var settings = overrides is null ? null : new Dictionary<string, bool>(overrides, StringComparer.OrdinalIgnoreCase);

        VisibilityState State(string id, bool defaultVisible)
        {
            var state = new VisibilityState(defaultVisible, VisibilitySource.Default);
            if (Contains(options.Hide, id)) state = new(false, VisibilitySource.Config);
            if (Contains(options.Show, id)) state = new(true, VisibilitySource.Config);
            if (site is not null && Contains(site.Hide, id)) state = new(false, VisibilitySource.SiteConfig);
            if (site is not null && Contains(site.Show, id)) state = new(true, VisibilitySource.SiteConfig);
            if (settings is not null && settings.TryGetValue(id, out var visible)) state = new(visible, VisibilitySource.Settings);
            return state;
        }

        return catalog.Sections
            .Select(section => new SectionVisibility(
                section,
                State(section.Id, defaultVisible: true),
                section.Reports.Select(r => (r, State(r.Id, defaultVisible: !r.HiddenByDefault))).ToList()))
            .ToList();
    }

    /// <summary>The catalogue as the dashboard sees it: visible sections with their visible reports; empty sections left out.</summary>
    public static ReportCatalog Visible(IReadOnlyList<SectionVisibility> resolved) => new(resolved
        .Where(s => s.State.Visible)
        .Select(s => s.Section with { Reports = s.Reports.Where(r => r.State.Visible).Select(r => r.Report).ToList() })
        .Where(s => s.Reports.Count > 0)
        .ToList());

    /// <summary>Whether a report may be fetched: it is in the catalogue, visible, and so is its section.</summary>
    public static bool IsVisible(IReadOnlyList<SectionVisibility> resolved, string reportId) =>
        resolved.Any(s => s.State.Visible && s.Reports.Any(r => r.State.Visible && r.Report.Id == reportId));

    private static bool Contains(string[] ids, string id) =>
        ids.Any(x => string.Equals(x?.Trim(), id, StringComparison.OrdinalIgnoreCase));
}
