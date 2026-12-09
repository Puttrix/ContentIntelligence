namespace ContentIntelligence.Application.Events;

/// <summary>
/// Event settings (US-1218), from the <c>ContentIntelligence:Events</c> config section.
/// </summary>
public sealed class EventsOptions
{
    public const string SectionName = "ContentIntelligence:Events";

    /// <summary>
    /// Event categories to highlight as conversion-like, e.g. <c>Form</c> for form submits (matched
    /// case-insensitively). Their events are totalled and their rows marked. None by default.
    /// </summary>
    public string[] HighlightCategories { get; set; } = [];

    /// <summary>
    /// Whether an event category is one of <see cref="HighlightCategories"/>.
    /// </summary>
    public bool IsHighlighted(string category) =>
        HighlightCategories.Any(c => string.Equals(c.Trim(), category, StringComparison.OrdinalIgnoreCase));
}
