using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core;

/// <summary>
/// The analytics tool's own reports, section by section (ADR-017, Epic 1309): the dashboard's tabs.
/// One generic path for every report instead of a method each, so new reports (including those of
/// paid plugins) need no code. Bound to one site, like <see cref="IAnalyticsProvider"/>.
/// Must not depend on any vendor or CMS types.
/// </summary>
public interface IAnalyticsReports
{
    /// <summary>
    /// The sections and reports the site offers, in menu order. Reports that show individual
    /// visitors are never included.
    /// </summary>
    Task<ReportCatalog> GetCatalogAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// The figures of one report from <see cref="GetCatalogAsync"/> for the period: up to
    /// <paramref name="limit"/> rows, most important first. <paramref name="window"/> selects the
    /// comparable earlier window (US-1145).
    /// </summary>
    /// <exception cref="ArgumentException"><paramref name="reportId"/> isn't in the site's catalogue.</exception>
    Task<ReportData> GetReportAsync(string reportId, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int limit = 10,
        CancellationToken cancellationToken = default);
}
