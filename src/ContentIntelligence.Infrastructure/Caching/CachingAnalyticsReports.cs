using System.Globalization;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;
using Microsoft.Extensions.Options;

namespace ContentIntelligence.Infrastructure.Caching;

/// <summary>
/// Caches an <see cref="IAnalyticsReports"/> (ADR-017, US-1312) in the shared provider cache: the
/// catalogue for <see cref="CatalogTtl"/>, a report like the provider's other figures for its period.
/// <paramref name="keyPrefix"/> keeps sites apart, as for <see cref="CachingAnalyticsProvider"/>.
/// </summary>
public sealed class CachingAnalyticsReports(
    IAnalyticsReports inner,
    ProviderResponseCache cache,
    IOptions<ProviderCacheOptions> options,
    string keyPrefix = "") : IAnalyticsReports
{
    /// <summary>How long a site's report catalogue is reused: it changes only when Matomo's setup does.</summary>
    public static readonly TimeSpan CatalogTtl = TimeSpan.FromHours(1);

    public IAnalyticsReports Inner => inner;

    public Task<ReportCatalog> GetCatalogAsync(CancellationToken cancellationToken = default) =>
        cache.GetOrFetchAsync($"{keyPrefix}reports:catalog", CatalogTtl, () => inner.GetCatalogAsync(cancellationToken));

    public Task<ReportData> GetReportAsync(string reportId, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int limit = 10,
        CancellationToken cancellationToken = default) =>
        cache.GetOrFetchAsync(
            $"{keyPrefix}reports:report:{period}:{window}:{limit.ToString(CultureInfo.InvariantCulture)}:{reportId}",
            Ttl(period, window),
            () => inner.GetReportAsync(reportId, period, window, limit, cancellationToken));

    private TimeSpan Ttl(ReportPeriod period, PeriodWindow window) => options.Value.TtlFor(period, window);
}
