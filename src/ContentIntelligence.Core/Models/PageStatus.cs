namespace ContentIntelligence.Core.Models;

/// <summary>How a page is doing (US-1214). NotEnoughData means "can't judge", never "fine".</summary>
public enum PageStatusLevel
{
    Healthy,
    Watch,
    NeedsAttention,
    NotEnoughData,
}

/// <summary>
/// One plain-language reason behind a <see cref="PageStatus"/>, e.g. "Visits down 38% vs the
/// previous 30 days". <paramref name="Code"/> is stable for the UI and tests; <paramref name="Text"/>
/// is for editors.
/// </summary>
public sealed record PageStatusReason(string Code, PageStatusLevel Level, string Text);

/// <summary>
/// A page's status with its reasons, most severe first (US-1214, PRD-v1 section 7: judge whether a
/// page is actually working). Rule-based for now (ADR-013).
/// </summary>
public sealed record PageStatus(PageStatusLevel Level, IReadOnlyList<PageStatusReason> Reasons);
