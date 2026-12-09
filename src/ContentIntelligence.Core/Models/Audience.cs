namespace ContentIntelligence.Core.Models;

/// <summary>Visits for one value of a dimension (US-1221): a device type, browser, operating system or region.</summary>
public sealed record DimensionVisits(string Label, int Visits);

/// <summary>Visits from one country (US-1221); <paramref name="Code"/> is its ISO 3166 code in lower case ("xx" when unknown).</summary>
public sealed record CountryVisits(string Code, string Name, int Visits);

/// <summary>
/// The site's visits, or those that viewed one page, by device and by place (US-1221, PRD-v1 section 7
/// "Devices", "Geography"), most visits first. <paramref name="Visits"/> is the total, for shares.
/// <paramref name="Regions"/> is empty when the analytics tool can't place visits in regions.
/// No visits is <see cref="None"/>.
/// </summary>
public sealed record AudienceReport(
    int Visits,
    IReadOnlyList<DimensionVisits> DeviceTypes,
    IReadOnlyList<DimensionVisits> Browsers,
    IReadOnlyList<DimensionVisits> OperatingSystems,
    IReadOnlyList<CountryVisits> Countries,
    IReadOnlyList<DimensionVisits> Regions)
{
    public static AudienceReport None { get; } = new(0, [], [], [], [], []);
}
