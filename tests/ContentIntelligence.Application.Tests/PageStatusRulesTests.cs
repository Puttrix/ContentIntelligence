using ContentIntelligence.Application.Status;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Application.Tests;

/// <summary>US-1214, ADR-013: the page status rules and their plain-language reasons.</summary>
public class PageStatusRulesTests
{
    private static readonly PageStatusOptions Defaults = new();

    private static PageAnalytics Page(int visits, double bounce = 30, double exit = 30) =>
        new("/about/", PageViews: visits, Visits: visits, BounceRate: bounce, AvgTimeOnPageSeconds: 60, ExitRate: exit);

    /// <summary>A site with a 30% bounce rate and a 25% average exit rate (1000 visits over 4000 page views).</summary>
    private static readonly SiteSummary Site =
        new(Visits: 1000, PageViews: 4000, UniqueVisitors: null, BounceRate: 30, AvgTimeOnSiteSeconds: 200, GoalsConverted: 0);

    private static PageStatus Evaluate(PageAnalytics? current, PageAnalytics? previous = null, SiteSummary? site = null,
        ReportPeriod? period = null, PageStatusOptions? options = null, double? previousShare = null) =>
        PageStatusRules.Evaluate(current, previous, site ?? Site, period ?? AnalyticsPeriod.Last30Days, options ?? Defaults, previousShare);

    [Fact]
    public void No_data_is_NotEnoughData_not_healthy()
    {
        var status = Evaluate(current: null);

        Assert.Equal(PageStatusLevel.NotEnoughData, status.Level);
        Assert.Equal("No visits in this period.", Assert.Single(status.Reasons).Text);
    }

    [Fact]
    public void Too_few_visits_is_NotEnoughData_whatever_the_rates()
    {
        var status = Evaluate(Page(visits: 12, bounce: 90, exit: 90), previous: null);

        Assert.Equal(PageStatusLevel.NotEnoughData, status.Level);
        Assert.Equal("Only 12 visits in this period: too few to judge (at least 20 needed).", Assert.Single(status.Reasons).Text);
    }

    [Fact]
    public void Steady_visits_and_site_like_rates_are_healthy()
    {
        var status = Evaluate(Page(visits: 105), previous: Page(visits: 100));

        Assert.Equal(PageStatusLevel.Healthy, status.Level);
        Assert.Equal("Visits steady vs the previous 30 days (+5%).", Assert.Single(status.Reasons).Text);
    }

    [Theory]
    [InlineData(62, PageStatusLevel.NeedsAttention, "Visits down 38% vs the previous 30 days.")]
    [InlineData(70, PageStatusLevel.NeedsAttention, "Visits down 30% vs the previous 30 days.")] // the threshold itself
    [InlineData(80, PageStatusLevel.Watch, "Visits down 20% vs the previous 30 days.")]
    [InlineData(85, PageStatusLevel.Watch, "Visits down 15% vs the previous 30 days.")]
    [InlineData(90, PageStatusLevel.Healthy, "Visits steady vs the previous 30 days (-10%).")]
    [InlineData(140, PageStatusLevel.Healthy, "Visits up 40% vs the previous 30 days.")]
    public void Visits_against_the_previous_period(int visits, PageStatusLevel level, string text)
    {
        var status = Evaluate(Page(visits), previous: Page(visits: 100));

        Assert.Equal(level, status.Level);
        Assert.Equal(text, status.Reasons[0].Text);
    }

    [Theory]
    [InlineData(AnalyticsPeriod.Today, "Visits down 50% vs the same weekday last week.")]
    [InlineData(AnalyticsPeriod.Yesterday, "Visits down 50% vs the day before.")]
    [InlineData(AnalyticsPeriod.Last7Days, "Visits down 50% vs the previous 7 days.")]
    [InlineData(AnalyticsPeriod.ThisMonth, "Visits down 50% vs the same days last month.")]
    [InlineData(AnalyticsPeriod.LastWeek, "Visits down 50% vs the week before.")]
    [InlineData(AnalyticsPeriod.LastMonth, "Visits down 50% vs the month before.")]
    public void The_comparison_is_named_as_the_trend_notes_name_it(AnalyticsPeriod period, string text)
    {
        Assert.Equal(text, Evaluate(Page(visits: 50), previous: Page(visits: 100), period: period).Reasons[0].Text);
    }

