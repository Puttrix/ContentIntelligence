# Content Intelligence

**Is this page working? Your editors can see the answer without leaving the CMS.**

Content Intelligence brings your Matomo analytics into the CMS editors already work in, **Umbraco** and **Optimizely CMS**. Editors see how the site and each page are doing, and which pages need attention and why, right next to the content they edit.

![The Content Intelligence dashboard in Umbraco](docs/package/screenshots/dashboard.png)

## Why Content Intelligence

- **Built for editors, not analysts.** One dashboard for the site and an Insights view on every page. No reports to build, no second login, no switching to Matomo.
- **Answers in plain language.** Each page gets a status (Healthy, Watch or Needs attention) with the reason spelled out, such as "Visits down 42% vs the previous 30 days".
- **Your data stays yours.** It reads from your own Matomo, self-hosted or Matomo Cloud. Only totals reach the browser, never individual visitors, and the Matomo token stays on the server.
- **Installs in minutes.** One NuGet package and three settings. No code changes.
- **Free and open source,** under the MIT license.

## What editors see

**A site dashboard with a tab for each Matomo section:** Overview, Visitors, Behaviour, Acquisition, Goals, and Ecommerce, Funnels, Forms, Media and AI Assistants when your Matomo has them. Overview shows visits, page views, unique visitors, bounce rate, time on site and goal conversions, each compared with the previous period, plus visitors right now and the pages that need attention. Every tab opens with a one-line summary of what changed, and Matomo's reports get plain names and a line on what each tells you.

**Insights on every page:** the page's figures and trend, its status with the reasons, where its visitors came from, its goals and events, and the pages visitors came from and went to next.

![The Insights tab on a page in Umbraco: the page needs attention, with the reasons](docs/package/screenshots/insights.png)

*The Insights tab on a product page: visits are down 42% and the bounce rate is above the site's, so it needs attention.*

| Where visitors come from | Ecommerce |
|---|---|
| ![The Acquisition tab: a summary, traffic sources including AI assistants, and referrer reports](docs/package/screenshots/traffic-sources.png) | ![The Ecommerce tab: orders, conversion rate and revenue with trends](docs/package/screenshots/ecommerce.png) |
| Search engines, direct, websites, social networks, campaigns, and AI assistants such as ChatGPT. | Orders, revenue and abandoned carts against the previous period, and the products sold. |

| AI assistants | Settings |
|---|---|
| ![The AI Assistants tab: requests from AI chatbots and the visits they sent](docs/package/screenshots/ai-assistants.png) | ![The Settings tab: which tabs and reports editors see](docs/package/screenshots/settings.png) |
| How often AI chatbots such as ChatGPT read the site, which pages, and the visits they sent. | Administrators choose which tabs and reports editors see on each site. |

