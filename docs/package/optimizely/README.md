# Content Intelligence for Optimizely CMS

Matomo analytics inside Optimizely CMS, so editors can see whether a page is working without leaving the CMS.

![The Content Intelligence dashboard in Optimizely CMS](https://raw.githubusercontent.com/Puttrix/ContentIntelligence/HEAD/docs/package/optimizely/screenshots/dashboard.png)

## What you see

**A dashboard**, under "Content Intelligence" in the CMS section of the global menu, for the whole site:
- Visits, page views, unique visitors, bounce rate, time on site and goal conversions, each compared with the previous period.
- The pages that need attention, with the reasons in plain language, such as "Visits down 42% vs the previous 30 days."
- Tabs that follow Matomo's own menu: an Overview (key figures, visitors right now, visits over time and the pages that need attention), then Visitors, Behaviour, Acquisition and Goals, and Ecommerce, Funnels, Forms, Media and AI Assistants when the site's Matomo has them. Each tab opens with a one-line summary, such as "Visits fell 5% to 2,190 compared with the previous period."
- Plain-language report names with a line on what each one tells you, short tables with "Show more", and links from page rows to the page in the CMS. Matomo's own name is shown in small print.
- Top pages, traffic sources (search engines, direct, websites, social networks, campaigns, and AI assistants such as ChatGPT), goals, events, site search (including searches that found nothing), devices and locations.
- A Settings tab for administrators, to hide or show sections and reports per site.

**An Insights gadget** in the edit view's assets pane, for the page being edited:
- Its figures and trend, and a status (Healthy, Watch, Needs attention) with the reasons.
- Where its visitors came from, its goals and events, and its devices and locations.
- Its page flow: the pages visitors came from and went to next, shown when the editor asks for it.

![The Insights gadget in the edit view](https://raw.githubusercontent.com/Puttrix/ContentIntelligence/HEAD/docs/package/optimizely/screenshots/insights-gadget.png)

![The gadget's status, figures, visits per day and traffic sources for one page](https://raw.githubusercontent.com/Puttrix/ContentIntelligence/HEAD/docs/package/optimizely/screenshots/insights-panel.png)

*The screenshots use a sample site with made-up figures.*

Periods: last month (the default), last week, this month, the last 7 or 30 days, today, yesterday, or a custom range. Last week runs Monday to Sunday, and last week and last month are compared with the whole week or month before. Several sites can each have their own Matomo site or Matomo instance.

## Requirements

- Optimizely CMS 13.5 or later (CMS 13). Earlier 13.x versions pull in packages with known security advisories, and EPiServer packages pin each other exactly, so a site on 13.0–13.4 upgrades first.
- A Matomo instance, self-hosted or Matomo Cloud (AI assistants need Matomo 5.5 or later)
- A Matomo API token with view access to the site
- Editors need the `CmsEdit` policy to see the dashboard and the gadget.

**Optimizely versions:** each release supports the CMS versions listed above, which it has been tested on. Newer CMS majors are added once tested; until then the package's version range excludes them, so a site can't install an untested combination.

## Install

```bash
dotnet add package ContentIntelligence.Optimizely
```

The package's EPiServer dependencies come from Optimizely's NuGet feed (`https://nuget.optimizely.com/v3/index.json`), which an Optimizely site already uses.

No code is needed: the package registers the dashboard, the gadget, its API and the Matomo connection itself, during `AddCms()`.

**Editors with a saved personal layout** add the gadget once via "Add Gadgets" in the edit view's assets pane.

**Upgrades:** while the package is at 0.x, a minor version can change settings or behaviour. A plain version stays on that version until you change it, so upgrade on purpose and read the release notes on GitHub first.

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

Keep the token out of `appsettings.json`: use an environment variable (`ContentIntelligence__Matomo__ApiToken`) or a secret store. The other two are `ContentIntelligence__Matomo__BaseUrl` and `ContentIntelligence__Matomo__SiteId`.

**One row per page:** Matomo counts `/about`, `/about/` and `/about/index` as separate pages. The package adds them together; rows can therefore differ from Matomo's own Pages report, while the totals stay the same. Set `ContentIntelligence:Matomo:MergeUrlForms` to `false` to see Matomo's rows unchanged.

Until the settings are complete, the dashboard says "Matomo is not configured" and names the missing settings. The site itself starts as usual.

### Report sections and settings

The dashboard shows the reports the site's Matomo lists for it, so a section appears only when Matomo has it (Funnels, Forms and Media are Matomo plugins). Reports on individual visitors (heatmaps, session recordings, user IDs, the visits log) are never shown.

Some reports start hidden: technical ones (browser versions, screen sizes, device models) and ones a tab already summarises. Administrators (users in the CmsAdmins role, which Optimizely maps from WebAdmins and Administrators by default) change what is shown per site on the dashboard's **Settings** tab; the change applies to everyone who uses the dashboard. Defaults for every site, or for one site, can be set in configuration; the Settings tab overrides them:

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

At startup the package asks Matomo for each configured site, in the background, and logs the result ("Content Intelligence: Matomo OK, site 5 …" or the reason it can't be read). It also registers an ASP.NET Core health check named `content-intelligence-matomo`; map a health endpoint to expose it, for example `app.MapHealthChecks("/health");`.

### The Matomo token

Use a token that can only read: create a Matomo user with **view** access to the site, log in as that user and create a token (Administration → Personal → Security → Auth tokens). If the token can change Matomo (admin or write access, or a super user), the dashboard shows a notice and the log has a warning.

## Privacy

- Only aggregated figures are shown; no visitor-level data is read or stored.
- The only thing the package stores is which reports are shown on each site, in Optimizely's Dynamic Data Store.
- The CMS talks only to your own Matomo. No other service is called.
- The Matomo token stays on the server and never reaches the browser. The package's API requires a CMS editor.
- The Insights gadget shows a page's analytics only to users who may read that page.
- Every CMS editor who can open the dashboard sees every configured site's figures. To keep a site's analytics apart, give it its own Matomo site and token in a separate install.

## Known Matomo limits

- **Unique visitors** are left out, as in Matomo's own reports, for periods Matomo doesn't calculate them for. Self-hosted Matomo calculates them for days, weeks and months by default; for date ranges (the last 7 or 30 days, custom ranges) an administrator can turn them on (`enable_processing_unique_visitors_range = 1` in its `config.ini.php`), at the cost of slower processing. Matomo Cloud calculates them for days and weeks; monthly figures are available from Matomo on request.
- **Low-traffic pages:** in reports over several days, Matomo folds its least visited pages into "Others", so such a page can show "No analytics".
- **A page's first load can be slow:** page figures use Matomo segments, which Matomo processes the first time they're asked for.
- **Page flow** is built from raw visit data on every request and can take around 20 seconds for 30 days on a busy site.
- **Large sites:** unless reports are processed in advance, Matomo builds a report over a date range when it's first asked for, and on a busy site that can pass PHP's time limit. The report then says "Matomo took too long to build this report", and a shorter period usually works. Matomo's own fix is to turn off browser-triggered archiving and process reports by cron (see Matomo's guide "How to set up auto-archiving of your reports").

## AI assistant

The optional add-on [ContentIntelligence.Optimizely.Mark](https://www.nuget.org/packages/ContentIntelligence.Optimizely.Mark) lets Optimizely's AI assistant, Mark, answer questions such as "How is this page doing?" with these figures, called with the editor's Opti ID.

## More

Documentation, several sites, and the source code: <https://github.com/Puttrix/ContentIntelligence>

Questions and bugs: <https://github.com/Puttrix/ContentIntelligence/issues>

## License

MIT. Copyright (c) 2026 Putte Arvfors.
