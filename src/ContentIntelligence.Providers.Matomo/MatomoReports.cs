using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using ContentIntelligence.Core;
using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// Matomo's own reports, section by section (ADR-017, Epic 1309): the catalogue from
/// <c>API.getReportMetadata</c> and each report's rows from <c>API.getProcessedReport</c>, both in
/// English so ids and categories are stable, worded for editors by <see cref="MatomoReportGuide"/>.
/// A report id is "Module.action", plus "?name=value&amp;…" for Matomo's report parameters (e.g. a goal).
/// </summary>
public sealed partial class MatomoReports(MatomoAnalyticsProvider matomo) : IAnalyticsReports
{
    /// <summary>Most rows a report returns (Show more), however many are asked for.</summary>
    public const int MaxRows = 100;

    public async Task<ReportCatalog> GetCatalogAsync(CancellationToken cancellationToken = default)
    {
        // A period and date let Matomo include reports that depend on the site's setup (goals, ecommerce).
        using var document = await matomo.FetchReportAsync("API.getReportMetadata", new Dictionary<string, string>
        {
            ["language"] = "en",
            ["period"] = "day",
            ["date"] = "today",
            ["hideMetricsDoc"] = "0",
        });
        return ReadCatalog(document.RootElement);
    }

    internal static ReportCatalog ReadCatalog(JsonElement metadata)
    {
        if (metadata.ValueKind != JsonValueKind.Array)
            return ReportCatalog.Empty;

        var sections = new Dictionary<string, (MatomoReportGuide.Section Section, List<ReportInfo> Reports, int First)>();
        var seen = new HashSet<string>();
        var index = 0;
        foreach (var entry in metadata.EnumerateArray())
        {
            index++;
            var module = Text(entry, "module");
            var action = Text(entry, "action");
            var category = Text(entry, "category");
            if (module is null || action is null || category is null || MatomoReportGuide.IsExcluded(category, module))
                continue;
            if (entry.TryGetProperty("isSubtableReport", out var sub) && sub.ValueKind == JsonValueKind.True)
                continue;

            var info = ReadInfo(entry, module, action, category);
            if (info is null || !seen.Add(info.Id))
                continue;
            var section = MatomoReportGuide.SectionFor(category);
            if (!sections.TryGetValue(section.Id, out var bucket))
                sections[section.Id] = bucket = (section, [], index);
            bucket.Reports.Add(info);
        }

        return new ReportCatalog(sections.Values
            .OrderBy(s => MatomoReportGuide.Order(s.Section.Id))
            .ThenBy(s => s.First)
            .Select(s => new ReportSection(s.Section.Id, s.Section.Name, TogetherByGroup(s.Reports)))
            .ToList());
    }

    /// <summary>
    /// Reports in Matomo's order, but each sub-heading's reports together where the heading first appears
    /// (two of Matomo's sub-headings can share a plain name, such as "Pages" and "Page titles").
    /// </summary>
    private static List<ReportInfo> TogetherByGroup(List<ReportInfo> reports) =>
        reports.GroupBy(r => r.Group ?? "", StringComparer.Ordinal).SelectMany(g => g).ToList();

    /// <summary>A report's description for the dashboard, from its Matomo metadata; null when it has no figures.</summary>
    internal static ReportInfo? ReadInfo(JsonElement entry, string module, string action, string category)
    {
        var parameters = ReadParameters(entry);
        var id = ReportId(module, action, parameters);
        var guide = MatomoReportGuide.Find(module, action);
        var originalName = Text(entry, "name") ?? $"{module}.{action}";
        var dimension = Text(entry, "dimension");
        var single = dimension is null;

        var available = ReadMetrics(entry);
        if (available.Count == 0)
            return null;
        var metrics = ChooseMetrics(available, guide?.Metrics, single);

        // A per-item report (a goal, form or ecommerce order type) is grouped under its item, which
        // Matomo's name says: "Goal Newsletter", 'Form "contact" - Page URLs'.
        string? group;
        string name;
        if (parameters.Count > 0)
            (group, name) = MatomoReportGuide.ItemGroupAndName(originalName);
        else
            (group, name) = (MatomoReportGuide.GroupName(Text(entry, "subcategory")), guide?.Name ?? originalName);
        var description = guide?.Description ?? MatomoReportGuide.PlainText(Text(entry, "documentation"));

        return new ReportInfo(
            Id: id,
            SectionId: MatomoReportGuide.SectionFor(category).Id,
            Group: group,
            Name: name,
            OriginalName: originalName,
            Description: description,
            Single: single,
            Dimension: dimension,
            Metrics: metrics,
            HiddenByDefault: guide?.Hidden is not null,
            HiddenReason: guide?.Hidden,
            LinksToPages: guide?.LinksToPages ?? false);
    }

