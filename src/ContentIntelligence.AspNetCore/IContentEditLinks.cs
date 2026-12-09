namespace ContentIntelligence.AspNetCore;

/// <summary>
/// Links a page (by URL path, ADR-009) to where editors edit it in the CMS, for the
/// "needs attention" list (US-1215). Optional: a CMS adapter registers one if it can resolve paths.
/// </summary>
public interface IContentEditLinks
{
    /// <summary>The backoffice URL for editing the page at <paramref name="path"/>; null when no content item has that path.</summary>
    string? EditUrlFor(string path);
}
