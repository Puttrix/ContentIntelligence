using ContentIntelligence.Application.Reports;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Application.Tests;

/// <summary>
/// ADR-017 (US-1314): built-in default, then all-sites config, then the site's config, then the settings
/// screen; a hidden section hides its reports.
/// </summary>
public class ReportVisibilityTests
{
    private static ReportInfo Report(string id, string section, bool hidden = false) =>
        new(id, section, null, id, id, null, false, "Thing", [new ReportMetric("nb_visits", "Visits", MetricKind.Number)],
            HiddenByDefault: hidden, HiddenReason: hidden ? "technical" : null);

    private static readonly ReportCatalog Catalog = new(
    [
        new ReportSection("visitors", "Visitors", [Report("UserCountry.getCity", "visitors"), Report("Resolution.getResolution", "visitors", hidden: true)]),
        new ReportSection("ecommerce", "Ecommerce", [Report("Goals.getItemsName", "ecommerce")]),
    ]);

    private static VisibilityState State(IReadOnlyList<SectionVisibility> resolved, string id) =>
        resolved.FirstOrDefault(s => s.Section.Id == id)?.State
        ?? resolved.SelectMany(s => s.Reports).Single(r => r.Report.Id == id).State;

    [Fact]
    public void Built_in_defaults_show_everything_but_reports_that_start_hidden()
    {
        var resolved = ReportVisibility.Resolve(Catalog, null, "main", null);

        Assert.Equal(new VisibilityState(true, VisibilitySource.Default), State(resolved, "visitors"));
        Assert.Equal(new VisibilityState(true, VisibilitySource.Default), State(resolved, "UserCountry.getCity"));
        Assert.Equal(new VisibilityState(false, VisibilitySource.Default), State(resolved, "Resolution.getResolution"));
    }

    [Fact]
    public void Each_step_overrides_the_one_before()
    {
        var options = new ReportVisibilityOptions
        {
            Hide = ["ecommerce", "UserCountry.getCity"],
            Show = ["Resolution.getResolution"],
            Sites = new() { ["shop"] = new ReportVisibilitySiteOptions { Show = ["ecommerce"] } },
        };
        var settings = new Dictionary<string, bool> { ["Resolution.getResolution"] = false };

        var main = ReportVisibility.Resolve(Catalog, options, "main", null);
        var shop = ReportVisibility.Resolve(Catalog, options, "shop", settings);

        Assert.Equal(new VisibilityState(false, VisibilitySource.Config), State(main, "ecommerce"));
        Assert.Equal(new VisibilityState(true, VisibilitySource.Config), State(main, "Resolution.getResolution"));
        Assert.Equal(new VisibilityState(true, VisibilitySource.SiteConfig), State(shop, "ecommerce"));
        Assert.Equal(new VisibilityState(false, VisibilitySource.Settings), State(shop, "Resolution.getResolution"));
        Assert.Equal(new VisibilityState(false, VisibilitySource.Config), State(shop, "UserCountry.getCity"));
    }

    [Fact]
    public void Ids_match_case_insensitively()
    {
        var resolved = ReportVisibility.Resolve(Catalog, new ReportVisibilityOptions { Hide = [" ECOMMERCE "] }, "main", null);
        Assert.False(State(resolved, "ecommerce").Visible);
    }

    [Fact]
    public void A_hidden_section_hides_its_reports_and_empty_sections_are_left_out()
    {
        var resolved = ReportVisibility.Resolve(Catalog, null, "main", new Dictionary<string, bool>
        {
            ["visitors"] = false,
            ["Goals.getItemsName"] = false,
        });

        var visible = ReportVisibility.Visible(resolved);

        Assert.Empty(visible.Sections);
        Assert.True(State(resolved, "UserCountry.getCity").Visible); // its own state, for the settings screen
        Assert.False(ReportVisibility.IsVisible(resolved, "UserCountry.getCity"));
    }

    [Fact]
    public void Only_visible_reports_of_the_catalogue_may_be_fetched()
    {
        var resolved = ReportVisibility.Resolve(Catalog, null, "main", null);

        Assert.True(ReportVisibility.IsVisible(resolved, "UserCountry.getCity"));
        Assert.False(ReportVisibility.IsVisible(resolved, "Resolution.getResolution"));
        Assert.False(ReportVisibility.IsVisible(resolved, "UsersManager.getUsers"));
    }

    [Fact]
    public async Task The_store_keeps_overrides_per_site_and_an_empty_save_resets()
    {
        var store = new InMemoryReportSettingsStore();

        await store.SaveAsync("main", new Dictionary<string, bool> { ["ecommerce"] = false });

        Assert.False((await store.GetAsync("main"))["ecommerce"]);
        Assert.Empty(await store.GetAsync("shop"));

        await store.SaveAsync("main", new Dictionary<string, bool>());
        Assert.Empty(await store.GetAsync("main"));
    }

    [Fact]
    public async Task The_store_refuses_more_than_the_maximum()
    {
        var store = new InMemoryReportSettingsStore();
        var many = Enumerable.Range(0, CachedReportSettingsStore.MaxOverrides + 1).ToDictionary(i => $"r{i}", _ => true);

        await Assert.ThrowsAsync<ArgumentException>(() => store.SaveAsync("main", many));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("[1,2]")]
    public void Damaged_stored_values_fall_back_to_the_defaults(string? json)
    {
        Assert.Empty(CachedReportSettingsStore.Parse(json));
    }
}