| Page flow | In Optimizely CMS |
|---|---|
| ![The pages visitors came from and went to next](docs/package/screenshots/insights-page-flow.png) | ![The Insights gadget in Optimizely's edit view](docs/package/optimizely/screenshots/insights-gadget.png) |
| Where a page's visitors came from and went next, including site searches and downloads. | The same insights as a gadget beside the page being edited. |

Also: site search (including searches that found nothing), devices and locations, and periods from today to a custom range. Several sites can each use their own Matomo site or Matomo instance.

*The screenshots use a sample site with made-up figures.*

## Ask the AI assistant

With the optional add-on [`ContentIntelligence.Umbraco.AI`](docs/package/umbraco-ai/README.md), Umbraco AI's agents and the Copilot can read the same figures. An editor can ask "How is this page doing?" about the page they have open, or which pages need attention, and get an answer built on Matomo's numbers. The add-on has five read-only tools: page figures, site overview, pages needing attention, top pages and traffic sources. Its readme also sets up a ready-made Content Intelligence assistant with two starter prompts. Only totals and rates are sent to your AI provider, never data about individual visitors.

![The Content Intelligence assistant in the Umbraco Copilot, with its starter prompts](docs/package/umbraco-ai/screenshots/copilot-starter-prompts.png)

On Optimizely, the add-on [`ContentIntelligence.Optimizely.Mark`](docs/package/optimizely-mark/README.md) gives Optimizely's AI assistant, Mark, the same five tools. They run inside the CMS site, next to Optimizely's own CMS tools for Mark, and Mark calls them with the editor's Opti ID. Its readme also sets up a Content Intelligence agent in Mark.

![Mark answering "How did the site do last month?" with Content Intelligence's figures](docs/package/optimizely-mark/screenshots/mark-answer-with-figures.png)

## Get started

| CMS | Package | Supported versions |
|---|---|---|
| Umbraco | [`ContentIntelligence.Umbraco`](https://www.nuget.org/packages/ContentIntelligence.Umbraco) | Umbraco 17.8+, 18 and 19 |
| Optimizely CMS | [`ContentIntelligence.Optimizely`](https://www.nuget.org/packages/ContentIntelligence.Optimizely) | CMS 13.5+ |
| Umbraco AI (add-on) | [`ContentIntelligence.Umbraco.AI`](https://www.nuget.org/packages/ContentIntelligence.Umbraco.AI) | Umbraco AI 17.11+, 18 and 19 |
| Optimizely Mark (add-on) | [`ContentIntelligence.Optimizely.Mark`](https://www.nuget.org/packages/ContentIntelligence.Optimizely.Mark) | CMS 13.5+ with Opti ID |

```bash
dotnet add package ContentIntelligence.Umbraco      # or ContentIntelligence.Optimizely
```

Then add your Matomo address, site ID and a view-only API token to `appsettings.json` (or environment variables), and restart the site:

```json
{
  "ContentIntelligence": {
    "Matomo": {
      "BaseUrl": "https://your-matomo-instance",
      "SiteId": 1,
      "ApiToken": "a-view-only-api-token"
    }
  }
}
```

The full guides cover requirements, settings and troubleshooting: [Umbraco](docs/package/README.md) · [Optimizely CMS](docs/package/optimizely/README.md). The package is also listed on the [Umbraco Marketplace](https://marketplace.umbraco.com/package/contentintelligence.umbraco).

Questions and bugs: [GitHub issues](https://github.com/Puttrix/ContentIntelligence/issues).

---

# For developers

The rest of this page is about the code: how it's built, tested, packaged and released.

This repo is the **Core platform + provider implementations + CMS adapters**. It is CMS-agnostic by design: see [Architecture](#architecture) below. The project is in early release (0.x).

## Architecture

```
ContentIntelligence.Domain          – shared domain primitives
ContentIntelligence.Core            – provider contracts + models. MUST NOT reference any CMS.
ContentIntelligence.Application     – application services, wiring Core to Providers
ContentIntelligence.Infrastructure  – cross-cutting infrastructure (caching, etc.)

ContentIntelligence.AspNetCore      – the HTTP API both CMS adapters serve (controllers, setup check)
ContentIntelligence.Client          – the CMS-neutral dashboard and Insights UI (Lit/TypeScript), built into each adapter

ContentIntelligence.Providers.Matomo       – IAnalyticsProvider and IAnalyticsReports via the Matomo Reporting API
ContentIntelligence.Providers.Matomo.Node  – Node/TypeScript counterpart for an Optimizely SaaS app (ADR-011); experimental, not published

ContentIntelligence.Cms.Umbraco     – Umbraco backoffice adapter: dashboard and Insights tab; NuGet package ContentIntelligence.Umbraco
ContentIntelligence.Cms.Optimizely  – Optimizely CMS 13 adapter: dashboard and Insights gadget; NuGet package ContentIntelligence.Optimizely
```

Each NuGet package is self-contained: it includes Core, Application, AspNetCore, Infrastructure, Providers.Matomo and the built Client.

**Hard rule (ADR-001):** `Core`/`Domain`/`Application`/`Infrastructure`/`AspNetCore` never reference a CMS package (Umbraco, Optimizely, ...). CMS integrations are adapters that depend on Core, never the reverse; external systems (Matomo, OpenAI, axe-core, Lighthouse, ...) are accessed only through provider interfaces defined in Core:

- `IAnalyticsProvider` — implemented today by `Providers.Matomo`
- `IAnalyticsReports` — the dashboard's report sections (one tab per Matomo section), read from the analytics tool's own report list (ADR-017); implemented by `Providers.Matomo`. Which sections and reports are shown is decided per site in `Application/Reports` (configuration defaults, then administrators' settings, stored through `IReportSettingsStore` in each CMS)
- `ISeoProvider`, `IAccessibilityProvider`, `IAiProvider` — contracts defined, implementations planned (Phase 2)

This is enforced by an automated test (`tests/ContentIntelligence.ArchitectureTests`), not just code review.

References such as ADR-001 or US-1222 point to the project's architecture decision records and work items, kept in its private planning workspace.

## Requirements

- .NET 10 SDK
- Node.js + npm (for the dashboard's Lit/TypeScript frontend)
- Or neither: every command below also runs in Docker (see "Building in Docker")

## Building and testing

```bash
dotnet build
dotnet test
```

The dashboard frontend is one CMS-neutral Lit web component in `src/ContentIntelligence.Client`, built into each adapter's `wwwroot` (the built files are committed):

```bash
cd src/ContentIntelligence.Client
npm install
npm run build     # both bundles:
                  #   umbraco    -> Cms.Umbraco/wwwroot/App_Plugins/ContentIntelligence/dashboard.js (Lit from Umbraco's import map)
                  #   standalone -> Cms.Optimizely/wwwroot/content-intelligence/dashboard.js   (Lit bundled)
npm run typecheck
npm run test:ui   # Playwright: renders both bundles against a mocked API (needs Chromium - use the Docker command below)
```

### Building in Docker

No local .NET or Node needed:

```bash
docker run --rm -v "$PWD":/src -w /src mcr.microsoft.com/dotnet/sdk:10.0 dotnet test ContentIntelligence.slnx
docker run --rm -v "$PWD":/repo -w /repo/src/ContentIntelligence.Client node:22 sh -c "npm ci && npm run typecheck && npm run build"
docker run --rm -v "$PWD":/repo -w /repo/src/ContentIntelligence.Client mcr.microsoft.com/playwright:v1.64.1-noble npm run test:ui
```

## Configuration

`ContentIntelligence.Providers.Matomo` reads a `ContentIntelligence:Matomo` config section (`MatomoOptions`, ADR-012):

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

The old top-level `Matomo` section still works, but logs a warning at the first request. As environment variables: `ContentIntelligence__Matomo__BaseUrl`, `…__SiteId`, `…__ApiToken`.

**Several sites** (US-1212, ADR-012): list them under `Sites`. Each site has a `SiteId` (its Matomo idSite), and optionally:
- `Key`: used in the API as `site=`; defaults to the SiteId.
- `Name`: shown in the site selector. Without it, the site's name in Matomo is used (US-1232; asked once per app start), or the key if Matomo can't be asked.
- `SiteUrl`
- `RootContentKey`: the CMS content root of the site. In Umbraco, a document belongs to the site with the closest root above it, otherwise the default site.

The default site is the one whose `SiteId` equals the top-level `SiteId`, otherwise the first. A site can use its own Matomo instance, for example another Matomo Cloud account, by setting its own `BaseUrl` and `ApiToken`; otherwise it uses the top-level ones. Keep the tokens out of `appsettings.json`: use environment variables or a secret store, for example `ContentIntelligence__Matomo__Sites__1__ApiToken`.

```json
"ContentIntelligence": {
  "Matomo": {
    "BaseUrl": "https://matomo.example.org", "ApiToken": "…", "SiteId": 1,
    "Sites": [
      { "Key": "corporate", "Name": "Corporate", "SiteId": 1, "RootContentKey": "<document key>" },
      { "Key": "shop", "Name": "Shop", "SiteId": 3, "RootContentKey": "<document key>",
        "BaseUrl": "https://shop-brand.matomo.cloud" }
    ]
  }
}
```

Every API endpoint takes an optional `site` (the key): without it the default site answers, and an unknown key gets 400. `GET {api}/sites` lists the sites, and in Umbraco `GET {api}/document-site?key=<document key>` gives a document's site. Each site's responses are cached separately.

Responses are cached in memory (US-672, ADR-004): 10 minutes for Today/This month, 60 minutes for Yesterday/Last 7/Last 30 days/Last week/Last month (all end yesterday or earlier), with stale-while-revalidate; the live visitor count is never cached. Override per period in an optional `ContentIntelligence:Cache` section, e.g. `"Ttl": { "Today": "00:05:00" }`, `"StaleFor": "01:00:00"`. A custom range that ends today or yesterday gets Today's TTL; an older one is complete and gets 60 minutes. A page's responses are kept per path, so query strings and hosts don't add entries, and the cache keeps its own memory, at most 20,000 responses for all sites together (`"MaxEntries": 20000`); past that the least used are dropped and fetched again when needed.

**Custom date range** (US-1211, ADR-012): besides the presets, the period picker on the dashboard and in the Insights panel has "Custom range", with a start and an end date. The days are in the Matomo site's time zone. Trends compare the range with the same number of days directly before it. A range can be at most 366 days long and must not end in the future. The API takes `from` and `to` (yyyy-MM-dd) instead of `period` on every period-aware endpoint, e.g. `GET {api}/analytics?from=2026-11-01&to=2026-11-14`, and answers 400 for a range that is incomplete, reversed, in the future or too long. Like Matomo's other date ranges, a custom range of more than one day has no unique visitors (shown as n/a).

**Unique visitors** are left out where Matomo has no figure, as in Matomo's own reports (US-1380; until 0.4.5 they showed "n/a", US-1154). The API still answers `uniqueVisitors: null`; the dashboard then shows no Unique visitors card and Top pages no Unique visitors column, and report tabs follow Matomo's report metadata for the period, which leaves the metric out:
- **Site-wide.** Self-hosted Matomo calculates unique visitors for days, weeks and months by default, not for date ranges (Last 7/30 days, custom ranges) or years. To turn them on for ranges, set `enable_processing_unique_visitors_range = 1` under `[General]` in Matomo's `config/config.ini.php`; expect slower range archiving. Matomo Cloud calculates them for days and weeks only, months on request.
- **Top pages, anything longer than a day.** Matomo only reports per-page unique visitors for single days. For longer periods it gives a sum of daily figures, which is a different metric, so we don't show it.

**URL forms of a page** (US-1233): Matomo counts `/x`, `/x/` and `/x/index` as separate pages. By default (`ContentIntelligence:Matomo:MergeUrlForms`, default `true`, applies to all sites) they are merged: Top pages groups the rows by host, path without trailing slash or `/index`, and query string, and sums them (more rows are fetched so the top list stays full); the Insights tab looks up every form in parallel and sums them (bounce and exit rate weighted by visits, time on page by views), and its segment-based sections (traffic sources, goals, events, audience) OR the forms' segments together. Page flow uses the most viewed form. Rows can differ from Matomo's Pages report; totals match. `false` restores Matomo's rows and the single lookup.

**Traffic sources** (US-1151) come from Matomo's Referrers reports. For one page, they count the visits that started on it (an `entryPageUrl` segment). Matomo processes a segment the first time it's asked for, so a page's first load can take several seconds; after that it's cached.

**AI assistants** (US-1216) are a channel of their own, with a top list (ChatGPT, Perplexity, …), from Matomo's `Referrers.getAIAssistants` report. It needs Matomo 5.5 or later, and only covers data collected after the upgrade. An older Matomo shows "not reported by this Matomo" instead of a zero. Channels are matched by the segment Matomo gives each row (`referrerType==ai` and so on), so new Matomo channel types appear as "Other" instead of breaking the list.

**Goals** (US-1217) come from Matomo's goal reports: the totals and each goal's conversions, conversion rate and revenue, with the change against the previous period. A shop's orders count as one "goal" (Ecommerce orders). A site without goals set up in Matomo shows where to set them up, never zeros. In the Insights panel, the goals are those of the visits that viewed the page: a conversion counts for every page its visit viewed. The page figures use a Matomo segment, so the first request for a page can take up to a minute.

**Events** (US-1218) come from Matomo's event reports: the total and the top categories and actions, each with its change against the previous period, and the top event names. No events recorded shows a hint, never zeros. In the Insights panel, the events are those sent from the page (Matomo's `eventUrl`), not those of the visits that viewed it. To count some categories as conversion-like, list them in an optional `ContentIntelligence:Events` section; their events are totalled with a trend and their rows marked, even when they are below the top ten:

```json
"ContentIntelligence": {
  "Events": {
    "HighlightCategories": [ "Form" ]
  }
}
```

Umbraco Forms sends no Matomo events by itself. A common pattern is to send category `Form`, action `Submit` and the page path as the name when a form is submitted, from the site's layout after the Matomo tracking code. It counts submit attempts, including ones that then fail validation:

```html
<script>
  document.addEventListener("submit", (e) => {
    if (e.target.closest(".umbraco-forms-form"))
      (window._paq = window._paq || []).push(["trackEvent", "Form", "Submit", location.pathname]);
  });
</script>
```

**Site search** (US-1219) comes from Matomo's site search reports: the number of searches, the top keywords, the keywords that found nothing (shown as possible content gaps), and the pages opened after a search, each keyword with the share of searches after which the visitor left. The pages are listed by title: Matomo's report by URL is too slow for a busy site's month (it exceeded Matomo's 30-second limit on a busy test site), while titles take under a second. If Matomo can't build that report, the rest still shows. When site search tracking is off for the site in Matomo, the dashboard says where to turn it on (Administration → Websites → Manage, Site search).

**Page flow** (US-1220) shows, in the Insights panel, where a page's visitors came from (other pages, outside the site by channel, site searches) and where they went next (other pages, searches, links, downloads, or away), with the page's views, entries and exits. Only aggregated counts are shown, the five most used of each kind plus "Others". It comes from Matomo's Transitions plugin, which is part of Matomo and on by default; the API token needs view access to the site. Known limits:

- Transitions reads Matomo's raw visit data on every call, which takes about 20 seconds for 30 days on a busy test site, so the panel loads it only when the editor clicks "Show page flow", and caches it. Matomo stops a request after 30 seconds by default; when that happens the panel says so and suggests a shorter period.
- If Matomo deletes old raw visit data (Privacy → Anonymize data → delete old raw data), periods before that point have no page flow.
- A page with no views in the period has no flow, which the panel says rather than showing zeros.

**Devices and locations** (US-1221) show the share of visits by device type, browser, operating system, country and region, the top five of each, on the dashboard and, for the visits that viewed the page, in the Insights panel. They come from Matomo's DevicesDetection and UserCountry reports; the page figures use a Matomo segment, so the first request for a page takes a little longer. Regions need a location database in Matomo (Administration → System → Geolocation); without one Matomo places every visit in "Unknown", and the region list is left out.

**Page status** (US-1214, ADR-013) judges each page in the Insights panel: Healthy, Watch, Needs attention, or Not enough data, each with plain-language reasons ("Visits down 38% vs the previous 30 days"). The rules compare the page's visits with the previous period, and its bounce and exit rates with the site's. Matomo has no site-wide exit rate, so the site average is approximated as visits per page view. The thresholds are a starting point; tune them in an optional `ContentIntelligence:PageStatus` section:

```json
"ContentIntelligence": {
  "PageStatus": {
    "MinVisits": 20,
    "VisitsDropWatchPercent": 15, "VisitsDropAttentionPercent": 30,
    "BounceAboveSiteWatchPoints": 10, "BounceAboveSiteAttentionPoints": 20,
    "ExitAboveSiteWatchPoints": 15, "ExitAboveSiteAttentionPoints": 30
  }
}
```

Fewer visits than `MinVisits` means "Not enough data", never "Healthy". The exception is a page that had at least `MinVisits` visits before and has lost most of them: that page needs attention.

A period that isn't over yet is compared fairly. Today gets no visits comparison until the day is over (a morning can't be measured against a whole day last week); its rates are still judged. Last week (Monday to Sunday) and Last month are finished periods, compared with the whole week or month before. A longer period that includes today, such as This month, is compared with the matching part of the earlier window: on the 10th at 09:36, with 9.4 of 10 days of last month's visits. Days are the Matomo site's own (its time zone).

**Needs attention** (US-1215): the dashboard lists the pages whose status is Watch or Needs attention, worst first. It judges this period's and the previous period's most visited pages (`AttentionPages`, default 50, at most 200), and says how many pages it covered. In Umbraco, each row links to the page's document.

Matomo folds low-traffic pages into "Others" rows in reports over several days (Last 7 and Last 30 days, Last week, This month, Last month), so such a page shows "No analytics" in the Insights panel. If it had enough visits before, its status uses its day-by-day visits instead, so a page that has merely dropped isn't reported as having lost all its traffic.

On a busy Matomo these day-by-day lookups take seconds each, so the list gives them a time budget (US-1484): `ContentIntelligence:PageStatus:AttentionDailyLookupSeconds`, default 20 (`0` skips them). Pages with the most visits before are looked up first, three at a time. Pages not looked up within the budget aren't judged, and the list says how many were left out. Lookups still running finish in the background and are cached, so a reload includes more pages. On a large test site (Last month, about 57,000 visits) the list went from 209 s and 102 Matomo requests to 22 s and 24 requests.

The API token must be a **read-only** Matomo token, and is always POSTed in the request body — never sent as a query-string parameter — so it never ends up in web server access logs. `.matomo-local.env` (gitignored) holds a local dev token for manual/live testing; never commit real tokens.

## Optimizely

`src/ContentIntelligence.Cms.Optimizely` is the Optimizely CMS 13 adapter, published as **`ContentIntelligence.Optimizely`** (ADR-010, ADR-016, US-1237); its nuget.org readme is [docs/package/optimizely/README.md](docs/package/optimizely/README.md).

- **Optimizely CMS `[13.5.0, 14.0.0)`** (`EPiServer.CMS.UI.Core`): 13.0-13.4 pull in packages with high-severity advisories, and EPiServer packages pin each other exactly, so a site on 13.0-13.4 upgrades first. Its EPiServer dependencies come from nuget.optimizely.com, which Optimizely sites already use; the package itself is on nuget.org.
- **Self-contained, no code:** Core, Application, AspNetCore, Infrastructure, Providers.Matomo and the built client are inside it. `ContentIntelligenceInitialization` (an `IConfigurableModule`, found by Optimizely's assembly scan) runs during `AddCms()` and calls `AddContentIntelligenceOptimizely()` and `AddMatomoAnalyticsProvider()`, the variant that reads `ContentIntelligence:Matomo` from the host's `IConfiguration` in DI, since a module has no configuration of its own. `Microsoft.Extensions.Http.Resilience` comes with EPiServer (>= 10.5.0), so the package doesn't declare it.
- **Routes without `MapControllers()`:** Optimizely's `MapContent()` doesn't map attribute-routed controllers, and the Alloy template doesn't call `MapControllers()`. The package adds an `IStartupFilter` (`ContentIntelligenceEndpoints`) that, after the site's pipeline, calls `UseEndpoints(e => e.MapControllers())` on the route builder the site's `UseRouting()` created. `MapControllers()` reuses the existing controller route source, so a site that calls it too gets no duplicate routes; a site without endpoint routing is left alone.
- **Old setup lines are harmless:** `AddContentIntelligenceOptimizely()` and `AddMatomoAnalyticsProvider(configuration)` register once, whoever calls them first.
- **Install test:** `./scripts/install-test-optimizely.sh path/to/.env [cms-version]` (US-1238) packs the package, builds an empty site from Optimizely's `epi-cms-empty` template (default CMS 13.5.0, the lowest supported) with only the package added and no `MapControllers()`, and runs it in Docker with SQL Server: without settings the dashboard must say "Matomo is not configured" and name the three settings; with them the dashboard's visits and the page API must match Matomo, the site must be named after its Matomo site, and the Insights gadget page must load. Test scaffolding (`scripts/install-test-optimizely/site-extra`) only creates the schema and seeds an editor. Same env file as the Umbraco install test; it deletes its containers and image afterwards.
- Editors with the `CmsEdit` policy get a "Content Intelligence" item in the CMS section of the global menu, and an **Insights** gadget in the edit view's assets pane showing the edited page's analytics (matched by URL path, ADR-009). Editors with a saved personal layout add it via "Add Gadgets". The dashboard script is served from `/_content/ContentIntelligence.Optimizely/`.

**Optimizely Mark add-on** (ADR-018, ADR-019, US-1371): `ContentIntelligence.Optimizely.Mark`, packed from `src/ContentIntelligence.Cms.Optimizely.Mark` with the CMS-neutral tool layer `src/ContentIntelligence.Assistant` inside it. It depends on `ContentIntelligence.Optimizely` at exactly the same version and on `Optimizely.Cms.Opal.Tools [13.4.1, 14.0.0)` and `Optimizely.Opal.Tools [0.7.13, 1.0.0)` from Optimizely's feed. `AddContentIntelligenceMarkTools()` registers the five tools with the Opal tools SDK, and they share `/opal/discovery` with Optimizely's own CMS tools. Every call checks the editor's Opti ID with Optimizely's `IOptiIdTokenHelper`, requires CMS edit access, runs as the editor (page read access) and counts against a per-editor limit (`ContentIntelligence:Mark:CallsPerMinute`, default 60). The Optimizely install test also installs it and checks discovery, the refusal of calls without a valid token, and the tools' figures. A valid token comes only from Mark, so a manual check list covers the rest. Its nuget.org readme is [docs/package/optimizely-mark/README.md](docs/package/optimizely-mark/README.md).

## Packaging

The Umbraco package is `ContentIntelligence.Umbraco` (ADR-010, ADR-015), packed from `src/ContentIntelligence.Cms.Umbraco`. It supports Umbraco `[17.8.0, 20.0.0)`, Umbraco 17, 18 and 19 (US-1223, US-1228; 18.3+ is the tested 18, as 18.0–18.2 pull in dependencies with security advisories): every earlier 17.x pulls in dependencies with known high-severity advisories, and a new major is added only once it has been tested. It carries the `umbraco-marketplace` tag, so it is listed on the Umbraco Marketplace once published to nuget.org. Shared package metadata (authors, copyright, license, URLs) is in `Directory.Build.props`; the readme and icon shown on nuget.org are in `docs/package/`. It is self-contained (ADR-010, US-1222): Core, Application, AspNetCore, Infrastructure, Providers.Matomo and the built client are inside it, and its composer registers everything, so a site needs only the package and three settings, no code. A host that still calls `AddMatomoAnalyticsProvider` is fine; the second call does nothing.

**Umbraco AI add-on** (ADR-018, US-1365): `ContentIntelligence.Umbraco.AI`, packed from `src/ContentIntelligence.Cms.Umbraco.AI` with the CMS-neutral tool layer `src/ContentIntelligence.Assistant` inside it. It depends on `ContentIntelligence.Umbraco` at exactly the same version and on `Umbraco.AI.Core [17.11.0, 20.0.0)`. Its Marketplace listing is [`umbraco-marketplace-contentintelligence.umbraco.ai.json`](umbraco-marketplace-contentintelligence.umbraco.ai.json); `scripts/validate-marketplace-json.sh` checks both listing files.

**Versions and releases** (ADR-016, US-1236): all packages share one version, `<Version>` in `Directory.Build.props`; bump it in the release PR and add a `## <version>` section to [CHANGELOG.md](CHANGELOG.md). `scripts/release-check.sh [tag] [notes-file]` checks both and writes the release notes. GitHub CI packs both packages on every push (artifact `packages`). Pushing the tag `v<version>` runs the release workflow: the check (the tag must equal `<Version>`), the .NET tests, packing both packages, pushing them to nuget.org with trusted publishing, and a GitHub Release with the changelog section and both `.nupkg` files. Local and test packs override the version (`-p:Version=0.1.0-local` for the demos, `0.0.1-installtest.<time>` in the install test).

**Releasing** (ADR-016, US-1239): merge a release PR `develop → main` that bumps `<Version>` and adds its `CHANGELOG.md` section. The Azure Pipelines release pipeline ([azure-pipelines/release.yml](azure-pipelines/release.yml), runs on `main` only) calls `scripts/release-to-github.sh`, which checks the version and changelog, stops if `v<version>` already exists on GitHub, exports the allowlist into a fresh clone of github.com/Puttrix/ContentIntelligence (`export-public.sh`: secret scan and internal-name check), commits "Content Intelligence <version>" and an annotated tag as Putte Arvfors with the GitHub no-reply address, and pushes `main`, then the tag; GitHub's release workflow publishes both packages. The pipeline needs a secret variable `GitHubToken` (fine-grained, this repository only, Contents and Workflows read/write; it expires and must be renewed). `DRY_RUN=true scripts/release-to-github.sh` (or the pipeline's "Dry run" option) does everything but the push and needs no token. The pipeline file and script are not exported.

**Docs-only updates** (US-1287): when `v<version>` already exists on GitHub, merging to `main` updates GitHub without a release. The script commits "Update repository (no package changes since <version>)" and pushes `main` without a tag, so nothing is published; it pushes nothing when the export is unchanged. Use it for screenshots, the README, `umbraco-marketplace.json`, tests and workflows. It stops when a file that goes into a package changed (`src/`, `Directory.Build.props`, `nuget.config`, `LICENSE`, `docs/package/icon.png` or either package readme): those need a version bump. Images keep their `HEAD` addresses, so replacing a screenshot under the same name also updates the nuget.org pages of published versions; new readme text only reaches nuget.org with a new version.

**Not configured** (US-1222): with missing or invalid Matomo settings the site still starts, and the dashboard and the Insights panel show one "Matomo is not configured" message that names the settings to fix (keys only, never values). `GET {api}/setup` returns `{ configured, problems }` without calling Matomo; the data endpoints answer 503 with `notConfigured: true` and the same problems.

**Startup and health check** (US-1230): a background check at startup asks Matomo for each site (`SitesManager.getSiteFromId`, its own HTTP client without retries, 10 s timeout) and logs "Matomo OK" with the Matomo site name, or the reason (Matomo's own message, HTTP status, DNS, timeout); never the token. The health check `content-intelligence-matomo` (tag `content-intelligence`) reports Healthy / Degraded (not configured) / Unhealthy, cached for a minute.

**Install test:** `./scripts/install-test-umbraco.sh path/to/.env [umbraco-version]` packs the package, adds it to an empty Umbraco site made from Umbraco's own template (default 17.8.0, the lowest supported; also run it on 18.3.0 and 19.0.0, which builds the site with the .NET 11 SDK), and checks, in Docker, that the Content Intelligence section is in the top menu for an administrator and the dashboard in no other section (US-1308), the "not configured" message without settings and, with the three settings, live figures that match Matomo on the dashboard, in the Insights tab of a seeded sample page, and from the page API. The sample pages are test scaffolding (`scripts/listing-screenshots/site-extra`), not package setup. The env file needs `MATOMO_URL`, `MATOMO_SITE_ID` and `MATOMO_TOKEN`.

**Umbraco AI install test:** `./scripts/install-test-umbraco-ai.sh path/to/.env [umbraco-version]` builds an empty Umbraco site with Umbraco AI, the Agent Copilot and the `ContentIntelligence.Umbraco.AI` add-on, on Umbraco 17.8.0 (default), 18.3.0 or 19.0.0. A scripted chat model stands in for an LLM, so no API key is needed. The test:
- calls each tool through Umbraco AI and compares its figures with the dashboard's API;
- sets up the add-on readme's Content Intelligence assistant from the readme's own text and clicks its starter prompts in the Copilot;
- checks the open page, unpublished pages and "no access".

An optional live check runs one Copilot question on a real model through Umbraco AI's OpenAI provider and checks that a tool was called. It's skipped unless `LIVE_MODEL_ENDPOINT` and `LIVE_MODEL` are set; `LIVE_MODEL_KEY` is for endpoints that need a key. For a local Ollama: `LIVE_MODEL_ENDPOINT=http://host.docker.internal:11434/v1 LIVE_MODEL=qwen3.5:4b-mlx`.

**Marketplace listing:** the Umbraco Marketplace finds the package on nuget.org by its `umbraco-marketplace` tag and reads extra listing details from [`umbraco-marketplace.json`](umbraco-marketplace.json) in the root of the default branch at the package's Project URL (`github.com/Puttrix/ContentIntelligence`). It sets the category (Analytics & Insights, with Editor Tools as second category), the package type (Integration: it connects Umbraco to the site's own Matomo), the license type (Free, MIT), tags, author and the documentation and issue links. Check it with `./scripts/validate-marketplace-json.sh`, which validates it in Docker against the Marketplace's published schema. Only `ContentIntelligence.Umbraco` carries the tag, so the one file in the root covers the listing; if another package in this repository is ever listed, it needs its own `umbraco-marketplace-<PackageId>.json`.

**Listing screenshots:** `./scripts/listing-screenshots.sh` rebuilds the screenshots in [docs/package/screenshots/](docs/package/screenshots/), which the package readme and the Marketplace listing show. It uses the install test's clean Umbraco site with a few fictional pages, and answers the package's API in the browser with fictional sample figures ([sample-data.mjs](scripts/listing-screenshots/sample-data.mjs)), so no real site's analytics are published. Run it again when the screens change. The Umbraco Marketplace keeps its own copy of each screenshot by its address and never fetches the same address again, so `umbraco-marketplace.json` links to the release tag (`/v<version>/`), and `scripts/release-check.sh` fails if a link uses another tag or `HEAD`: new screenshots reach the listing with the next release. The report tabs use Matomo's report list recorded in [catalog.json](scripts/listing-screenshots/catalog.json) (report names and descriptions, no figures) with fictional figures per report ([report-samples.mjs](scripts/listing-screenshots/report-samples.mjs)); record the list again with `CAPTURE_ENV=path/to/.env ./scripts/listing-screenshots.sh` when Matomo's reports change. `./scripts/listing-screenshots-optimizely.sh` does the same for the Optimizely package's readme ([docs/package/optimizely/screenshots/](docs/package/optimizely/screenshots/)): it builds the Optimizely install test's empty CMS 13 site with a few fictional pages (SQL Server in Docker), and takes the dashboard, the edit view with the Insights gadget open, and a close-up of the gadget.

## License

MIT, see [`LICENSE`](LICENSE). Copyright (c) 2026 Putte Arvfors (ADR-015).

## Repository layout

```
src/            Core platform, Application/Infrastructure, providers, CMS adapters
tests/          xUnit test projects (one per src project that needs one) + architecture tests
docs/package/   Readme, icon and screenshots for the NuGet package and the Marketplace listing
scripts/        Tooling: install test, listing screenshots, Marketplace file check, local packing
.github/        CI and the release workflow (nuget.org trusted publishing)
```
