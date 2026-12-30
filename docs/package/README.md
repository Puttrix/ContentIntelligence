# Content Intelligence for Umbraco

Matomo analytics inside the Umbraco backoffice, so editors can see whether a page is working without leaving Umbraco.

![The Content Intelligence dashboard in its own section of the Umbraco backoffice](https://raw.githubusercontent.com/Puttrix/ContentIntelligence/HEAD/docs/package/screenshots/dashboard.png)

## What you see

**A Content Intelligence section in the top menu**, with a dashboard for the whole site:
- Visits, page views, unique visitors, bounce rate, time on site and goal conversions, each compared with the previous period.
- The pages that need attention, with the reasons in plain language, such as "Visits down 42% vs the previous 30 days."
- Tabs that follow Matomo's own menu: an Overview (key figures, visitors right now, visits over time and the pages that need attention), then Visitors, Behaviour, Acquisition and Goals, and Ecommerce, Funnels, Forms, Media and AI Assistants when the site's Matomo has them. Each tab opens with a one-line summary, such as "Visits fell 5% to 2,190 compared with the previous period."
- Plain-language report names with a line on what each one tells you, short tables with "Show more", and links from page rows to the page in the CMS. Matomo's own name is shown in small print.
- Top pages, traffic sources (search engines, direct, websites, social networks, campaigns, and AI assistants such as ChatGPT), goals, events, site search (including searches that found nothing), devices and locations.
- A Settings tab for administrators, to hide or show sections and reports per site.

**An Insights tab on every document**, for that page:
- Its figures and trend, and a status (Healthy, Watch, Needs attention) with the reasons.
- Where its visitors came from, its goals and events, and its devices and locations.
- Its page flow: the pages visitors came from and went to next, shown when the editor asks for it.

Periods: last month (the default), last week, this month, the last 7 or 30 days, today, yesterday, or a custom range. Last week runs Monday to Sunday, and last week and last month are compared with the whole week or month before. Several sites can each have their own Matomo site or Matomo instance.

## Requirements

- Umbraco 17 (17.8 or later), Umbraco 18 (18.3 or later recommended: 18.0–18.2 pull in packages with known security advisories) or Umbraco 19
- A Matomo instance, self-hosted or Matomo Cloud (AI assistants need Matomo 5.5 or later)
- A Matomo API token with view access to the site

**Umbraco versions:** each release supports the Umbraco versions listed above, which it has been tested on. Newer Umbraco majors are added once tested; until then the package's version range excludes them, so a site can't install an untested combination.

## Install

```bash
dotnet add package ContentIntelligence.Umbraco
```

No code is needed: the package registers the dashboard, the Insights tab, its API and the Matomo connection itself.

**Who sees the section:** Umbraco shows a section only to the user groups that have access to it. On its first start with the package, the site gives the Administrators group access to the Content Intelligence section. To give it to editors or other groups, open **Users > User groups**, choose the group, add **Content Intelligence** under **Sections** and save; the users may need to reload the backoffice. The Insights tab on documents needs no extra access.

**Central package management** (`Directory.Packages.props` with `ManagePackageVersionsCentrally`): `dotnet add package` puts the version in `Directory.Packages.props` and a reference without a version in the project. By hand, that is:

```xml
<!-- Directory.Packages.props -->
<PackageVersion Include="ContentIntelligence.Umbraco" Version="0.5.0" />

<!-- the Umbraco site's .csproj -->
<PackageReference Include="ContentIntelligence.Umbraco" />
```

**Upgrades:** while the package is at 0.x, a minor version can change settings or behaviour. A plain version, as above, stays on that version until you change it, so upgrade on purpose and read the release notes on GitHub first.

## Configure

Add three settings and restart the site:

```json
{
  "ContentIntelligence": {
    "Matomo": {
      "BaseUrl": "https://your-matomo-instance",
      "SiteId": 1,
      "ApiToken": "a-read-only-api-token"
    }
  }
}
```

- **BaseUrl:** the address of your Matomo, for example `https://example.matomo.cloud`. Use `https://`: the token is sent with every request, and the dashboard shows a warning for a plain `http://` address on another machine.
- **SiteId:** the site's ID in Matomo (Administration → Websites → Manage).
- **ApiToken:** a Matomo API token; see below.

Keep the token out of `appsettings.json`: use an environment variable or a secret store. The environment variable names are:

| Setting | Environment variable |
|---|---|
| BaseUrl | `ContentIntelligence__Matomo__BaseUrl` |
| SiteId | `ContentIntelligence__Matomo__SiteId` |
| ApiToken | `ContentIntelligence__Matomo__ApiToken` |

**Docker Compose:** pass the token from the host's environment or an `.env` file, and keep the other two settings in `appsettings.json`:

```yaml
services:
  umbraco:
    environment:
      - ContentIntelligence__Matomo__ApiToken=${MATOMO_API_TOKEN}
```

Don't add `BaseUrl` or `SiteId` as `${VAR:-}` "just in case": when the variable isn't set, the site gets an empty value, which overrides `appsettings.json` and leaves Matomo not configured.

**A name for the site:** without a `Name` in the settings, the site is named after its Matomo site. To set your own, or to add more sites (each with its own Matomo site or instance), list them under `ContentIntelligence:Matomo:Sites`, each with a `SiteId` and an optional `Name`; see the documentation on GitHub.

**One row per page:** Matomo counts `/about`, `/about/` and `/about/index` as separate pages. The package adds them together: Top pages shows one row with their summed figures, and a page's Insights tab counts all its forms. Rows can therefore differ from Matomo's own Pages report, while the totals stay the same. Query strings (`/about?campaign=x`) and different hosts stay separate rows. Page flow uses the most viewed form. To see Matomo's rows unchanged, set `ContentIntelligence:Matomo:MergeUrlForms` to `false`.

Until the settings are complete, the dashboard says "Matomo is not configured" and names the missing settings. Umbraco itself starts as usual.

### Report sections and settings

The dashboard shows the reports the site's Matomo lists for it, so a section appears only when Matomo has it (Funnels, Forms and Media are Matomo plugins). Reports on individual visitors (heatmaps, session recordings, user IDs, the visits log) are never shown.

Some reports start hidden: technical ones (browser versions, screen sizes, device models) and ones a tab already summarises. Administrators (members of the Administrators user group) change what is shown per site on the dashboard's **Settings** tab; the change applies to everyone who uses the dashboard. Defaults for every site, or for one site, can be set in configuration; the Settings tab overrides them:

```json
{
  "ContentIntelligence": {
    "Reports": {
      "Hide": ["ai-assistants", "UserCountry.getCity"],
      "Show": ["DevicesDetection.getBrowserVersions"],
      "Sites": { "shop": { "Show": ["ecommerce"] } }
    }
  }
}
```

The ids are section ids (`visitors`, `behaviour`, `acquisition`, `goals`, `ecommerce`, `funnels`, `forms`, `media`, `ai-assistants`) and Matomo report ids (`Module.action`), which the Settings tab shows when you point at a report. Hiding a section hides its reports. `Sites` uses the site keys from `ContentIntelligence:Matomo:Sites`.

### Check the connection

At startup the package asks Matomo for each configured site, in the background, and logs the result:

```
Content Intelligence: Matomo OK, site 5 "Corporate site" (5).
Content Intelligence: Matomo site 5 (5) can't be read. Matomo said: Unable to authenticate with the provided token. It is either invalid or expired.
```

It also registers an ASP.NET Core health check named `content-intelligence-matomo`: Healthy when every site can be read, Degraded when Matomo is not configured, Unhealthy with the reason when a site can't be read. The result is kept for a minute. To expose it, map a health endpoint in `Program.cs`, for example `app.MapHealthChecks("/health");`.

### The Matomo token

Use a token that can only read:
1. In Matomo, create a user for Umbraco and give it **view** access to the site (Administration → System → Users).
2. Log in to Matomo as that user and create a token (Administration → Personal → Security → Auth tokens). Matomo can restrict a token to secure requests only; the package works with that, because it always sends the token in the request body.

A token from a user with more access also works, but gives the site more rights in Matomo than it needs. If the token can change Matomo (admin or write access, or a super user), the dashboard shows a notice and the log has a warning, once per start.

## Privacy

- Only aggregated figures are shown; no visitor-level data is read or stored.
- The only thing the package stores is which reports are shown on each site, in Umbraco's key-value table.
- Umbraco talks only to your own Matomo. No other service is called.
- The Matomo token stays on the server and never reaches the browser. The package's API requires a logged-in backoffice user.
- The Insights tab appears only on documents the user can open in Umbraco.
- Every backoffice user with access to the Content Intelligence section sees every configured site's figures. To keep a site's analytics apart, give it its own Matomo site and token in a separate install.

## Known Matomo limits

- **Unique visitors** are left out, as in Matomo's own reports, for periods Matomo doesn't calculate them for. Self-hosted Matomo calculates them for days, weeks and months by default; for date ranges (the last 7 or 30 days, custom ranges) an administrator can turn them on (`enable_processing_unique_visitors_range = 1` in its `config.ini.php`), at the cost of slower processing. Matomo Cloud calculates them for days and weeks; monthly figures are available from Matomo on request.
- **Low-traffic pages:** in reports over several days, Matomo folds its least visited pages into "Others", so such a page can show "No analytics" in its Insights tab.
- **A page's first load can be slow:** the figures for one page use Matomo segments, which Matomo processes the first time they're asked for, sometimes for up to a minute. After that they're cached.
- **Page flow** is built from raw visit data on every request, so it can take around 20 seconds for 30 days on a busy site. If Matomo gives up, a shorter period usually works.
- **Large sites:** unless reports are processed in advance, Matomo builds a report over a date range when it's first asked for, and on a busy site that can pass PHP's time limit. The report then says "Matomo took too long to build this report", and a shorter period usually works. Matomo's own fix is to turn off browser-triggered archiving and process reports by cron (see Matomo's guide "How to set up auto-archiving of your reports").
- **Regions** need a location database in Matomo (Administration → System → Geolocation); without one they're left out.

## AI assistants

The optional add-on [ContentIntelligence.Umbraco.AI](https://www.nuget.org/packages/ContentIntelligence.Umbraco.AI) lets Umbraco AI's agents and the Copilot answer questions such as "How is this page doing?" with these figures.

## More

Documentation, several sites, and the source code: <https://github.com/Puttrix/ContentIntelligence>

Questions and bugs: <https://github.com/Puttrix/ContentIntelligence/issues>

## License

MIT. Copyright (c) 2026 Putte Arvfors.
