using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using ContentIntelligence.Infrastructure.Caching;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Infrastructure.Tests;

/// <summary>
/// US-672 acceptance criteria: provider responses are cached per method, period and
/// parameters with per-period TTLs; the live count is never cached; failures are not
/// cached; stale values are served while one background refresh runs (ADR-004).
/// </summary>
public class CachingAnalyticsProviderTests
{
    private sealed class FakeTime : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = new(2026, 11, 4, 12, 0, 0, TimeSpan.Zero);
        public override DateTimeOffset GetUtcNow() => Now;
    }

    /// <summary>Counts calls; returns the call number as the visit count so tests can tell responses apart.</summary>
    private sealed class CountingProvider : IAnalyticsProvider
    {
        public int Calls;
        public Func<int, Task>? BeforeReturn;
        public Exception? FailWith;

        private async Task<int> Next()
        {
            var call = Interlocked.Increment(ref Calls);
            if (BeforeReturn is not null) await BeforeReturn(call);
            if (FailWith is not null) throw FailWith;
            return call;
        }

        public async Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            new PageAnalytics(url, PageViews: await Next(), Visits: 0, BounceRate: 0, AvgTimeOnPageSeconds: 0, ExitRate: 0);

        public async Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            new SiteSummary(Visits: await Next(), PageViews: 0, UniqueVisitors: 0, BounceRate: 0, AvgTimeOnSiteSeconds: 0, GoalsConverted: 0);

        public async Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count) =>
            [new PageTrafficSummary("/", PageViews: await Next(), UniqueVisitors: 0, BounceRate: 0)];

        public async Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null) =>
            [new PageAnalytics("/", PageViews: await Next(), Visits: 0, BounceRate: 0, AvgTimeOnPageSeconds: 0, ExitRate: 0)];

        public async Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            new(await Next(), 0, 0, [], true);

        public async Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) =>
            new(await Next(), 0, 0, [], true);

        public async Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
            new(await Next(), [], []);

        public async Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
            new(await Next(), [], []);

        public async Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) =>
            new(true, await Next(), [], 0, [], null);

        public async Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) => new(await Next(), [], [], [], [], []);

        public async Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5) => new(await Next(), [], [], [], [], []);

        public async Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5) =>
            new(await Next(), 0, 0, 0, [], [], [], [], [], [], []);

        public Task<int> GetLiveVisitorCount() => Next();

        public async Task<DateTime> GetSiteNow() => new DateTime(2026, 12, 14).AddMinutes(await Next());

        public async Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period) =>
            new(TimeInterval.Day, [new VisitsPoint(new DateTime(2026, 11, 4), Visits: await Next(), PageViews: 0)]);

        public async Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period) =>
            new(TimeInterval.Day, [new VisitsPoint(new DateTime(2026, 11, 4), Visits: await Next(), PageViews: 0)]);

        public async Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5) =>
            new([new ChannelVisits(TrafficChannel.Search, await Next())], [], []);

        public async Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5) =>
            new([new ChannelVisits(TrafficChannel.Search, await Next())], [], []);
    }

    private readonly FakeTime _time = new();
    private readonly CountingProvider _inner = new();
    private readonly ProviderCacheOptions _options = new();
    private readonly ProviderResponseCache _cache;
    private readonly CachingAnalyticsProvider _provider;

    public CachingAnalyticsProviderTests()
    {
        _cache = new ProviderResponseCache(Options.Create(_options), _time, NullLogger<ProviderResponseCache>.Instance);
        _provider = new CachingAnalyticsProvider(_inner, _cache, Options.Create(_options));
    }

    /// <summary>
    /// Waits for the background refresh of <paramref name="key"/>. A refresh starts before the
    /// stale read returns, so "none running" means it has already finished (a failing one can).
    /// </summary>
    private async Task RefreshFinished(string key)
    {
        if (_cache.RefreshFor(key) is { } refresh)
            await refresh;
    }

    [Fact]
    public async Task Repeated_calls_within_the_ttl_hit_the_provider_once()
    {
        var first = await _provider.GetSiteSummary(AnalyticsPeriod.Today);
        _time.Now += TimeSpan.FromMinutes(9);
        var second = await _provider.GetSiteSummary(AnalyticsPeriod.Today);

        Assert.Equal(1, _inner.Calls);
        Assert.Equal(first, second);
    }

    [Theory]
    [InlineData("/about?x=2")]
    [InlineData("/about#top")]
    [InlineData("https://www.example.com/about?utm_source=news")]
    [InlineData("about")]
    public async Task A_page_is_cached_on_its_path_whatever_the_query_host_or_fragment(string sameAgain)
    {
        // US-1346 (review S1): varying the query mustn't add entries or calls to the analytics tool.
        await _provider.GetPageAnalytics("/about?x=1", AnalyticsPeriod.Last30Days);
        await _provider.GetPageAnalytics(sameAgain, AnalyticsPeriod.Last30Days);
        await _provider.GetPageVisitsOverTime("/about?x=1", AnalyticsPeriod.Last30Days);
        await _provider.GetPageVisitsOverTime(sameAgain, AnalyticsPeriod.Last30Days);

        Assert.Equal(2, _inner.Calls);
    }

    [Fact]
    public async Task A_trailing_slash_is_a_different_page()
    {
        await _provider.GetPageAnalytics("/about", AnalyticsPeriod.Last30Days);
        await _provider.GetPageAnalytics("/about/", AnalyticsPeriod.Last30Days);

        Assert.Equal(2, _inner.Calls);
    }

    [Fact]
    public async Task The_cache_holds_at_most_MaxEntries_responses()
    {
        using var small = new ProviderResponseCache(Options.Create(new ProviderCacheOptions { MaxEntries = 10 }), _time,
            NullLogger<ProviderResponseCache>.Instance);
        var provider = new CachingAnalyticsProvider(_inner, small, Options.Create(_options));

        for (var i = 0; i < 50; i++)
            await provider.GetPageAnalytics($"/page-{i}", AnalyticsPeriod.Last30Days);

        Assert.InRange(small.Count, 1, 10);
        // A page that was dropped is simply fetched again.
        var before = _inner.Calls;
        Assert.NotNull(await provider.GetPageAnalytics("/page-0", AnalyticsPeriod.Last30Days));
        Assert.InRange(_inner.Calls, before, before + 1);
    }

    [Fact]
    public async Task The_sites_clock_is_never_cached()
    {
        // US-1353: the page status needs the site's time now, not when it was first asked.
        Assert.NotEqual(await _provider.GetSiteNow(), await _provider.GetSiteNow());
    }

    [Fact]
    public async Task Live_visitor_count_is_never_cached()
    {
        Assert.Equal(1, await _provider.GetLiveVisitorCount());
        Assert.Equal(2, await _provider.GetLiveVisitorCount());
        Assert.Equal(2, _inner.Calls);
    }

    [Fact]
    public async Task Each_method_period_and_parameter_has_its_own_entry()
    {
        await _provider.GetSiteSummary(AnalyticsPeriod.Today);
        await _provider.GetSiteSummary(AnalyticsPeriod.Yesterday);
        await _provider.GetTopPages(AnalyticsPeriod.Today, 10);
        await _provider.GetTopPages(AnalyticsPeriod.Today, 5);
        await _provider.GetPageAnalytics("/about/", AnalyticsPeriod.Today);
        await _provider.GetPageAnalytics("/contact/", AnalyticsPeriod.Today);
        await _provider.GetPageAnalytics("/about/", AnalyticsPeriod.Last7Days);
        Assert.Equal(7, _inner.Calls);

        // ...and each of them is now cached.
        await _provider.GetSiteSummary(AnalyticsPeriod.Yesterday);
        await _provider.GetTopPages(AnalyticsPeriod.Today, 5);
        await _provider.GetPageAnalytics("/contact/", AnalyticsPeriod.Today);
        Assert.Equal(7, _inner.Calls);
    }

    [Fact]
    public async Task Pages_are_cached_per_period_window_and_count()
    {
        await _provider.GetPages(AnalyticsPeriod.Last30Days, PeriodWindow.Current, 50);
        await _provider.GetPages(AnalyticsPeriod.Last30Days, PeriodWindow.Previous, 50);
        await _provider.GetPages(AnalyticsPeriod.Last30Days, PeriodWindow.Current, 20);
        await _provider.GetPages(AnalyticsPeriod.Last7Days, PeriodWindow.Current, 50);
        await _provider.GetPages(AnalyticsPeriod.Last30Days, PeriodWindow.Current);
        Assert.Equal(5, _inner.Calls);

        await _provider.GetPages(AnalyticsPeriod.Last30Days, PeriodWindow.Previous, 50);
        await _provider.GetPages(AnalyticsPeriod.Last7Days, PeriodWindow.Current, 50);
        await _provider.GetPages(AnalyticsPeriod.Last30Days, PeriodWindow.Current);
        Assert.Equal(5, _inner.Calls);
    }

    [Fact]
    public async Task Goals_are_cached_per_period_window_and_page()
    {
        await _provider.GetSiteGoals(AnalyticsPeriod.Last30Days);
        await _provider.GetSiteGoals(AnalyticsPeriod.Last30Days, PeriodWindow.Previous);
        await _provider.GetPageGoals("/about/", AnalyticsPeriod.Last30Days);
        await _provider.GetPageGoals("/contact/", AnalyticsPeriod.Last30Days);
        Assert.Equal(4, _inner.Calls);

        await _provider.GetSiteGoals(AnalyticsPeriod.Last30Days);
        await _provider.GetPageGoals("/contact/", AnalyticsPeriod.Last30Days);
        Assert.Equal(4, _inner.Calls);
    }

    [Fact]
    public async Task Events_are_cached_per_period_window_count_and_page()
    {
        await _provider.GetSiteEvents(AnalyticsPeriod.Last30Days);
        await _provider.GetSiteEvents(AnalyticsPeriod.Last30Days, PeriodWindow.Previous);
        await _provider.GetSiteEvents(AnalyticsPeriod.Last30Days, top: 100);
        await _provider.GetPageEvents("/about/", AnalyticsPeriod.Last30Days);
        await _provider.GetPageEvents("/contact/", AnalyticsPeriod.Last30Days);
        Assert.Equal(5, _inner.Calls);

        await _provider.GetSiteEvents(AnalyticsPeriod.Last30Days);
        await _provider.GetPageEvents("/contact/", AnalyticsPeriod.Last30Days);
        Assert.Equal(5, _inner.Calls);
    }

    [Fact]
    public async Task Site_search_is_cached_per_period_window_and_count()
    {
        await _provider.GetSiteSearch(AnalyticsPeriod.Last30Days);
        await _provider.GetSiteSearch(AnalyticsPeriod.Last30Days, PeriodWindow.Previous);
        await _provider.GetSiteSearch(AnalyticsPeriod.Last7Days);
        await _provider.GetSiteSearch(AnalyticsPeriod.Last30Days, top: 5);
        Assert.Equal(4, _inner.Calls);

        await _provider.GetSiteSearch(AnalyticsPeriod.Last30Days);
        await _provider.GetSiteSearch(AnalyticsPeriod.Last30Days, PeriodWindow.Previous);
        Assert.Equal(4, _inner.Calls);
    }

    [Fact]
    public async Task Audience_is_cached_per_period_and_page()
    {
        await _provider.GetSiteAudience(AnalyticsPeriod.Last30Days);
        await _provider.GetSiteAudience(AnalyticsPeriod.Last7Days);
        await _provider.GetPageAudience("/about/", AnalyticsPeriod.Last30Days);
        await _provider.GetPageAudience("/contact/", AnalyticsPeriod.Last30Days);
        Assert.Equal(4, _inner.Calls);

        await _provider.GetSiteAudience(AnalyticsPeriod.Last30Days);
        await _provider.GetPageAudience("/about/", AnalyticsPeriod.Last30Days);
        Assert.Equal(4, _inner.Calls);
    }

    [Fact]
    public async Task Page_flow_is_cached_per_period_and_page()
    {
        await _provider.GetPageFlow("/about/", AnalyticsPeriod.Last30Days);
        await _provider.GetPageFlow("/about/", AnalyticsPeriod.Last7Days);
        await _provider.GetPageFlow("/contact/", AnalyticsPeriod.Last30Days);
        Assert.Equal(3, _inner.Calls);

        await _provider.GetPageFlow("/about/", AnalyticsPeriod.Last30Days);
        Assert.Equal(3, _inner.Calls);
    }

    [Fact]
    public async Task Visits_over_time_is_cached_per_period_and_page_with_the_periods_ttl()
    {
        await _provider.GetSiteVisitsOverTime(AnalyticsPeriod.Today);
        await _provider.GetSiteVisitsOverTime(AnalyticsPeriod.Last7Days);
        await _provider.GetPageVisitsOverTime("/about/", AnalyticsPeriod.Last7Days);
        await _provider.GetPageVisitsOverTime("/contact/", AnalyticsPeriod.Last7Days);
        Assert.Equal(4, _inner.Calls);

        // Today: 10 minutes; Last 7 days: 60 minutes (US-672 defaults).
        _time.Now += TimeSpan.FromMinutes(11);
        await _provider.GetSiteVisitsOverTime(AnalyticsPeriod.Last7Days);
        await _provider.GetPageVisitsOverTime("/about/", AnalyticsPeriod.Last7Days);
        Assert.Equal(4, _inner.Calls);
        await _provider.GetSiteVisitsOverTime(AnalyticsPeriod.Today);
        await RefreshFinished("analytics:site-visits-over-time:Today");
        Assert.Equal(5, _inner.Calls);
    }

    [Fact]
    public async Task Traffic_sources_are_cached_per_period_and_page_with_the_periods_ttl()
    {
        await _provider.GetSiteTrafficSources(AnalyticsPeriod.Today);
        await _provider.GetSiteTrafficSources(AnalyticsPeriod.Last7Days);
        await _provider.GetPageTrafficSources("/about/", AnalyticsPeriod.Last7Days);
        await _provider.GetPageTrafficSources("/contact/", AnalyticsPeriod.Last7Days);
        Assert.Equal(4, _inner.Calls);

        _time.Now += TimeSpan.FromMinutes(11);
        await _provider.GetSiteTrafficSources(AnalyticsPeriod.Last7Days);
        await _provider.GetPageTrafficSources("/about/", AnalyticsPeriod.Last7Days);
        Assert.Equal(4, _inner.Calls);
        await _provider.GetSiteTrafficSources(AnalyticsPeriod.Today);
        await RefreshFinished("analytics:site-sources:Today:5");
        Assert.Equal(5, _inner.Calls);
    }

    [Fact]
    public async Task Previous_window_has_its_own_entry_and_a_60_minute_ttl()
    {
        await _provider.GetSiteSummary(AnalyticsPeriod.Today);
        await _provider.GetSiteSummary(AnalyticsPeriod.Today, PeriodWindow.Previous);
        await _provider.GetPageAnalytics("/about/", AnalyticsPeriod.Today, PeriodWindow.Previous);
        Assert.Equal(3, _inner.Calls);

        // Today's own TTL (10 min) has passed, the comparison window's (60 min) hasn't.
        _time.Now += TimeSpan.FromMinutes(30);
        await _provider.GetSiteSummary(AnalyticsPeriod.Today, PeriodWindow.Previous);
        Assert.Null(_cache.RefreshFor("analytics:site-summary:Today:Previous"));
        await _provider.GetSiteSummary(AnalyticsPeriod.Today);
        await RefreshFinished("analytics:site-summary:Today:Current");
        Assert.Equal(4, _inner.Calls);
    }

    [Fact]
    public async Task No_data_for_a_page_is_cached_too()
    {
        var empty = new CachingAnalyticsProvider(new NoDataProvider(), _cache, Options.Create(_options));

        Assert.Null(await empty.GetPageAnalytics("/new/", AnalyticsPeriod.Today));
        Assert.Null(await empty.GetPageAnalytics("/new/", AnalyticsPeriod.Today));
        Assert.Equal(1, NoDataProvider.Calls);
    }

    private sealed class NoDataProvider : IAnalyticsProvider
    {
        public static int Calls;
        public Task<PageAnalytics?> GetPageAnalytics(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current)
        {
            Calls++;
            return Task.FromResult<PageAnalytics?>(null);
        }
        public Task<SiteSummary> GetSiteSummary(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<IReadOnlyList<PageTrafficSummary>> GetTopPages(ReportPeriod period, int count) => throw new NotSupportedException();
        public Task<IReadOnlyList<PageAnalytics>> GetPages(ReportPeriod period, PeriodWindow window, int? count = null) => throw new NotSupportedException();
        public Task<GoalsReport> GetSiteGoals(ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<GoalsReport> GetPageGoals(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current) => throw new NotSupportedException();
        public Task<EventsReport> GetSiteEvents(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<EventsReport> GetPageEvents(string url, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<SiteSearchReport> GetSiteSearch(ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int top = 10) => throw new NotSupportedException();
        public Task<PageFlow?> GetPageFlow(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<AudienceReport> GetSiteAudience(ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<AudienceReport> GetPageAudience(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<int> GetLiveVisitorCount() => throw new NotSupportedException();
        public Task<VisitsOverTime> GetSiteVisitsOverTime(ReportPeriod period) => throw new NotSupportedException();
        public Task<VisitsOverTime> GetPageVisitsOverTime(string url, ReportPeriod period) => throw new NotSupportedException();
        public Task<TrafficSources> GetSiteTrafficSources(ReportPeriod period, int top = 5) => throw new NotSupportedException();
        public Task<TrafficSources> GetPageTrafficSources(string url, ReportPeriod period, int top = 5) => throw new NotSupportedException();
    }

    [Fact]
    public async Task Matomos_time_limit_is_not_cached()
    {
        _inner.FailWith = new AnalyticsTimeLimitException();
        await Assert.ThrowsAsync<AnalyticsTimeLimitException>(() => _provider.GetSiteSummary(AnalyticsPeriod.Last30Days));

        _inner.FailWith = null;
        Assert.Equal(2, (await _provider.GetSiteSummary(AnalyticsPeriod.Last30Days)).Visits);
        Assert.Equal(2, _inner.Calls);
    }

    [Fact]
    public async Task Failures_are_not_cached()
    {
        _inner.FailWith = new HttpRequestException("Matomo down");
        await Assert.ThrowsAsync<HttpRequestException>(() => _provider.GetSiteSummary(AnalyticsPeriod.Today));

        _inner.FailWith = null;
        var summary = await _provider.GetSiteSummary(AnalyticsPeriod.Today);

        Assert.Equal(2, summary.Visits);
        Assert.Equal(2, _inner.Calls);
    }

    [Fact]
    public async Task A_custom_range_has_its_own_entry()
    {
        var november = ReportPeriod.Custom(new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30));
        await _provider.GetSiteSummary(november);
        await _provider.GetSiteSummary(ReportPeriod.Custom(new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 29)));
        await _provider.GetSiteSummary(AnalyticsPeriod.Last30Days);
        Assert.Equal(3, _inner.Calls);

        await _provider.GetSiteSummary(ReportPeriod.Custom(new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30)));
        Assert.Equal(3, _inner.Calls);
    }

    [Theory]
    [InlineData("2026-12-09", 10)] // ends today: may still be filling up, Today's TTL
    [InlineData("2026-12-07", 10)] // within the day's margin (the site may be a day behind or ahead of UTC)
    [InlineData("2026-12-06", 60)] // complete: the earlier windows' TTL
    public void A_custom_ranges_ttl_depends_on_how_recently_it_ends(string to, int minutes)
    {
        var options = new ProviderCacheOptions();
        var period = ReportPeriod.Custom(new DateOnly(2026, 11, 1), DateOnly.Parse(to));

        Assert.Equal(TimeSpan.FromMinutes(minutes), options.TtlFor(period, PeriodWindow.Current, utcToday: new DateOnly(2026, 12, 9)));
    }

    [Theory]
    [InlineData(AnalyticsPeriod.Today, 10)]
    [InlineData(AnalyticsPeriod.ThisMonth, 10)]
    [InlineData(AnalyticsPeriod.Yesterday, 60)]
    [InlineData(AnalyticsPeriod.Last7Days, 60)]
    [InlineData(AnalyticsPeriod.Last30Days, 60)]
    public async Task Default_ttl_per_period(AnalyticsPeriod period, int minutes)
    {
        await _provider.GetSiteSummary(period);
        _time.Now += TimeSpan.FromMinutes(minutes) - TimeSpan.FromSeconds(1);
        await _provider.GetSiteSummary(period);
        Assert.Null(_cache.RefreshFor($"analytics:site-summary:{period}:Current"));

        _time.Now += TimeSpan.FromSeconds(1);
        await _provider.GetSiteSummary(period);
        await RefreshFinished($"analytics:site-summary:{period}:Current");
        Assert.Equal(2, _inner.Calls);
    }

    [Fact]
    public async Task Stale_value_is_served_while_one_background_refresh_runs()
    {
        await _provider.GetSiteSummary(AnalyticsPeriod.Today);
        _time.Now += TimeSpan.FromMinutes(11);

        var release = new TaskCompletionSource();
        _inner.BeforeReturn = call => call == 2 ? release.Task : Task.CompletedTask;

        // Three editors open the dashboard while the refresh is still running.
        var served = new[]
        {
            await _provider.GetSiteSummary(AnalyticsPeriod.Today),
            await _provider.GetSiteSummary(AnalyticsPeriod.Today),
            await _provider.GetSiteSummary(AnalyticsPeriod.Today),
        };
        Assert.All(served, s => Assert.Equal(1, s.Visits));

        release.SetResult();
        await RefreshFinished("analytics:site-summary:Today:Current");
        Assert.Equal(2, (await _provider.GetSiteSummary(AnalyticsPeriod.Today)).Visits);
        Assert.Equal(2, _inner.Calls); // the first fetch plus exactly one refresh for all three reads
    }

    [Fact]
    public async Task Failed_background_refresh_keeps_the_stale_value_and_retries_next_time()
    {
        await _provider.GetSiteSummary(AnalyticsPeriod.Today);
        _time.Now += TimeSpan.FromMinutes(11);

        _inner.FailWith = new HttpRequestException("Matomo down");
        Assert.Equal(1, (await _provider.GetSiteSummary(AnalyticsPeriod.Today)).Visits);
        await RefreshFinished("analytics:site-summary:Today:Current");

        _inner.FailWith = null;
        Assert.Equal(1, (await _provider.GetSiteSummary(AnalyticsPeriod.Today)).Visits);
        await RefreshFinished("analytics:site-summary:Today:Current");
        Assert.Equal(3, (await _provider.GetSiteSummary(AnalyticsPeriod.Today)).Visits);
    }

    [Fact]
    public async Task Past_the_stale_window_the_caller_waits_for_the_provider()
    {
        await _provider.GetSiteSummary(AnalyticsPeriod.Today);
        _time.Now += _options.TtlFor(AnalyticsPeriod.Today) + _options.StaleFor;

        Assert.Equal(2, (await _provider.GetSiteSummary(AnalyticsPeriod.Today)).Visits);
        Assert.Null(_cache.RefreshFor("analytics:site-summary:Today:Current"));
    }

    [Fact]
    public void Ttls_are_configurable_per_period_and_keep_the_other_defaults()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ContentIntelligence:Cache:Ttl:Last7Days"] = "00:10:00",
            ["ContentIntelligence:Cache:StaleFor"] = "00:30:00",
        }).Build();
        var services = new ServiceCollection().AddSingleton<IAnalyticsProvider>(_inner);

        services.AddAnalyticsProviderCaching(configuration);
        var options = services.BuildServiceProvider().GetRequiredService<IOptions<ProviderCacheOptions>>().Value;

        Assert.Equal(TimeSpan.FromMinutes(10), options.TtlFor(AnalyticsPeriod.Last7Days));
        Assert.Equal(TimeSpan.FromMinutes(60), options.TtlFor(AnalyticsPeriod.Yesterday));
        Assert.Equal(TimeSpan.FromMinutes(30), options.StaleFor);
    }

    [Fact]
    public void AddAnalyticsProviderCaching_wraps_the_registered_provider_and_keeps_its_lifetime()
    {
        var services = new ServiceCollection().AddScoped<IAnalyticsProvider, CountingProvider>();

        services.AddAnalyticsProviderCaching(new ConfigurationBuilder().Build());

        var registration = Assert.Single(services, d => d.ServiceType == typeof(IAnalyticsProvider));
        Assert.Equal(ServiceLifetime.Scoped, registration.Lifetime);
        using var scope = services.BuildServiceProvider().CreateScope();
        var provider = Assert.IsType<CachingAnalyticsProvider>(scope.ServiceProvider.GetRequiredService<IAnalyticsProvider>());
        Assert.IsType<CountingProvider>(provider.Inner);
    }

    [Fact]
    public void AddAnalyticsProviderCaching_needs_a_provider_first()
    {
        Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddAnalyticsProviderCaching(new ConfigurationBuilder().Build()));
    }
}
