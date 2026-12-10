using System.Reflection;
using Umbraco.Cms.Core.Manifest;
using Umbraco.Cms.Core.Serialization;
using Umbraco.Cms.Infrastructure.Manifest;

namespace ContentIntelligence.Cms.Umbraco.Manifest;

/// <summary>
/// Registers the backoffice extensions (dashboard, Insights workspace view) from the manifest
/// embedded in this assembly, with the package's own version (GitHub issue #1). A manifest file
/// in <c>App_Plugins</c> would carry a typed-in version that drifts from the NuGet version.
/// </summary>
public sealed class ContentIntelligencePackageManifestReader(IJsonSerializer jsonSerializer) : IPackageManifestReader
{
    public const string ResourceName = "ContentIntelligence.Cms.Umbraco.umbraco-package.json";

    public Task<IEnumerable<PackageManifest>> ReadPackageManifestsAsync()
    {
        var assembly = typeof(ContentIntelligencePackageManifestReader).Assembly;
        using var stream = assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Embedded resource {ResourceName} not found.");
        using var reader = new StreamReader(stream);
        var manifest = jsonSerializer.Deserialize<PackageManifest>(reader.ReadToEnd())
            ?? throw new InvalidOperationException($"Embedded resource {ResourceName} is not a package manifest.");
        manifest.Version = PackageVersion(assembly);
        return Task.FromResult<IEnumerable<PackageManifest>>([manifest]);
    }

    /// <summary>The NuGet package version: the informational version without the "+commit" suffix.</summary>
    public static string PackageVersion(Assembly assembly) =>
        WithoutCommit(assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
            ?? assembly.GetName().Version?.ToString(3)
            ?? "0.0.0");

    /// <summary>"0.3.0+c688e0f" becomes "0.3.0"; a version without a commit is returned as is.</summary>
    public static string WithoutCommit(string informationalVersion)
    {
        var plus = informationalVersion.IndexOf('+');
        return plus < 0 ? informationalVersion : informationalVersion[..plus];
    }
}
