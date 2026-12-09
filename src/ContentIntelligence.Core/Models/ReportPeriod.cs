using System.Globalization;

namespace ContentIntelligence.Core.Models;

/// <summary>
/// The period a report covers (ADR-012): one of the <see cref="AnalyticsPeriod"/> presets, or a
/// custom range of calendar days (US-1211). Custom dates are days in the analytics site's own time
/// zone, as the presets are. An <see cref="AnalyticsPeriod"/> converts to a preset implicitly.
/// </summary>
public sealed record ReportPeriod
{
    /// <summary>The longest custom range, in days (ADR-012: a year, leap day included).</summary>
    public const int MaxCustomDays = 366;

    private ReportPeriod(AnalyticsPeriod? preset, DateOnly from, DateOnly to) => (PresetPeriod, From, To) = (preset, from, to);

    /// <summary>The preset, or null for a custom range.</summary>
    public AnalyticsPeriod? PresetPeriod { get; }

    /// <summary>The first day of a custom range; default for a preset.</summary>
    public DateOnly From { get; }

    /// <summary>The last day of a custom range (inclusive); default for a preset.</summary>
    public DateOnly To { get; }

    public bool IsCustom => PresetPeriod is null;

    /// <summary>How many days a custom range covers (1 for a single day).</summary>
    public int Days => IsCustom ? To.DayNumber - From.DayNumber + 1 : throw new InvalidOperationException("A preset has no fixed length.");

    public static ReportPeriod Preset(AnalyticsPeriod period) => new(period, default, default);

    /// <exception cref="ArgumentException"><paramref name="from"/> is after <paramref name="to"/>, or the range is longer than <see cref="MaxCustomDays"/>.</exception>
    public static ReportPeriod Custom(DateOnly from, DateOnly to)
    {
        if (from > to)
            throw new ArgumentException($"The range starts ({from:yyyy-MM-dd}) after it ends ({to:yyyy-MM-dd}).", nameof(from));
        if (to.DayNumber - from.DayNumber + 1 > MaxCustomDays)
            throw new ArgumentException($"A custom range covers at most {MaxCustomDays} days.", nameof(to));
        return new(null, from, to);
    }

    public static implicit operator ReportPeriod(AnalyticsPeriod period) => Preset(period);

    /// <summary>"Last30Days" for a preset, "custom:2026-11-01..2026-11-30" for a range: also the cache key part.</summary>
    public override string ToString() => PresetPeriod?.ToString()
        ?? string.Create(CultureInfo.InvariantCulture, $"custom:{From:yyyy-MM-dd}..{To:yyyy-MM-dd}");
}
