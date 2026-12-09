namespace ContentIntelligence.Core.Models;

/// <summary>
/// SEO findings for a single content item, as returned by an
/// <see cref="ISeoProvider"/>. Shape will grow when the SEO provider
/// implementation lands (US-674).
/// </summary>
public sealed record SeoReport(Guid ContentId);
