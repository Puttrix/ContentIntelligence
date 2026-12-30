# Changelog

All packages, `ContentIntelligence.Umbraco`, `ContentIntelligence.Umbraco.AI`, `ContentIntelligence.Optimizely` and `ContentIntelligence.Optimizely.Mark`, share one version number.

## 0.5.0

AI assistants: two new add-on packages let Umbraco AI's Copilot and Optimizely's Mark answer editors' questions with Content Intelligence's figures. Also faster "pages needing attention" on busy Matomo sites, and the Optimizely gadget is now titled "Insights". The base packages need no setting changes; each add-on's readme describes its setup.

- **New package, `ContentIntelligence.Umbraco.AI`:** an add-on that lets Umbraco AI's agents and the Agent Copilot answer with Content Intelligence's figures. It has five read-only tools, under Umbraco AI's content-read scope: page figures, site overview, pages needing attention, top pages and traffic sources. In the Copilot, "How is this page doing?" gets the open page's figures, in the language being edited and from the site the page belongs to. Users without the Content Intelligence section get "no access". The readme sets up a ready-made Content Intelligence assistant with two starter prompts. Requires Umbraco.AI 17.11 or later and Umbraco.AI.Agent; installs `ContentIntelligence.Umbraco` at the same version.

- **New package, `ContentIntelligence.Optimizely.Mark`:** Content Intelligence's five read-only tools for Optimizely's AI assistant Mark. They are registered inside the CMS site next to Optimizely's own CMS tools, in the same `/opal/discovery` document, and Mark calls them with the editor's Opti ID. Calls without a valid token get no figures, users without CMS edit access get "No access", and page figures follow the editor's read access. A page's URL works in any form (with or without the language prefix or trailing slash, or the CMS preview URL) and gives the same figures as the Insights gadget. Editors need the Content Editors or Content Admins role on the CMS instance in Opti ID. Each editor may make 60 tool calls a minute (`ContentIntelligence:Mark:CallsPerMinute`). The readme sets up a Content Intelligence agent in Mark, with instructions and a starter prompt. Installs `ContentIntelligence.Optimizely` at the same version. Its dependency `Optimizely.Opal.Tools` comes from nuget.org, not Optimizely's feed; sites using package source mapping need to map that id to nuget.org (see the readme).

- **AI assistant answers name the site** by its Matomo name and URL, for example `"Alloy" (https://www.example.com/)`, not just its key, in Umbraco AI too. The URL comes from the site's `SiteUrl` setting, else from Matomo.

- **Pages needing attention load within about 20 seconds on busy Matomo sites.** Day-by-day lookups for pages that Matomo folds into "Others" now have a time budget (`ContentIntelligence:PageStatus:AttentionDailyLookupSeconds`, default 20), and run three at a time, starting with the pages that had the most visits before. Pages not looked up in time aren't judged; the dashboard and the AI assistant say how many were left out, and a reload includes more. The attention API returns the count as `leftOut`. On a large test site, the list went from 209 s to 22 s.

- **Optimizely: the assets pane gadget is titled "Insights"** instead of "Content Intelligence Insights", so it fits the pane's tab. Its description in the "Add Gadgets" list names Content Intelligence. Editors who already have the gadget in their layout see the new title after updating; nothing to reset.

## 0.4.6

New Last week and Last month periods, with Last month as the default; unique visitors shown only where Matomo calculates them; and a clear message when Matomo runs out of time building a report. No settings need changing.

