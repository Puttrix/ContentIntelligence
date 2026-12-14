using ContentIntelligence.Application.Reports;
using EPiServer.Data;
using EPiServer.Data.Dynamic;

namespace ContentIntelligence.Cms.Optimizely.Reports;

/// <summary>
/// The report settings' per-site overrides (ADR-017, US-1315) in Optimizely's Dynamic Data Store: one
/// <see cref="ReportSettingsRecord"/> per site in the <c>ContentIntelligenceReportSettings</c> store,
/// created on first use. No migration or table of the package's own.
/// </summary>
/// <remarks>Resolves the store factory per call: the store is a singleton (it caches), the factory may not be.</remarks>
public sealed class OptimizelyReportSettingsStore(IServiceProvider services) : CachedReportSettingsStore
{
    protected override Task<string?> ReadAsync(string key, CancellationToken cancellationToken)
    {
        var record = Store().Find<ReportSettingsRecord>(nameof(ReportSettingsRecord.Key), key).FirstOrDefault();
        return Task.FromResult(record?.Json);
    }

    protected override Task WriteAsync(string key, string? json, CancellationToken cancellationToken)
    {
        var store = Store();
        var record = store.Find<ReportSettingsRecord>(nameof(ReportSettingsRecord.Key), key).FirstOrDefault();
        if (json is null)
        {
            if (record is not null)
                store.Delete(record.Id);
            return Task.CompletedTask;
        }
        record ??= new ReportSettingsRecord { Id = Identity.NewIdentity(), Key = key };
        record.Json = json;
        store.Save(record);
        return Task.CompletedTask;
    }

    private DynamicDataStore Store()
    {
        var stores = (DynamicDataStoreFactory)services.GetService(typeof(DynamicDataStoreFactory))!;
        return stores.GetStore(typeof(ReportSettingsRecord)) ?? stores.CreateStore(typeof(ReportSettingsRecord));
    }
}

/// <summary>One site's overrides as JSON (ADR-017).</summary>
[EPiServerDataStore(StoreName = "ContentIntelligenceReportSettings", AutomaticallyCreateStore = true, AutomaticallyRemapStore = true)]
public sealed class ReportSettingsRecord : IDynamicData
{
    public Identity Id { get; set; } = Identity.NewIdentity();

    [EPiServerDataIndex]
    public string Key { get; set; } = "";

    public string Json { get; set; } = "";
}