    [Theory]
    [InlineData("2026-10-15", "2026-10-28", "Visits down 50% vs the previous 14 days.")]
    [InlineData("2026-10-07", "2026-10-07", "Visits down 50% vs the day before.")]
    public void A_custom_ranges_comparison_is_named_by_its_length(string from, string to, string text)
    {
        var period = ReportPeriod.Custom(DateOnly.Parse(from), DateOnly.Parse(to));

        Assert.Equal(text, Evaluate(Page(visits: 50), previous: Page(visits: 100), period: period).Reasons[0].Text);
    }

    [Theory]
    [InlineData(null, "No comparison: no figures for the previous 30 days.")]
    [InlineData(10, "No comparison: the previous 30 days had too few visits.")]
    public void Without_a_usable_previous_period_there_is_no_trend_judgement(int? previousVisits, string text)
    {
        var status = Evaluate(Page(visits: 50), previous: previousVisits is { } v ? Page(v) : null);

        Assert.Equal(PageStatusLevel.Healthy, status.Level);
        var reason = Assert.Single(status.Reasons);
        Assert.Equal(("no-comparison", text), (reason.Code, reason.Text));
    }

    [Theory]
    [InlineData(39.9, null)]
    [InlineData(40, PageStatusLevel.Watch)]
    [InlineData(50, PageStatusLevel.NeedsAttention)]
    public void Bounce_rate_against_the_sites(double bounce, PageStatusLevel? expected)
    {
        var status = Evaluate(Page(visits: 100, bounce: bounce), previous: Page(visits: 100));

        var reason = status.Reasons.SingleOrDefault(r => r.Code == "bounce-rate");
        Assert.Equal(expected, reason?.Level);
        Assert.Equal(expected ?? PageStatusLevel.Healthy, status.Level);
    }

    [Fact]
    public void Bounce_reason_names_both_rates()
    {
        var reason = Evaluate(Page(visits: 100, bounce: 52.25), previous: Page(visits: 100)).Reasons[0];

        Assert.Equal("Bounce rate 52.3% is 22.3 points above the site's 30%.", reason.Text);
    }

    [Theory]
    [InlineData(39.9, null)]
    [InlineData(40, PageStatusLevel.Watch)] // 25% site average + 15 points
    [InlineData(55, PageStatusLevel.NeedsAttention)] // + 30 points
    public void Exit_rate_against_the_site_average(double exit, PageStatusLevel? expected)
    {
        var status = Evaluate(Page(visits: 100, exit: exit), previous: Page(visits: 100));

        Assert.Equal(expected, status.Reasons.SingleOrDefault(r => r.Code == "exit-rate")?.Level);
    }

    [Fact]
    public void The_worst_reason_sets_the_level_and_comes_first()
    {
        var status = Evaluate(Page(visits: 80, bounce: 55, exit: 42), previous: Page(visits: 100));

        Assert.Equal(PageStatusLevel.NeedsAttention, status.Level);
        Assert.Equal(["bounce-rate", "visits-down", "exit-rate"], status.Reasons.Select(r => r.Code));
        Assert.Equal([PageStatusLevel.NeedsAttention, PageStatusLevel.Watch, PageStatusLevel.Watch], status.Reasons.Select(r => r.Level));
    }

    [Fact]
    public void Without_site_figures_only_the_trend_is_judged()
    {
        var status = PageStatusRules.Evaluate(Page(visits: 100, bounce: 95, exit: 95), Page(visits: 100), site: null,
            AnalyticsPeriod.Last30Days, Defaults);

        Assert.Equal(PageStatusLevel.Healthy, status.Level);
        Assert.Equal("visits-steady", Assert.Single(status.Reasons).Code);
    }

    [Fact]
    public void Thresholds_come_from_the_options()
    {
        var strict = new PageStatusOptions { MinVisits = 200, VisitsDropWatchPercent = 5, VisitsDropAttentionPercent = 8 };

        Assert.Equal(PageStatusLevel.NotEnoughData, Evaluate(Page(visits: 150), Page(visits: 160), options: strict).Level);
        Assert.Equal(PageStatusLevel.NeedsAttention, Evaluate(Page(visits: 460), Page(visits: 500), options: strict).Level);
    }

