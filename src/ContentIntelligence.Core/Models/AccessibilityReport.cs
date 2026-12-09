namespace ContentIntelligence.Core.Models;

/// <summary>
/// Accessibility findings for a single content item, as returned by an
/// <see cref="IAccessibilityProvider"/>. Shape will grow when the
/// axe-core provider implementation lands (US-673).
/// </summary>
public sealed record AccessibilityReport(Guid ContentId);
