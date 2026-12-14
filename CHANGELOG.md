# Changelog

Both packages, `ContentIntelligence.Umbraco` and `ContentIntelligence.Optimizely`, share one version number.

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
