using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit.Abstractions;

namespace ContentIntelligence.Providers.Matomo.Tests;

/// <summary>
/// Epic 1309 against a real Matomo: the catalogue and every report in it, hidden ones included.
/// Runs only with MATOMO_REPORTS_URL, MATOMO_REPORTS_SITE_ID and MATOMO_REPORTS_TOKEN (a view-only
/// token) in the environment; otherwise it passes without doing anything (CI has no credentials).
/// The token is never printed.
/// </summary>
public class MatomoReportsLiveTests(ITestOutputHelper output)
{
    [Fact]
    public async Task Every_report_in_a_live_catalogue_loads()
    {
        var url = Environment.GetEnvironmentVariable("MATOMO_REPORTS_URL");
        var token = Environment.GetEnvironmentVariable("MATOMO_REPORTS_TOKEN");
        if (string.IsNullOrEmpty(url) || string.IsNullOrEmpty(token)
            || !int.TryParse(Environment.GetEnvironmentVariable("MATOMO_REPORTS_SITE_ID"), out var siteId))
        {
            output.WriteLine("SKIP: no MATOMO_REPORTS_URL, MATOMO_REPORTS_SITE_ID and MATOMO_REPORTS_TOKEN.");
            return;
        }

        using var http = new HttpClient { BaseAddress = new Uri(url.TrimEnd('/') + "/"), Timeout = TimeSpan.FromSeconds(120) };
        var matomo = new MatomoAnalyticsProvider(http, Options.Create(new MatomoOptions { BaseUrl = url, SiteId = siteId, ApiToken = token }),
            new MatomoSiteClock(TimeProvider.System), NullLogger<MatomoAnalyticsProvider>.Instance);
        var reports = new MatomoReports(matomo);

        var catalog = await reports.GetCatalogAsync();
        Assert.NotEmpty(catalog.Sections);
        var failures = new List<string>();
        foreach (var section in catalog.Sections)
        {
            output.WriteLine($"## {section.Name} ({section.Id})");
            foreach (var report in section.Reports)
            {
                try
                {
                    var data = await reports.GetReportAsync(report.Id, ReportPeriod.Preset(AnalyticsPeriod.Last30Days), limit: 5);
                    var first = data.Rows.FirstOrDefault();
                    output.WriteLine($"ok  {report.Id} | {report.Group} / {report.Name}{(report.HiddenByDefault ? $" [hidden: {report.HiddenReason}]" : "")}"
                        + $" | metrics {string.Join(", ", report.Metrics.Select(m => $"{m.Id}:{m.Kind}"))}"
                        + $" | {data.Rows.Count} rows{(data.HasMore ? "+" : "")}, totals {data.Totals.Count}"
                        + (first is null ? "" : $" | first: {first.Label[..Math.Min(first.Label.Length, 40)]}"));
                }
                catch (Exception ex)
                {
                    failures.Add($"{report.Id}: {ex.GetType().Name} {ex.Message}");
                    output.WriteLine($"ERR {report.Id}: {ex.GetType().Name} {ex.Message}");
                }
            }
        }
        Assert.Empty(failures);
    }
}
