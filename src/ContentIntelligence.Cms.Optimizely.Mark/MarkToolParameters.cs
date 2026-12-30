using System.ComponentModel;
using System.ComponentModel.DataAnnotations;

namespace ContentIntelligence.Cms.Optimizely.Mark;

// The tools' parameters as Mark sees them in the discovery document (US-1371). Worded for Mark: it doesn't send
// the page the editor has open, so its model writes the page's URL itself (US-1370's Mark test), and it sends
// periods as free text ("last month"), which the tool layer reads.

internal static class MarkText
{
    public const string Period =
        "The period, in words or as a key: today, yesterday, last 7 days, last 30 days, this month, last week or last month "
        + "(the default), or a date range as yyyy-MM-dd..yyyy-MM-dd.";

    public const string Site = "The analytics site's key, only for a CMS with several configured sites. Leave empty for the default site.";

    public const string PageUrl =
        "The page's public URL or path as a visitor sees it, for example https://www.example.com/en/about/ or /en/about/. "
        + "Any form works: with or without the language prefix and the trailing slash. In the CMS edit view, use the open "
        + "page's public URL (the CMS preview URL works too).";
}

public sealed class MarkPageParameters
{
    [Required]
    [Description(MarkText.PageUrl)]
    public string Url { get; set; } = "";

    [Description(MarkText.Period)]
    public string? Period { get; set; }

    [Description(MarkText.Site)]
    public string? Site { get; set; }
}

public sealed class MarkSiteParameters
{
    [Description(MarkText.Period)]
    public string? Period { get; set; }

    [Description(MarkText.Site)]
    public string? Site { get; set; }
}

public sealed class MarkTopPagesParameters
{
    [Description("How many pages, 1 to 20 (default 10).")]
    public int? Count { get; set; }

    [Description(MarkText.Period)]
    public string? Period { get; set; }

    [Description(MarkText.Site)]
    public string? Site { get; set; }
}

public sealed class MarkTrafficSourcesParameters
{
    [Description("A page's public URL or path, for the visits that entered the site on that page. Leave empty for the whole site.")]
    public string? Url { get; set; }

    [Description(MarkText.Period)]
    public string? Period { get; set; }

    [Description(MarkText.Site)]
    public string? Site { get; set; }
}
