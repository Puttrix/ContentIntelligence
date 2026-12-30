using System.Globalization;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Assistant;

/// <summary>Reads the period a model asks for (a preset name or yyyy-MM-dd..yyyy-MM-dd) and describes it.</summary>
public static class AssistantPeriod
{
    /// <summary>The dashboard's default (US-1381).</summary>
    public const AnalyticsPeriod Default = AnalyticsPeriod.LastMonth;

    public static bool TryParse(string? text, out ReportPeriod period, out string error)
    {
        (period, error) = (Default, "");
        if (string.IsNullOrWhiteSpace(text))
            return true;
        var t = text.Trim();
        var parts = t.Split("..", StringSplitOptions.TrimEntries);
        if (parts.Length == 2)
        {
            if (!DateOnly.TryParseExact(parts[0], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var from)
                || !DateOnly.TryParseExact(parts[1], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var to))
            {
                error = "A date range must be yyyy-MM-dd..yyyy-MM-dd, for example 2026-11-01..2026-11-30.";
                return false;
            }
            error = (from, to) switch
            {
                var (f, e) when f > e => "The range's first day is after its last day.",
                var (_, e) when e > DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1) => "The range must not end in the future.",
                var (f, e) when e.DayNumber - f.DayNumber + 1 > ReportPeriod.MaxCustomDays => $"A range covers at most {ReportPeriod.MaxCustomDays} days.",
                _ => "",
            };
            if (error.Length > 0)
                return false;
            period = ReportPeriod.Custom(from, to);
            return true;
        }
        var key = new string(t.Where(char.IsLetterOrDigit).ToArray()).ToLowerInvariant();
        foreach (var preset in Enum.GetValues<AnalyticsPeriod>())
            if (preset.ToString().ToLowerInvariant() == key)
            {
                period = preset;
                return true;
            }
        error = $"Unknown period \"{t}\". Use today, yesterday, last7days, last30days, thisMonth, lastWeek, lastMonth, or yyyy-MM-dd..yyyy-MM-dd.";
        return false;
    }

    public static string Describe(ReportPeriod period) => period.PresetPeriod switch
    {
        AnalyticsPeriod.Today => "today (so far)",
        AnalyticsPeriod.Yesterday => "yesterday",
        AnalyticsPeriod.Last7Days => "the last 7 days (to yesterday)",
        AnalyticsPeriod.Last30Days => "the last 30 days (to yesterday)",
        AnalyticsPeriod.ThisMonth => "this month (so far)",
        AnalyticsPeriod.LastWeek => "last week (Monday to Sunday)",
        AnalyticsPeriod.LastMonth => "last month (the previous calendar month)",
        _ => $"{period.From:yyyy-MM-dd} to {period.To:yyyy-MM-dd}",
    };
}
