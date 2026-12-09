using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core.Tests;

/// <summary>US-1211, ADR-012: a report covers a preset or a custom range of days.</summary>
public class ReportPeriodTests
{
    private static DateOnly D(string s) => DateOnly.Parse(s);

    [Fact]
    public void A_preset_converts_implicitly_and_names_itself()
    {
        ReportPeriod period = AnalyticsPeriod.Last30Days;

        Assert.False(period.IsCustom);
        Assert.Equal(AnalyticsPeriod.Last30Days, period.PresetPeriod);
        Assert.Equal("Last30Days", period.ToString());
        Assert.Equal(ReportPeriod.Preset(AnalyticsPeriod.Last30Days), period);
    }

    [Fact]
    public void A_custom_range_counts_its_days_inclusively_and_names_itself_for_cache_keys()
    {
        var period = ReportPeriod.Custom(D("2026-11-01"), D("2026-11-30"));

        Assert.True(period.IsCustom);
        Assert.Equal(30, period.Days);
        Assert.Equal("custom:2026-11-01..2026-11-30", period.ToString());
        Assert.Equal(ReportPeriod.Custom(D("2026-11-01"), D("2026-11-30")), period);
        Assert.Equal(1, ReportPeriod.Custom(D("2026-11-05"), D("2026-11-05")).Days);
    }

    [Fact]
    public void A_range_must_not_end_before_it_starts()
    {
        Assert.Throws<ArgumentException>(() => ReportPeriod.Custom(D("2026-11-30"), D("2026-11-01")));
    }

    [Fact]
    public void A_range_covers_at_most_366_days()
    {
        Assert.Equal(366, ReportPeriod.Custom(D("2024-01-01"), D("2024-12-31")).Days); // a leap year
        Assert.Throws<ArgumentException>(() => ReportPeriod.Custom(D("2025-01-01"), D("2026-01-02")));
    }

    [Fact]
    public void A_preset_has_no_fixed_length()
    {
        Assert.Throws<InvalidOperationException>(() => ReportPeriod.Preset(AnalyticsPeriod.ThisMonth).Days);
    }
}
