using ContentIntelligence.Core.Models;

namespace ContentIntelligence.Core;

/// <summary>
/// Provides SEO findings for a content item. TRD section 4. The first
/// implementation lands with US-674; this interface must not depend on
/// any vendor or CMS types.
/// </summary>
public interface ISeoProvider
{
    /// <summary>Analyzes SEO for the given content item.</summary>
    Task<SeoReport> Analyze(Guid contentId);
}
