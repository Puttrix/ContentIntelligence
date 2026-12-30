using System.Reflection;

namespace ContentIntelligence.ArchitectureTests;

/// <summary>
/// Enforces ADR-001: Core, Domain, Application, Infrastructure and the shared
/// AspNetCore API layer (ADR-007) must never reference a CMS framework.
/// Checked at the assembly level (not just csproj text) so it still catches
/// a transitive NuGet package pulling in a CMS SDK.
/// </summary>
public class CoreIsCmsAgnosticTests
{
    private static readonly string[] ForbiddenAssemblyNamePrefixes =
    {
        "Umbraco",
        "Optimizely",
        "EPiServer", // legacy Optimizely CMS assembly prefix
        "Microsoft.Extensions.AI", // ADR-018: the assistant tool layer stays free of any AI framework
    };

    private static readonly Type[] CoreLayerMarkerTypes =
    {
        typeof(Domain.AssemblyMarker),
        typeof(Core.AssemblyMarker),
        typeof(Application.AssemblyMarker),
        typeof(Infrastructure.AssemblyMarker),
        typeof(AspNetCore.AssemblyMarker),
        typeof(Assistant.AssemblyMarker), // ADR-018: the assistant tools, bundled into the CMS add-ons
    };

    [Fact]
    public void Core_layer_assemblies_do_not_reference_any_cms_framework()
    {
        var violations = new List<string>();

        foreach (var markerType in CoreLayerMarkerTypes)
        {
            var assembly = markerType.Assembly;
            var referencedCmsAssemblies = assembly
                .GetReferencedAssemblies()
                .Where(referenced => ForbiddenAssemblyNamePrefixes.Any(prefix =>
                    referenced.Name is not null &&
                    referenced.Name.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)))
                .Select(referenced => referenced.Name)
                .ToList();

            if (referencedCmsAssemblies.Count > 0)
            {
                violations.Add($"{assembly.GetName().Name} references: {string.Join(", ", referencedCmsAssemblies)}");
            }
        }

        Assert.True(
            violations.Count == 0,
            "ADR-001 violation - Core layer must not reference any CMS framework:\n" + string.Join("\n", violations));
    }
}