    public async Task<ReportData> GetReportAsync(string reportId, ReportPeriod period, PeriodWindow window = PeriodWindow.Current, int limit = 10,
        CancellationToken cancellationToken = default)
    {
        var (module, action, parameters) = ParseId(reportId);
        if (MatomoReportGuide.IsExcluded(null, module))
            throw new ArgumentException($"Report \"{reportId}\" isn't available.", nameof(reportId));

        var rows = Math.Clamp(limit, 1, MaxRows);
        var (matomoPeriod, matomoDate) = await matomo.ResolvePeriodAsync(period, window);
        var request = new Dictionary<string, string>
        {
            ["language"] = "en",
            ["period"] = matomoPeriod,
            ["date"] = matomoDate,
            ["apiModule"] = module,
            ["apiAction"] = action,
            ["format_metrics"] = "0",
            ["flat"] = "1",
            // One more row than shown tells whether there are more.
            ["filter_limit"] = (rows + 1).ToString(CultureInfo.InvariantCulture),
            ["hideMetricsDoc"] = "1",
        };
        foreach (var (key, value) in parameters)
        {
            request[key] = value;
            request[$"apiParameters[{key}]"] = value;
        }

        using var document = await matomo.FetchReportAsync("API.getProcessedReport", request);
        var root = document.RootElement;
        if (!root.TryGetProperty("metadata", out var metadata) || metadata.ValueKind != JsonValueKind.Object)
            throw new MatomoApiException($"Matomo returned no report for {reportId}.");

        var category = Text(metadata, "category") ?? "";
        var info = ReadInfo(metadata, module, action, category) ?? throw new MatomoApiException($"Report {reportId} has no figures.");
        var data = ReadData(root, info, rows);
        if (info.Metrics.Any(m => m.Kind == MetricKind.Money))
            data = data with { Currency = await CurrencyAsync() };
        return data;
    }

    /// <summary>The figures of a processed report: rows (tables) or totals (single-row reports).</summary>
    internal static ReportData ReadData(JsonElement root, ReportInfo info, int limit)
    {
        var report = root.TryGetProperty("reportData", out var data) ? data : default;
        var totalsElement = root.TryGetProperty("reportTotal", out var total) ? total : default;

        if (info.Single)
        {
            var source = report.ValueKind == JsonValueKind.Object ? report
                : report.ValueKind == JsonValueKind.Array && report.GetArrayLength() > 0 ? report[0]
                : default;
            return new ReportData(info, [], Values(source, info.Metrics));
        }

        var main = info.Metrics[0];
        var totals = Values(totalsElement, info.Metrics);
        var mainTotal = totals.GetValueOrDefault(main.Id);
        var rows = new List<ReportRow>();
        var count = 0;
        if (report.ValueKind == JsonValueKind.Array)
        {
            foreach (var row in report.EnumerateArray())
            {
                count++;
                var label = Text(row, "label") ?? "";
                var values = Values(row, info.Metrics);
                // Distribution reports ("1 visit", "2 visits", …) list every bucket: empty ones say nothing.
                if (values.GetValueOrDefault(main.Id) is 0 or null && values.Values.All(v => v is 0 or null))
                {
                    count--;
                    continue;
                }
                if (rows.Count >= limit)
                    continue;
                var share = mainTotal is > 0 && values.GetValueOrDefault(main.Id) is { } v ? Math.Round(v / mainTotal.Value, 4) : (double?)null;
                rows.Add(new ReportRow(label, values, share));
            }
        }
        return new ReportData(info, rows, totals, HasMore: count > limit);
    }

