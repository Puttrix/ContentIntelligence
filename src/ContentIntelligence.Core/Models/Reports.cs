namespace ContentIntelligence.Core.Models;

/// <summary>
/// The report sections an analytics site offers (ADR-017, Epic 1309), in the analytics tool's menu
/// order: one dashboard tab per section. Only sections with at least one report are listed.
/// </summary>
public sealed record ReportCatalog(IReadOnlyList<ReportSection> Sections)
{
    public static ReportCatalog Empty { get; } = new([]);

    /// <summary>The report with <paramref name="reportId"/>, or null when the site doesn't offer it.</summary>
    public ReportInfo? Find(string reportId) =>
        Sections.SelectMany(s => s.Reports).FirstOrDefault(r => r.Id == reportId);
}

/// <summary>
/// One section, e.g. "Visitors". <see cref="Id"/> is stable ("visitors", "ai-assistants") and is what
/// settings and the dashboard's URL use; <see cref="Name"/> is for display.
/// </summary>
public sealed record ReportSection(string Id, string Name, IReadOnlyList<ReportInfo> Reports);

/// <summary>
/// One report in a section (ADR-017). <see cref="Id"/> is opaque and stable for the provider.
/// <see cref="Name"/> and <see cref="Description"/> are worded for editors; <see cref="OriginalName"/>
/// is the analytics tool's own name, shown small for reference. <see cref="Group"/> is the
/// sub-heading the report sits under (e.g. "Locations"), or null.
/// </summary>
/// <param name="Single">True when the report is one row of figures (e.g. an overview), not a table.</param>
/// <param name="Dimension">What each row is ("Country", "Page URL"); null for a single row.</param>
/// <param name="Metrics">The figures shown, most important first: the key figures only, not every column.</param>
/// <param name="HiddenByDefault">Hidden until an administrator shows it (technical, or repeats a summary).</param>
/// <param name="HiddenReason">Why it starts hidden: "technical" or "summarised"; null when shown.</param>
/// <param name="LinksToPages">True when row labels are page URL paths, so rows can link to the CMS page.</param>
public sealed record ReportInfo(
    string Id,
    string SectionId,
    string? Group,
    string Name,
    string OriginalName,
    string? Description,
    bool Single,
    string? Dimension,
    IReadOnlyList<ReportMetric> Metrics,
    bool HiddenByDefault = false,
    string? HiddenReason = null,
    bool LinksToPages = false);

/// <summary>One figure of a report, with how to format it.</summary>
public sealed record ReportMetric(string Id, string Name, MetricKind Kind, string? Description = null);

public enum MetricKind
{
    Number,

    /// <summary>A fraction: 0.25 is 25 %.</summary>
    Percent,

    /// <summary>Seconds.</summary>
    Duration,

    /// <summary>In the site's currency (<see cref="ReportData.Currency"/>).</summary>
    Money,
}

/// <summary>
/// A report's figures for a period (ADR-017): the rows, most important first, each value keyed by
/// <see cref="ReportMetric.Id"/> (null when the tool didn't report it), and the totals the tool gives
/// for the whole report. For a <see cref="ReportInfo.Single"/> report there are no rows, only totals.
/// <see cref="HasMore"/> is true when the report has more rows than were asked for.
/// </summary>
public sealed record ReportData(
    ReportInfo Report,
    IReadOnlyList<ReportRow> Rows,
    IReadOnlyDictionary<string, double?> Totals,
    bool HasMore = false,
    string? Currency = null);

/// <summary>One row: its label, its values keyed by metric id, and its share (0..1) of the report's main figure.</summary>
public sealed record ReportRow(string Label, IReadOnlyDictionary<string, double?> Values, double? Share = null);
