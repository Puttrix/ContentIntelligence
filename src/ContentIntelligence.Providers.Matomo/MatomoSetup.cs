namespace ContentIntelligence.Providers.Matomo;

/// <summary>
/// Checks the Matomo settings before any request is made (US-1222), so a site with missing or
/// invalid settings gets a clear "not configured" message naming the settings to fix, instead of
/// an error from deep inside a request. Problems name setting keys, never their values.
/// </summary>
public static class MatomoSetup
{
    /// <summary>The problems with <paramref name="options"/>, read from <paramref name="section"/>; empty when it can be used.</summary>
    public static IReadOnlyList<string> Problems(MatomoOptions options, string section = MatomoOptions.SectionName)
    {
        var problems = new List<string>();
        if (options.Sites.Count == 0)
        {
            CheckBaseUrl(problems, options.BaseUrl, section);
            CheckToken(problems, options.ApiToken, section);
            CheckSiteId(problems, options.SiteId, section);
            return problems;
        }

        // Several sites (ADR-012): each needs a SiteId, and a Matomo URL and token, its own or the
        // top-level one. A missing top-level setting is reported once, under the top-level key.
        for (var i = 0; i < options.Sites.Count; i++)
        {
            var site = options.Sites[i];
            var path = $"{section}:Sites:{i}";
            CheckSiteId(problems, site.SiteId, path);
            if (string.IsNullOrWhiteSpace(site.BaseUrl))
                CheckBaseUrl(problems, options.BaseUrl, section);
            else
                CheckBaseUrl(problems, site.BaseUrl, path);
            if (string.IsNullOrWhiteSpace(site.ApiToken))
                CheckToken(problems, options.ApiToken, section);
        }

        problems.AddRange(options.Sites
            .Select(s => string.IsNullOrWhiteSpace(s.Key) ? s.SiteId.ToString(System.Globalization.CultureInfo.InvariantCulture) : s.Key)
            .GroupBy(k => k)
            .Where(g => g.Count() > 1)
            .Select(g => $"Two sites under {section}:Sites have the key \"{g.Key}\"; give each a unique Key."));
        return problems.Distinct().ToList();
    }

    private static void CheckBaseUrl(List<string> problems, string? baseUrl, string path)
    {
        if (string.IsNullOrWhiteSpace(baseUrl))
            problems.Add($"{path}:BaseUrl is missing.");
        else if (!Uri.TryCreate(baseUrl, UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp))
            problems.Add($"{path}:BaseUrl must be an absolute http(s) URL, such as https://matomo.example.org.");
    }

    private static void CheckToken(List<string> problems, string? token, string path)
    {
        if (string.IsNullOrWhiteSpace(token))
            problems.Add($"{path}:ApiToken is missing.");
    }

    private static void CheckSiteId(List<string> problems, int siteId, string path)
    {
        if (siteId <= 0)
            problems.Add($"{path}:SiteId is missing or not a positive number.");
    }
}
