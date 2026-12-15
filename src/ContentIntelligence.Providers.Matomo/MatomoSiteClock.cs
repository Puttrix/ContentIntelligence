using System.Globalization;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// "Today" as the Matomo site sees it, and the date ranges for comparison windows (US-1145).
/// Matomo's magic dates ("today", "previous7") are evaluated in the site's time zone, so the
/// explicit dates for earlier windows must be too. Singleton: the time zone is asked for once,
/// and only a successful lookup is kept; a failed one (it throws) is retried next time (US-1355).
/// </summary>
public sealed class MatomoSiteClock(TimeProvider time)
{
    private TimeZoneInfo? _zone;

    /// <param name="fetchZone">Reads the site's time zone from Matomo (e.g. "Europe/Stockholm", "UTC+2").</param>
    public async Task<DateOnly> TodayAsync(Func<Task<string?>> fetchZone) =>
        DateOnly.FromDateTime(await NowAsync(fetchZone));

    /// <summary>The site's wall-clock time now (US-1148: today's hourly series stops at this hour).</summary>
    public async Task<DateTime> NowAsync(Func<Task<string?>> fetchZone)
    {
        _zone ??= ParseZone(await fetchZone());
        return TimeZoneInfo.ConvertTime(time.GetUtcNow(), _zone).DateTime;
    }

    /// <summary>
    /// Matomo's period/date for the window before <paramref name="period"/>, given the site's today.
    /// For a custom range (US-1211, ADR-012): the same number of days directly before it.
    /// </summary>
    public static (string Period, string Date) PreviousWindow(ReportPeriod period, DateOnly today) => period.PresetPeriod switch
    {
        null when period.Days == 1 => ("day", Format(period.From.AddDays(-1))),
        null => Range(period.From.AddDays(-period.Days), period.From.AddDays(-1)),
        AnalyticsPeriod.Today => ("day", Format(today.AddDays(-7))),
        AnalyticsPeriod.Yesterday => ("day", Format(today.AddDays(-2))),
        AnalyticsPeriod.Last7Days => Range(today.AddDays(-14), today.AddDays(-8)),
        AnalyticsPeriod.Last30Days => Range(today.AddDays(-60), today.AddDays(-31)),
        AnalyticsPeriod.ThisMonth => SameDaysLastMonth(today),
        AnalyticsPeriod.LastWeek => ("week", Format(today.AddDays(-14))),
        AnalyticsPeriod.LastMonth => ("month", Format(FirstOfMonth(today).AddMonths(-2))),
        _ => throw new ArgumentOutOfRangeException(nameof(period), period, "Unknown AnalyticsPeriod."),
    };

    /// <summary>
    /// The days a period covers (US-1148), matching <c>ToMatomoPeriod</c>: Last 7/30 days end
    /// yesterday (US-1144), This month runs from the 1st to today, Last week and Last month are the
    /// previous calendar week (Monday-Sunday) and month (US-1381), a custom range is its own days (US-1211).
    /// </summary>
    public static (DateOnly From, DateOnly To) Days(ReportPeriod period, DateOnly today) => period.PresetPeriod switch
    {
        null => (period.From, period.To),
        AnalyticsPeriod.Today => (today, today),
        AnalyticsPeriod.Yesterday => (today.AddDays(-1), today.AddDays(-1)),
        AnalyticsPeriod.Last7Days => (today.AddDays(-7), today.AddDays(-1)),
        AnalyticsPeriod.Last30Days => (today.AddDays(-30), today.AddDays(-1)),
        AnalyticsPeriod.ThisMonth => (FirstOfMonth(today), today),
        AnalyticsPeriod.LastWeek => (MondayOf(today).AddDays(-7), MondayOf(today).AddDays(-1)),
        AnalyticsPeriod.LastMonth => (FirstOfMonth(today).AddMonths(-1), FirstOfMonth(today).AddDays(-1)),
        _ => throw new ArgumentOutOfRangeException(nameof(period), period, "Unknown AnalyticsPeriod."),
    };

    /// <summary>
    /// Matomo's period/date for the calendar presets (US-1381), given the site's today: a day in the
    /// week or month before. Not Matomo's "lastMonth", which is today minus a month with PHP's
    /// strtotime and lands in this month on the 29th-31st (31 March - 1 month = 3 March).
    /// </summary>
    public static (string Period, string Date) CalendarWindow(AnalyticsPeriod period, DateOnly today) => period switch
    {
        AnalyticsPeriod.LastWeek => ("week", Format(today.AddDays(-7))),
        AnalyticsPeriod.LastMonth => ("month", Format(FirstOfMonth(today).AddMonths(-1))),
        _ => throw new ArgumentOutOfRangeException(nameof(period), period, "Not a calendar preset."),
    };

    /// <summary>Last week and Last month: they need the site's today to name a date (US-1381).</summary>
    public static bool IsCalendar(ReportPeriod period) =>
        period.PresetPeriod is AnalyticsPeriod.LastWeek or AnalyticsPeriod.LastMonth;

    private static DateOnly FirstOfMonth(DateOnly day) => new(day.Year, day.Month, 1);

    /// <summary>Matomo's weeks run Monday to Sunday.</summary>
    private static DateOnly MondayOf(DateOnly day) => day.AddDays(-(((int)day.DayOfWeek + 6) % 7));

    public static string Format(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    /// <summary>1st..today of this month vs 1st..same day of last month (shorter months stop at their end).</summary>
    private static (string, string) SameDaysLastMonth(DateOnly today)
    {
        var start = new DateOnly(today.Year, today.Month, 1).AddMonths(-1);
        var end = start.AddDays(Math.Min(today.Day, DateTime.DaysInMonth(start.Year, start.Month)) - 1);
        return Range(start, end);
    }

    private static (string, string) Range(DateOnly from, DateOnly to) => ("range", $"{Format(from)},{Format(to)}");

    /// <summary>IANA/Windows IDs, or Matomo's fixed offsets ("UTC", "UTC+2", "UTC-3.5"); UTC when unknown.</summary>
    internal static TimeZoneInfo ParseZone(string? id)
    {
        if (string.IsNullOrWhiteSpace(id) || id == "UTC")
            return TimeZoneInfo.Utc;
        if (id.StartsWith("UTC", StringComparison.Ordinal)
            && double.TryParse(id[3..], NumberStyles.Float, CultureInfo.InvariantCulture, out var hours))
            return TimeZoneInfo.CreateCustomTimeZone(id, TimeSpan.FromHours(hours), id, id);
        return TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone) ? zone : TimeZoneInfo.Utc;
    }
}
