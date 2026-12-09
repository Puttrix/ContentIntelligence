using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ContentIntelligence.Providers.Matomo.Tests;

/// <summary>
/// US-1222: missing or invalid Matomo settings are named before any request is made, the site still
/// starts, and registering the provider twice (the Umbraco composer plus an old Program.cs call) is harmless.
/// </summary>
public class MatomoSetupTests
{
    private const string Section = MatomoOptions.SectionName;

    private static MatomoOptions Options(string? baseUrl = "https://matomo.example.org", int siteId = 1, string? token = "t", params MatomoSiteOptions[] sites) =>
        new() { BaseUrl = baseUrl!, SiteId = siteId, ApiToken = token!, Sites = [.. sites] };

    private static IConfiguration Config(params (string Key, string Value)[] settings) =>
        new ConfigurationBuilder().AddInMemoryCollection(settings.Select(s => KeyValuePair.Create(s.Key, (string?)s.Value))).Build();

    [Fact]
    public void Complete_settings_have_no_problems()
    {
        Assert.Empty(MatomoSetup.Problems(Options()));
    }

    [Fact]
    public void Missing_settings_are_named_by_their_keys()
    {
        Assert.Equal(
            [$"{Section}:BaseUrl is missing.", $"{Section}:ApiToken is missing.", $"{Section}:SiteId is missing or not a positive number."],
            MatomoSetup.Problems(Options(baseUrl: null, siteId: 0, token: null)));
    }

    [Theory]
    [InlineData("matomo.example.org")]
    [InlineData("ftp://matomo.example.org")]
    [InlineData("/matomo")]
    public void A_base_url_that_is_not_an_absolute_http_url_is_a_problem(string baseUrl)
    {
        Assert.Contains("BaseUrl must be an absolute http(s) URL", Assert.Single(MatomoSetup.Problems(Options(baseUrl: baseUrl))));
    }

    [Fact]
    public void A_problem_never_contains_the_token()
    {
        var problems = MatomoSetup.Problems(Options(baseUrl: "not a url", token: "secret-token-value"));

        Assert.DoesNotContain(problems, p => p.Contains("secret-token-value"));
    }

    [Fact]
    public void Each_site_needs_a_site_id_and_a_matomo_of_its_own_or_the_top_level_one()
    {
        var problems = MatomoSetup.Problems(Options(baseUrl: null, siteId: 0, token: null,
            new MatomoSiteOptions { Key = "a", SiteId = 3, BaseUrl = "https://a.matomo.cloud", ApiToken = "x" },
            new MatomoSiteOptions { Key = "b", SiteId = 0 },
            new MatomoSiteOptions { Key = "c", SiteId = 5, BaseUrl = "bad" }));

        Assert.Equal(
            [
                $"{Section}:Sites:1:SiteId is missing or not a positive number.",
                $"{Section}:BaseUrl is missing.",
                $"{Section}:ApiToken is missing.",
                $"{Section}:Sites:2:BaseUrl must be an absolute http(s) URL, such as https://matomo.example.org.",
            ],
            problems);
    }

    [Fact]
    public void The_old_section_name_is_used_in_the_problems_when_the_settings_come_from_it()
    {
        Assert.Equal(["Matomo:ApiToken is missing."], MatomoSetup.Problems(Options(token: null), MatomoOptions.LegacySectionName));
    }

    [Fact]
    public async Task Without_settings_the_site_starts_and_every_call_says_what_to_set()
    {
        var services = new ServiceCollection();
        services.AddMatomoAnalyticsProvider(Config());
        using var provider = services.BuildServiceProvider();

        var factory = provider.GetRequiredService<IAnalyticsProviderFactory>();
        var analytics = provider.GetRequiredService<IAnalyticsProvider>();

        Assert.Single(factory.Sites);
        Assert.Equal(3, factory.SetupProblems.Count);
        var error = await Assert.ThrowsAsync<AnalyticsNotConfiguredException>(() => analytics.GetSiteSummary(AnalyticsPeriod.Today));
        Assert.Equal(factory.SetupProblems, error.Problems);
    }

    [Fact]
    public void Registering_twice_binds_the_settings_once()
    {
        var config = Config(($"{Section}:BaseUrl", "https://m.test"), ($"{Section}:ApiToken", "t"), ($"{Section}:SiteId", "1"),
            ($"{Section}:Sites:0:Key", "a"), ($"{Section}:Sites:0:SiteId", "1"),
            ($"{Section}:Sites:1:Key", "b"), ($"{Section}:Sites:1:SiteId", "2"));
        var services = new ServiceCollection();

        services.AddMatomoAnalyticsProvider(config);
        services.AddMatomoAnalyticsProvider(config);
        using var provider = services.BuildServiceProvider();

        var factory = provider.GetRequiredService<IAnalyticsProviderFactory>();
        Assert.Empty(factory.SetupProblems);
        Assert.Equal(["a", "b"], factory.Sites.Select(s => s.Key));
        Assert.Single(services, d => d.ServiceType == typeof(MatomoAnalyticsProviderFactory));
    }
}