    private async Task<string?> CurrencyAsync()
    {
        try
        {
            using var site = await matomo.FetchReportAsync("SitesManager.getSiteFromId", new Dictionary<string, string>());
            return Text(site.RootElement, "currency");
        }
        catch (Exception ex) when (ex is HttpRequestException or MatomoApiException or JsonException)
        {
            return null;
        }
    }

    private static Dictionary<string, double?> Values(JsonElement source, IReadOnlyList<ReportMetric> metrics)
    {
        var values = new Dictionary<string, double?>();
        foreach (var metric in metrics)
            values[metric.Id] = source.ValueKind == JsonValueKind.Object && source.TryGetProperty(metric.Id, out var value) ? Number(value) : null;
        return values;
    }

    /// <summary>A Matomo value as a number: percentages as fractions ("45%" is 0.45), durations in seconds.</summary>
    internal static double? Number(JsonElement value)
    {
        switch (value.ValueKind)
        {
            case JsonValueKind.Number:
                return value.GetDouble();
            case JsonValueKind.String:
                var text = value.GetString()!.Trim();
                var percent = text.EndsWith('%');
                if (percent)
                    text = text[..^1];
                if (double.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var number))
                    return percent ? number / 100 : number;
                return null;
            default:
                return null;
        }
    }

    /// <summary>The metrics a report has, with names, kinds and Matomo's explanation, in Matomo's order.</summary>
    private static List<ReportMetric> ReadMetrics(JsonElement entry)
    {
        var types = entry.TryGetProperty("metricTypes", out var t) && t.ValueKind == JsonValueKind.Object ? t : default;
        var docs = entry.TryGetProperty("metricsDocumentation", out var d) && d.ValueKind == JsonValueKind.Object ? d : default;
        var metrics = new List<ReportMetric>();
        foreach (var property in new[] { "metrics", "processedMetrics" })
        {
            if (!entry.TryGetProperty(property, out var list) || list.ValueKind != JsonValueKind.Object)
                continue;
            foreach (var metric in list.EnumerateObject())
            {
                if (metrics.Any(m => m.Id == metric.Name) || metric.Name.EndsWith("_percent_of_total", StringComparison.Ordinal))
                    continue;
                var name = metric.Value.ValueKind == JsonValueKind.String ? metric.Value.GetString()! : metric.Name;
                var type = types.ValueKind == JsonValueKind.Object ? Text(types, metric.Name) : null;
                var doc = docs.ValueKind == JsonValueKind.Object ? MatomoReportGuide.PlainText(Text(docs, metric.Name)) : null;
                var kind = Kind(metric.Name, type);
                metrics.Add(new ReportMetric(metric.Name, kind == MetricKind.Duration ? WithoutUnit(name) : name, kind, doc));
            }
        }
        return metrics;
    }

    /// <summary>"Avg. Visit Duration (in seconds)" → "Avg. Visit Duration": durations are shown as "4m 30s".</summary>
    internal static string WithoutUnit(string name) =>
        UnitSuffix().Replace(name, "").TrimEnd();

    [System.Text.RegularExpressions.GeneratedRegex(@"\s*\(in sec(onds)?\)\s*$", System.Text.RegularExpressions.RegexOptions.IgnoreCase)]
    private static partial System.Text.RegularExpressions.Regex UnitSuffix();

    internal static MetricKind Kind(string id, string? type) => type switch
    {
        "percent" => MetricKind.Percent,
        "money" => MetricKind.Money,
        "duration_s" or "duration_ms" => MetricKind.Duration,
        "number" => MetricKind.Number,
        _ when id.Contains("rate", StringComparison.Ordinal) => MetricKind.Percent,
        _ when id.StartsWith("avg_time", StringComparison.Ordinal) || id.Contains("_time_", StringComparison.Ordinal) => MetricKind.Duration,
        _ when id.Contains("revenue", StringComparison.Ordinal) || id.Contains("price", StringComparison.Ordinal) => MetricKind.Money,
        _ => MetricKind.Number,
    };

    /// <summary>
    /// The figures to show, most important first. The guide's list when it names one; otherwise up to six
    /// for a single row, and for a table its main count plus up to two telling rates or averages.
    /// </summary>
    internal static List<ReportMetric> ChooseMetrics(List<ReportMetric> available, string[]? preferred, bool single)
    {
        if (preferred is not null)
        {
            var chosen = preferred.Select(id => available.FirstOrDefault(m => m.Id == id)).OfType<ReportMetric>().ToList();
            if (chosen.Count > 0)
                return chosen;
        }
        if (single)
            return available.Where(m => !m.Id.StartsWith("max_", StringComparison.Ordinal)).Take(6).ToList();

        var main = MatomoReportGuide.MainMetrics.Select(id => available.FirstOrDefault(m => m.Id == id)).OfType<ReportMetric>().FirstOrDefault()
            ?? available[0];
        var rest = MatomoReportGuide.SecondaryMetrics
            .Select(id => available.FirstOrDefault(m => m.Id == id))
            .OfType<ReportMetric>()
            .Where(m => m.Id != main.Id)
            .Take(2);
        return [main, .. rest];
    }

    private static SortedDictionary<string, string> ReadParameters(JsonElement entry)
    {
        var parameters = new SortedDictionary<string, string>(StringComparer.Ordinal);
        if (entry.TryGetProperty("parameters", out var list) && list.ValueKind == JsonValueKind.Object)
            foreach (var p in list.EnumerateObject())
                if (p.Value.ValueKind is JsonValueKind.String or JsonValueKind.Number)
                    parameters[p.Name] = p.Value.ToString();
        return parameters;
    }

    internal static string ReportId(string module, string action, IReadOnlyDictionary<string, string> parameters) =>
        parameters.Count == 0
            ? $"{module}.{action}"
            : $"{module}.{action}?{string.Join('&', parameters.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => $"{p.Key}={p.Value}"))}";

    /// <summary>
    /// Module, action and parameters of a report id. Only letters, digits and a few safe characters are
    /// accepted, so an id can never smuggle another Matomo call or parameter in.
    /// </summary>
    /// <exception cref="ArgumentException">The id isn't a valid report id.</exception>
    internal static (string Module, string Action, Dictionary<string, string> Parameters) ParseId(string reportId)
    {
        var match = IdPattern().Match(reportId ?? "");
        if (!match.Success)
            throw new ArgumentException($"\"{reportId}\" isn't a report id.", nameof(reportId));
        var parameters = new Dictionary<string, string>(StringComparer.Ordinal);
        if (match.Groups["params"].Success)
            foreach (var pair in match.Groups["params"].Value.Split('&'))
            {
                var parts = pair.Split('=', 2);
                if (parts.Length != 2 || !ParamName().IsMatch(parts[0]) || !ParamValue().IsMatch(parts[1])
                    || parts[0] is "module" or "method" or "token_auth" or "idSite" or "format" or "period" or "date" or "segment"
                    || !parameters.TryAdd(parts[0], parts[1]))
                    throw new ArgumentException($"\"{reportId}\" isn't a report id.", nameof(reportId));
            }
        return (match.Groups["module"].Value, match.Groups["action"].Value, parameters);
    }

    private static string? Text(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    [GeneratedRegex(@"^(?<module>[A-Za-z][A-Za-z0-9]{0,63})\.(?<action>[A-Za-z][A-Za-z0-9]{0,63})(\?(?<params>[^?]{1,256}))?$")]
    private static partial Regex IdPattern();

    [GeneratedRegex("^[A-Za-z][A-Za-z0-9_]{0,31}$")]
    private static partial Regex ParamName();

    [GeneratedRegex("^[A-Za-z0-9_-]{1,64}$")]
    private static partial Regex ParamValue();
}
