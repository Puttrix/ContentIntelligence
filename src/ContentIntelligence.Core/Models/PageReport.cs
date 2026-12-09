namespace ContentIntelligence.Core.Models;

/// <summary>
/// Aggregates the Performance/SEO/Accessibility findings for a single content
/// item into the input an <see cref="IAiProvider"/> explains (ADR-003).
/// Optional members because not every report is available on every call.
/// </summary>
public sealed record PageReport(
    Guid ContentId,
    PageAnalytics? Analytics,
    SeoReport? Seo,
    AccessibilityReport? Accessibility);
