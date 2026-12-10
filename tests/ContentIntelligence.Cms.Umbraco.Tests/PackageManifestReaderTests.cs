using System.Reflection;
using System.Text.Json;
using ContentIntelligence.Cms.Umbraco.Manifest;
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
        Assert.Contains("ContentIntelligence.Dashboard", aliases);
        Assert.Equal(2, aliases.Length);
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
