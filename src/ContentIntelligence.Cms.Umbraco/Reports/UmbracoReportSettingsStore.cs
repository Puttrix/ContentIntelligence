using ContentIntelligence.Application.Reports;
using Umbraco.Cms.Core.Services;

namespace ContentIntelligence.Cms.Umbraco.Reports;

/// <summary>
/// The report settings' per-site overrides (ADR-017, US-1314) in Umbraco's key-value store
/// (<see cref="IKeyValueService"/>), under <c>ContentIntelligence.Reports.&lt;siteKey&gt;</c>. No migration
/// or table of the package's own. The store can't delete a key, so "back to defaults" saves an empty value.
/// </summary>
public sealed class UmbracoReportSettingsStore(IKeyValueService keyValues) : CachedReportSettingsStore
{
    protected override Task<string?> ReadAsync(string key, CancellationToken cancellationToken) =>
        Task.FromResult(keyValues.GetValue(key));

    protected override Task WriteAsync(string key, string? json, CancellationToken cancellationToken)
    {
        keyValues.SetValue(key, json ?? "");
        return Task.CompletedTask;
    }
}
