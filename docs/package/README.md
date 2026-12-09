# Content Intelligence for Umbraco

Matomo analytics inside the Umbraco backoffice, so editors can see whether a page is working without leaving Umbraco.

![The Content Intelligence dashboard in Umbraco's Content section](https://raw.githubusercontent.com/Puttrix/ContentIntelligence/HEAD/docs/package/screenshots/dashboard.png)

## What you see

**A dashboard in the Content section**, for the whole site:
- Visits, page views, unique visitors, bounce rate, time on site and goal conversions, each compared with the previous period.
- Visitors right now, and visits over time.
- The pages that need attention, with the reasons in plain language, such as "Visits down 42% vs the previous 30 days."
- Top pages, traffic sources (search engines, direct, websites, social networks, campaigns, and AI assistants such as ChatGPT), goals, events, site search (including searches that found nothing), devices and locations.

**An Insights tab on every document**, for that page:
- Its figures and trend, and a status (Healthy, Watch, Needs attention) with the reasons.
- Where its visitors came from, its goals and events, and its devices and locations.
- Its page flow: the pages visitors came from and went to next, shown when the editor asks for it.

Periods: today, yesterday, the last 7 or 30 days, this month, or a custom range. Several sites can each have their own Matomo site or Matomo instance.

## Requirements

- Umbraco 17 (17.8 or later) or Umbraco 18 (18.3 or later recommended: 18.0–18.2 pull in packages with known security advisories)
- A Matomo instance, self-hosted or Matomo Cloud (AI assistants need Matomo 5.5 or later)
- A Matomo API token with view access to the site

## Install

```bash
dotnet add package ContentIntelligence.Umbraco
```

No code is needed: the package registers the dashboard, the Insights tab, its API and the Matomo connection itself.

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

- **BaseUrl:** the address of your Matomo, for example `https://example.matomo.cloud`.
- **SiteId:** the site's ID in Matomo (Administration → Websites → Manage).
- **ApiToken:** a Matomo API token; see below.

Keep the token out of `appsettings.json`: use an environment variable (`ContentIntelligence__Matomo__ApiToken`) or a secret store.

Until the settings are complete, the dashboard says "Matomo is not configured" and names the missing settings. Umbraco itself starts as usual.

### The Matomo token

Use a token that can only read:
1. In Matomo, create a user for Umbraco and give it **view** access to the site (Administration → System → Users).
2. Log in to Matomo as that user and create a token (Administration → Personal → Security → Auth tokens). Matomo can restrict a token to secure requests only; the package works with that, because it always sends the token in the request body.

A token from a user with more access also works, but gives the site more rights in Matomo than it needs.

## Privacy

- Only aggregated figures are shown; no visitor-level data is read or stored.
- Umbraco talks only to your own Matomo. No other service is called.
- The Matomo token stays on the server and never reaches the browser. The package's API requires a logged-in backoffice user.

## Known Matomo limits

- **Unique visitors** show "n/a" for date ranges (the last 7 or 30 days, custom ranges), because Matomo doesn't compute them for ranges by default. Matomo can turn them on (`enable_processing_unique_visitors_range = 1` in its `config.ini.php`), at the cost of slower processing.
- **Low-traffic pages:** in reports over several days, Matomo folds its least visited pages into "Others", so such a page can show "No analytics" in its Insights tab.
- **A page's first load can be slow:** the figures for one page use Matomo segments, which Matomo processes the first time they're asked for, sometimes for up to a minute. After that they're cached.
- **Page flow** is built from raw visit data on every request, so it can take around 20 seconds for 30 days on a busy site. If Matomo gives up, a shorter period usually works.
- **Regions** need a location database in Matomo (Administration → System → Geolocation); without one they're left out.

## More

Documentation, several sites, and the source code: <https://github.com/Puttrix/ContentIntelligence>

Questions and bugs: <https://github.com/Puttrix/ContentIntelligence/issues>

## License

MIT. Copyright (c) 2026 Putte Arvfors.