    [Theory]
    [InlineData(5, "Visits down 95% vs the previous 30 days.")]
    [InlineData(0, "Visits down 100% vs the previous 30 days.")]
    public void A_page_that_lost_most_of_its_traffic_needs_attention_even_with_few_visits_now(int visits, string text)
    {
        // US-1215: the "needs attention" list must catch pages that collapsed, not file them as "not enough data".
        var status = Evaluate(visits == 0 ? null : Page(visits), previous: Page(visits: 100));

        Assert.Equal(PageStatusLevel.NeedsAttention, status.Level);
        var reason = Assert.Single(status.Reasons);
        Assert.Equal(("visits-down", text), (reason.Code, reason.Text));
    }

    [Fact]
    public void Few_visits_after_a_small_previous_period_stay_NotEnoughData()
    {
        Assert.Equal(PageStatusLevel.NotEnoughData, Evaluate(Page(visits: 2), previous: Page(visits: 15)).Level);
    }

    [Fact]
    public void A_single_visit_reads_as_one_visit()
    {
        Assert.Equal("Only 1 visit in this period: too few to judge (at least 20 needed).", Evaluate(Page(visits: 1)).Reasons[0].Text);
    }

    [Fact]
    public void Today_in_the_morning_is_not_flagged_against_last_weeks_whole_day()
    {
        // US-1353 (review C2): 30 visits by 09:00 against 200 on the same weekday last week.
        var status = Evaluate(Page(visits: 30), previous: Page(visits: 200), period: AnalyticsPeriod.Today, previousShare: 0);

        Assert.Equal(PageStatusLevel.Healthy, status.Level);
        Assert.Equal(("no-comparison", "No comparison yet: today isn't over."), (status.Reasons[0].Code, status.Reasons[0].Text));
    }

    [Fact]
    public void A_thin_page_today_is_not_enough_data_not_a_collapse()
    {
        var status = Evaluate(Page(visits: 5), previous: Page(visits: 200), period: AnalyticsPeriod.Today, previousShare: 0);

        Assert.Equal(PageStatusLevel.NotEnoughData, status.Level);
    }

    [Fact]
    public void Rates_are_still_judged_today()
    {
        var status = Evaluate(Page(visits: 30, bounce: 70), previous: Page(visits: 200), period: AnalyticsPeriod.Today, previousShare: 0);

        Assert.Equal(PageStatusLevel.NeedsAttention, status.Level);
        Assert.Equal("bounce-rate", status.Reasons[0].Code);
    }

    [Theory]
    [InlineData(94, PageStatusLevel.Healthy, "Visits steady vs the same days last month, allowing for today not being over (+0%).")]
    [InlineData(60, PageStatusLevel.NeedsAttention, "Visits down 36% vs the same days last month, allowing for today not being over.")]
    public void A_period_that_includes_today_compares_with_the_part_of_the_earlier_window_it_has_had(int visits, PageStatusLevel level, string text)
    {
        // This month on the 10th at 09:36: 9.4 of 10 days, so last month's 100 visits count as 94.
        var status = Evaluate(Page(visits), previous: Page(visits: 100), period: AnalyticsPeriod.ThisMonth, previousShare: 0.94);

        Assert.Equal(level, status.Level);
        Assert.Equal(text, status.Reasons[0].Text);
    }

    [Theory]
    [InlineData(12)]
    [InlineData(0)]
    public void No_earlier_visits_with_MinVisits_0_give_no_comparison_not_infinity_or_NaN(int visits)
    {
        // US-1353 (review C8).
        var status = Evaluate(Page(visits), previous: Page(visits: 0), options: new PageStatusOptions { MinVisits = 0 });

        var reason = Assert.Single(status.Reasons, r => r.Code == "no-comparison");
        Assert.Equal("No comparison: the previous 30 days had no visits.", reason.Text);
        Assert.DoesNotContain(status.Reasons, r => r.Text.Contains('∞') || r.Text.Contains("NaN"));
    }
}
