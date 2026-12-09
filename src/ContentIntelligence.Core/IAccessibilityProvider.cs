using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core;

/// <summary>
/// Provides accessibility findings for a content item. TRD section 4. The
/// first implementation is Providers.AxeCore (US-673); this interface must
/// not depend on axe-core, or any other vendor or CMS, types.
/// </summary>
public interface IAccessibilityProvider
{
    /// <summary>Analyzes accessibility for the given content item.</summary>
    Task<AccessibilityReport> Analyze(Guid contentId);
}
