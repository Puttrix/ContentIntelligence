# Content Intelligence

A CMS-native editorial intelligence platform: embeds analytics, SEO, accessibility, performance, and AI-generated recommendations directly into a CMS's editing experience, so editors can judge whether a page is actually working without leaving the CMS.

This repo is the **Core platform + provider implementations + CMS adapters**. It is CMS-agnostic by design — see [Architecture](#architecture) below.

## Status

Early release. The Umbraco package, [`ContentIntelligence.Umbraco`](https://www.nuget.org/packages/ContentIntelligence.Umbraco), brings Matomo analytics into the Umbraco 17 and 18 backoffice: install, add three settings, done. See [its readme](docs/package/README.md). The Optimizely adapter is experimental and not published.

Questions and bugs: [GitHub issues](https://github.com/Puttrix/ContentIntelligence/issues).

## Architecture

```
ContentIntelligence.Domain          – shared domain primitives
ContentIntelligence.Core            – provider contracts + models. MUST NOT reference any CMS.
ContentIntelligence.Application     – application services, wiring Core to Providers
ContentIntelligence.Infrastructure  – cross-cutting infrastructure (caching, etc.)

ContentIntelligence.Providers.Matomo  – IAnalyticsProvider via the Matomo Reporting API
ContentIntelligence.Cms.Umbraco       – Umbraco backoffice adapter (Dashboard, Lit/TS frontend); NuGet package ContentIntelligence.Umbraco
```

**Hard rule (ADR-001):** `Core`/`Domain`/`Application`/`Infrastructure` never reference a CMS package (Umbraco, Optimizely, ...). CMS integrations are adapters that depend on Core, never the reverse; external systems (Matomo, OpenAI, axe-core, Lighthouse, ...) are accessed only through provider interfaces defined in Core:

- `IAnalyticsProvider` — implemented today by `Providers.Matomo`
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
- `Name`: shown in the site selector.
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

Responses are cached in memory (US-672, ADR-004): 10 minutes for Today/This month, 60 minutes for Yesterday/Last 7/Last 30 days (both end yesterday), with stale-while-revalidate; the live visitor count is never cached. Override per period in an optional `ContentIntelligence:Cache` section, e.g. `"Ttl": { "Today": "00:05:00" }`, `"StaleFor": "01:00:00"`. A custom range that ends today or yesterday gets Today's TTL; an older one is complete and gets 60 minutes.

**Custom date range** (US-1211, ADR-012): besides the presets, the period picker on the dashboard and in the Insights panel has "Custom range", with a start and an end date. The days are in the Matomo site's time zone. Trends compare the range with the same number of days directly before it. A range can be at most 366 days long and must not end in the future. The API takes `from` and `to` (yyyy-MM-dd) instead of `period` on every period-aware endpoint, e.g. `GET {api}/analytics?from=2026-11-01&to=2026-11-14`, and answers 400 for a range that is incomplete, reversed, in the future or too long. Like Matomo's other date ranges, a custom range of more than one day has no unique visitors (shown as n/a).

**Unique visitors** show "n/a" where Matomo has no figure (US-1154):
- **Site-wide, Last 7/30 days.** These are Matomo date ranges, and Matomo doesn't compute unique visitors for ranges by default. To turn them on, set `enable_processing_unique_visitors_range = 1` under `[General]` in Matomo's `config/config.ini.php`. Expect slower range archiving.
- **Top pages, anything longer than a day.** Matomo only reports per-page unique visitors for single days. For longer periods it gives a sum of daily figures, which is a different metric, so we don't show it.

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

**Needs attention** (US-1215): the dashboard lists the pages whose status is Watch or Needs attention, worst first. It judges this period's and the previous period's most visited pages (`AttentionPages`, default 50, at most 200), and says how many pages it covered. In Umbraco, each row links to the page's document.

Matomo folds low-traffic pages into "Others" rows in range reports (Last 7 and Last 30 days, This month), so such a page shows "No analytics" in the Insights panel. If it had enough visits before, its status uses its day-by-day visits instead, so a page that has merely dropped isn't reported as having lost all its traffic.

The API token must be a **read-only** Matomo token, and is always POSTed in the request body — never sent as a query-string parameter — so it never ends up in web server access logs. `.matomo-local.env` (gitignored) holds a local dev token for manual/live testing; never commit real tokens.

## Optimizely (experimental, not published)

`src/ContentIntelligence.Cms.Optimizely` is an adapter for Optimizely CMS 13. It is not published to nuget.org yet.

**Installing in an Optimizely CMS 13 site:**
- Requires **Optimizely CMS 13.5.0 or later** (the package depends on `EPiServer.CMS.UI.Core >= 13.5.0`; EPiServer packages pin each other exactly, so a 13.0-13.4 site must upgrade).
- `services.AddContentIntelligenceOptimizely();` and `services.AddMatomoAnalyticsProvider(configuration);` after `AddCms()`
- `endpoints.MapControllers();` alongside `MapContent()` - the API (`/content-intelligence/api/*`) and the dashboard page (`/content-intelligence/dashboard`) are attribute-routed
- The `ContentIntelligence:Matomo` config section (see Configuration above)
- Editors with the `CmsEdit` policy get a "Content Intelligence" item in the CMS section of the global menu, and a **Content Intelligence Insights** gadget in the edit view's assets pane showing the edited page's analytics (matched by URL path, ADR-009). Editors with a saved personal layout add it via "Add Gadgets".

## Packaging

The Umbraco package is `ContentIntelligence.Umbraco` (ADR-010, ADR-015), packed from `src/ContentIntelligence.Cms.Umbraco`. It supports Umbraco `[17.8.0, 19.0.0)`, Umbraco 17 and 18 (US-1223; 18.3+ is the tested 18, as 18.0–18.2 pull in dependencies with security advisories): every earlier 17.x pulls in dependencies with known high-severity advisories, and a new major is added only once it has been tested. It carries the `umbraco-marketplace` tag, so it is listed on the Umbraco Marketplace once published to nuget.org. Shared package metadata (authors, copyright, license, URLs) is in `Directory.Build.props`; the readme and icon shown on nuget.org are in `docs/package/`. It is self-contained (ADR-010, US-1222): Core, Application, AspNetCore, Infrastructure, Providers.Matomo and the built client are inside it, and its composer registers everything, so a site needs only the package and three settings, no code. A host that still calls `AddMatomoAnalyticsProvider` is fine; the second call does nothing.

**Not configured** (US-1222): with missing or invalid Matomo settings the site still starts, and the dashboard and the Insights panel show one "Matomo is not configured" message that names the settings to fix (keys only, never values). `GET {api}/setup` returns `{ configured, problems }` without calling Matomo; the data endpoints answer 503 with `notConfigured: true` and the same problems.

**Install test:** `./scripts/install-test-umbraco.sh path/to/.env [umbraco-version]` packs the package, adds it to an empty Umbraco site made from Umbraco's own template (default 17.8.0, the lowest supported; also run it on 18.3.0), and checks, in Docker, the "not configured" message without settings and, with the three settings, live figures that match Matomo on the dashboard, in the Insights tab of a seeded sample page, and from the page API. The sample pages are test scaffolding (`scripts/listing-screenshots/site-extra`), not package setup. The env file needs `MATOMO_URL`, `MATOMO_SITE_ID` and `MATOMO_TOKEN`.

**Marketplace listing:** the Umbraco Marketplace finds the package on nuget.org by its `umbraco-marketplace` tag and reads extra listing details from [`umbraco-marketplace.json`](umbraco-marketplace.json) in the root of the default branch at the package's Project URL (`github.com/Puttrix/ContentIntelligence`). It sets the category (Analytics & Insights, with Editor Tools as second category), the package type (Integration: it connects Umbraco to the site's own Matomo), the license type (Free, MIT), tags, author and the documentation and issue links. Check it with `./scripts/validate-marketplace-json.sh`, which validates it in Docker against the Marketplace's published schema. Only `ContentIntelligence.Umbraco` carries the tag, so the one file in the root covers the listing; if another package in this repository is ever listed, it needs its own `umbraco-marketplace-<PackageId>.json`.

**Listing screenshots:** `./scripts/listing-screenshots.sh` rebuilds the screenshots in [docs/package/screenshots/](docs/package/screenshots/), which the package readme and the Marketplace listing show. It uses the install test's clean Umbraco site with a few fictional pages, and answers the package's API in the browser with fictional sample figures ([sample-data.mjs](scripts/listing-screenshots/sample-data.mjs)), so no real site's analytics are published. Run it again when the screens change.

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