- **Both:** unique visitors are left out, as in Matomo's own reports, for periods Matomo doesn't calculate them for (date ranges such as the last 30 days; on Matomo Cloud also months), instead of showing "n/a". The dashboard then has no Unique visitors card, and Top pages no Unique visitors column.
- **Both:** new periods **Last week** (Monday to Sunday) and **Last month**, compared with the whole week or month before, in the site's time zone. The dashboard and the Insights panel now open on **Last month** instead of Last 30 days. A self-hosted Matomo has unique visitors for both by default; Matomo Cloud has them for weeks, and for months on request.
- **Both:** when Matomo runs out of time building a report (PHP's time limit, common for long periods on busy sites without cron archiving), the dashboard says "Matomo took too long to build this report. Try a shorter period, or ask your Matomo administrator to process reports by cron." instead of "Analytics unavailable" or "HTTP 503". The request is no longer retried three times first, so the message appears after one attempt. The API answers 503 with `"code": "matomoTimeLimit"`. The Node package's `FetchLike` now needs `text()` instead of `json()`; the built-in `fetch` has both.

## 0.4.5

Fixes from a code review of the whole repository. No new features, and no settings need changing.

- **Umbraco Marketplace:** the listing shows the current screenshots. It had kept its first copies of four of them, from before Content Intelligence had its own section.
- **Both:** a dashboard or Insights panel that the CMS moves while it's loading now loads again, instead of showing "Could not load" errors.
- **Both:** the visits chart counts in whole numbers, so a quiet page's axis no longer shows 0.5 visits.
- **Both:** page figures and Top pages no longer fail when Matomo sends a page's counters as strings ("12" instead of 12).
- **Optimizely:** the Insights gadget only shows a page's analytics to users who may read the page; for other content it answers 403.
- **Both:** when Matomo can't be reached, the dashboard and Insights tab show a generic message instead of the raw error, which could name the internal Matomo address. The details go to the site's log. Matomo's own error messages, such as an invalid token, are still shown.
- **Both:** a plain `http://` Matomo address on another machine now gives a setup warning on the dashboard and in the log, as the API token would cross the network unencrypted. `localhost` and other loopback addresses give none.
- **Both:** the `top-pages` API's `count` is clamped to 1–100 (`-1` used to ask Matomo for every row). Saving report settings with ids that differ only in case keeps the last one, and too many settings answer 400 with a message instead of 503 "Analytics unavailable".
- **Both:** the response cache keeps a page's figures per path, so the same page with a different query string (`?x=1`, `?x=2`) or host no longer adds cache entries and calls to Matomo. The cache now has its own memory, capped at 20,000 responses (setting `ContentIntelligence:Cache:MaxEntries`), instead of the site's shared memory cache without a limit.
- **Both:** page status no longer flags popular pages "Visits down" every morning when the period is Today. Today has no visits comparison until the day is over, and a longer period that includes today (This month, or a custom range ending today) is compared with the matching part of the earlier period. With `MinVisits` set to 0, a page whose earlier period had no visits says "No comparison" instead of "up ∞%" or "NaN%".
- **Both:** a link to a dashboard tab that the user or site doesn't have (for example `?ci-tab=ecommerce` on a site without ecommerce, or the Settings tab for an editor) opens Overview as before, but changing the period then left Overview on "Loading analytics…". Overview now reloads for the new period, and the period picker shows.
- **Both:** if the first request after startup reached Matomo while it answered with an error (for example during maintenance), the site's time zone was taken as UTC until the site restarted, which shifted comparison dates around midnight. The time zone is now looked up again on the next request.

## 0.4.0

- **Both:** the dashboard has a tab per Matomo section: an Overview (key figures, visitors right now, visits over time and the pages that need attention), then Visitors, Behaviour, Acquisition and Goals, and Ecommerce, Funnels, Forms, Media and AI Assistants when the site's Matomo has them. The tabs and their reports come from the reports Matomo lists for the site.
- **Both:** each tab opens with a one-line summary of its main figures, and each report has a plain-language name, a line on what it tells you, a short table with "Show more" and, for page reports, links to the page in the CMS.
- **Both:** administrators can hide or show sections and reports per site on a new Settings tab (Umbraco: the Administrators group; Optimizely: the CmsAdmins role). Defaults can be set in configuration under `ContentIntelligence:Reports`. Technical reports start hidden. Reports on individual visitors (heatmaps, session recordings, user IDs, the visits log) are never shown.
- **Both:** top pages, traffic sources, goals, events, site search, devices and locations moved from the single dashboard page into their tabs.
- **Both:** the package readmes and the Marketplace listing show the new tabs and the Settings tab (screenshots of a sample site with made-up figures).

## 0.3.2

- **Umbraco:** Content Intelligence now has its own section in the backoffice top menu. Before, the dashboard appeared as a tab in every section (Content, Media, Settings, Translation and others), because Umbraco 14 and later ignored the setting that limited it to Content.
- **Umbraco:** Umbraco shows a section only to user groups with access to it. On the first start with this version, the site gives the Administrators group access to the Content Intelligence section. To give it to editors or other groups, add it under Users > User groups > Sections; the package readme explains how. The Insights tab on documents is unchanged.
- **Optimizely:** no changes.

## 0.3.1

- **Optimizely:** the package readme on nuget.org shows screenshots taken in Optimizely CMS (the dashboard, the Insights gadget in the edit view, and a close-up of the gadget) instead of the Umbraco dashboard.
- No code changes in either package.

## 0.3.0

**New: `ContentIntelligence.Optimizely`**, the same dashboard and page insights for Optimizely CMS 13.5 or later, published on nuget.org.

**Umbraco**
- Umbraco 19 is supported. The package now installs on Umbraco 17.8 or later, 18 and 19 (#7).
- The Packages section shows the installed package version (#1).

**Both packages**
- **Connection check:** at startup, the package checks each configured Matomo site in the background and logs the result. An ASP.NET Core health check, `content-intelligence-matomo`, reports the same (#3).
- **Token warning:** if the Matomo token can change Matomo (write or admin access, or a super user), the dashboard shows a notice and the log has a warning (#2).
- **Site name:** without a `Name` in the settings, a site is named after its Matomo site instead of showing its ID (#5).
- **One row per page:** `/about`, `/about/` and `/about/index` count as one page in Top pages and in the page's insights. Rows can differ from Matomo's own Pages report, while the totals match. Set `ContentIntelligence:Matomo:MergeUrlForms` to `false` to see Matomo's rows unchanged (#6).
- **Fix:** an empty or non-numeric `SiteId`, for example from an unset environment variable in Docker, now shows "Matomo is not configured" instead of failing every request.
- Retries use `Microsoft.Extensions.Http.Resilience` instead of `Microsoft.Extensions.Http.Polly`, with the same behaviour: 3 retries after 2, 4 and 8 seconds (#8).
- `Microsoft.Bcl.Cryptography` 10.0.16 is referenced directly, because the version Umbraco 17.8 brings has a published security advisory.

**Documentation**
- The package readme lists the environment variable names, shows a Docker Compose example, and explains central package management and site names (#4).

## 0.2.0

- Umbraco 18 is supported: the package installs on Umbraco 17.8 or later and 18. Umbraco 18.3 or later is recommended, because 18.0–18.2 bring packages with security advisories.

## 0.1.0

- First release of `ContentIntelligence.Umbraco`: a dashboard and a page Insights tab with Matomo analytics, for Umbraco 17.8 or later.
