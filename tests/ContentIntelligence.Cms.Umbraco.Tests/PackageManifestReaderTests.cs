using System.Reflection;
using System.Text.Json;
using ContentIntelligence.Cms.Umbraco.Manifest;
using ContentIntelligence.Cms.Umbraco.Migrations;
using global::Umbraco.Cms.Infrastructure.Serialization;

namespace ContentIntelligence.Cms.Umbraco.Tests;

/// <summary>
/// GitHub issue #1: the backoffice manifest reports the package version, not a typed-in one.
/// </summary>
public class PackageManifestReaderTests
{
    private static readonly Assembly Adapter = typeof(ContentIntelligencePackageManifestReader).Assembly;

    private static async Task<global::Umbraco.Cms.Core.Manifest.PackageManifest> ReadAsync()
    {
        var reader = new ContentIntelligencePackageManifestReader(new SystemTextJsonSerializer(new DefaultJsonSerializerEncoderFactory()));
        return Assert.Single(await reader.ReadPackageManifestsAsync());
    }

    [Fact]
    public async Task Manifest_version_is_the_assembly_package_version()
    {
        var manifest = await ReadAsync();

        var informational = Adapter.GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion;
        Assert.Equal(informational.Split('+')[0], manifest.Version);
        Assert.DoesNotContain("+", manifest.Version);
    }

    [Fact]
    public async Task Manifest_registers_the_dashboard_and_the_insights_view()
    {
        var manifest = await ReadAsync();

        Assert.Equal("Content Intelligence", manifest.Name);
        var aliases = manifest.Extensions
            .Select(e => JsonSerializer.SerializeToElement(e).GetProperty("alias").GetString())
            .ToArray();
        Assert.Contains("ContentIntelligence.Section", aliases);
        Assert.Contains("ContentIntelligence.Dashboard", aliases);
        Assert.Equal(3, aliases.Length);
    }

    /// <summary>
    /// US-1308: the dashboard shows only in its own section. Without a section condition the
    /// backoffice shows a dashboard in every section; the old <c>meta.sections</c> is ignored.
    /// </summary>
    [Fact]
    public void Dashboard_is_limited_to_the_content_intelligence_section()
    {
        using var stream = Adapter.GetManifestResourceStream(ContentIntelligencePackageManifestReader.ResourceName)!;
        using var doc = JsonDocument.Parse(stream);
        var extensions = doc.RootElement.GetProperty("extensions").EnumerateArray().ToArray();

        var section = Assert.Single(extensions, e => e.GetProperty("type").GetString() == "section");
        Assert.Equal(GrantSectionToAdministrators.SectionAlias, section.GetProperty("alias").GetString());
        Assert.Equal("Content Intelligence", section.GetProperty("meta").GetProperty("label").GetString());

        var dashboard = Assert.Single(extensions, e => e.GetProperty("type").GetString() == "dashboard");
        Assert.False(dashboard.GetProperty("meta").TryGetProperty("sections", out _));
        var condition = Assert.Single(dashboard.GetProperty("conditions").EnumerateArray());
        Assert.Equal("Umb.Condition.SectionAlias", condition.GetProperty("alias").GetString());
        Assert.Equal(GrantSectionToAdministrators.SectionAlias, condition.GetProperty("match").GetString());
    }

    [Fact]
    public void Embedded_manifest_has_no_typed_in_version()
    {
        using var stream = Adapter.GetManifestResourceStream(ContentIntelligencePackageManifestReader.ResourceName);
        Assert.NotNull(stream);
        using var doc = JsonDocument.Parse(stream);
        Assert.False(doc.RootElement.TryGetProperty("version", out _));
    }

    [Theory]
    [InlineData("0.3.0+c688e0f1", "0.3.0")]
    [InlineData("0.3.0-beta.1", "0.3.0-beta.1")]
    public void Package_version_drops_the_commit_suffix(string informational, string expected)
    {
        Assert.Equal(expected, ContentIntelligencePackageManifestReader.WithoutCommit(informational));
    }
}
