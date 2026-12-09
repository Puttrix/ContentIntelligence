# Matomo responses for provider tests

These are Matomo Reporting API responses shared by both Matomo providers (US-1182, ADR-011):

- the .NET provider's tests in `tests/ContentIntelligence.Providers.Matomo.Tests` (copied to the test output by its `.csproj`, read with `Fixture("<folder>/<file>.json")`);
- the Node provider's tests in the Optimizely SaaS app (to come).

Both test suites run against the same responses. Each Matomo rule therefore has a test on each side that uses the same file, which keeps the two providers in step.

## Layout

One folder per Matomo API method (`VisitsSummary.get`, `Actions.getPageUrl`, …). `errors/` holds Matomo's `{"result":"error"}` payloads. File names say what the response shows, not which test uses it.

Most files are hand-written: real Matomo shapes, trimmed to the fields and edge cases a test needs. Examples:

| File | Why it exists |
|---|---|
| `VisitsSummary.get/range-without-unique-visitors.json` | Matomo leaves out `nb_uniq_visitors` for date ranges (US-1154) |
| `VisitsSummary.get/bounce-rate-midpoint.json` | a 6.25% bounce rate: both providers round a midpoint to even (6.2), as .NET's `Math.Round` does |
| `Actions.getPageUrls/pages-with-figures.json` | page figures for many pages (US-1215): an Others row, one page tracked on two hosts, a URL with a query string, and `nb_hits` as a string |
| `Actions.getPageUrls/others-row-first.json` | an "… - Others" summary row with no `url`, which must not count as a page (US-1155) |
| `Actions.getPageUrl/daily-about-index.json` | `/about/` tracked as `/about/index` (US-1156) |
| `VisitTime.getVisitInformationPerServerTime/today-sparse.json` | hours without visits are missing, and `nb_actions` arrives as a string |
| `Live.getCounters/counters-as-strings.json` | counters sent as numeric strings |
| `Referrers.getReferrerType/site.json` | channel rows without a `segment` (older Matomo), mapped by `referrer_type`; an unknown type (8) maps to Other (US-1151) |
| `Referrers.getReferrerType/with-segments-and-ai.json` | Matomo 6 rows that name their segment, including `referrerType==ai` (AI assistants, US-1216) and an unknown new type (Other); the AI id here is deliberately not 8, since the mapping goes by segment |
| `Referrers.getAIAssistants/two-assistants.json` | the top AI assistants (Matomo 5.5+), one count as a string |
| `Goals.getGoals/two-goals.json`, `none.json` | goals set up in Matomo, or none (US-1217) |
| `Goals.get/*.json` | the totals and each goal's figures (one count as a string); `ecommerce-orders.json` is a shop's orders (idGoal `ecommerceOrder`) |
| `SitesManager.getSiteFromId/stockholm-shop.json` | an ecommerce site (`"ecommerce": "1"`) |
| `Events.getCategory/site-flat.json` | a site's event categories flattened with the action (`secondaryDimension=eventAction`, US-1218): the top 12 rows, `Form` 9th and 12th, plus one with values |
| `Events.getCategory/page-flat.json` | the same for one page's `eventUrl` segment: two events |
| `Events.getName/top-three.json` | the top event names by events |
| `Actions.get/with-searches.json` | the site's action totals, including `nb_searches` (US-1219) |
| `Actions.getSiteSearchKeywords/top-three.json`, `Actions.getSiteSearchNoResultKeywords/two.json` | the top keywords, and every keyword that found nothing |
| `Actions.getPageTitlesFollowingSiteSearch/flat-three.json` | the pages opened after a search, by title (the report by URL exceeds Matomo's time limit for a month on the Demo) |
| `SitesManager.getSiteFromId/search-off.json` | a site with site search tracking off (`"sitesearch": "0"`) |
| `Transitions.getTransitionsForPageUrl/events-002.json` | a page's flow for 7 days (US-1220): previous and following pages with "Others", entry channels; no searches, outlinks or downloads |
| `errors/no-data-for-action.json` | what Transitions answers for a URL without views in the period |
| `DevicesDetection.getType/all.json` | every device type, most with no visits (US-1221); trimmed to label and visits, as are the files below |
| `DevicesDetection.getBrowsers/top-three.json`, `DevicesDetection.getOsFamilies/top-three.json` | the top browsers and operating system families |
| `UserCountry.getCountry/top-three.json`, `UserCountry.getRegion/top-three.json` | the top countries (with their code) and regions |
| `UserCountry.getRegion/unknown-only.json` | hand-written: what a Matomo without a location database answers, every visit in "Unknown" |
| `errors/method-not-available.json` | what a Matomo before 5.5 answers for `Referrers.getAIAssistants` |

Two kinds of response stay inline in the tests: a bare `[]`, and the multi-day `VisitsSummary.get` response that a theory builds from its date parameters.

## Recording a real response

Never commit the token. Matomo responses don't contain it, but the request does, so the token only goes in the request and comes from an untracked `.env` file:

```sh
# MATOMO_URL, MATOMO_SITE_ID and MATOMO_TOKEN come from a gitignored .env (e.g. the Demo repo's)
export $(grep '^MATOMO_' ../Demo/.env | xargs)
curl -s "$MATOMO_URL/index.php" \
  --data-urlencode module=API --data-urlencode format=JSON \
  --data-urlencode method=Referrers.getReferrerType \
  --data-urlencode idSite="$MATOMO_SITE_ID" \
  --data-urlencode period=range --data-urlencode date=previous7 \
  --data-urlencode token_auth="$MATOMO_TOKEN" \
  | python3 -m json.tool > tests/fixtures/matomo/Referrers.getReferrerType/<what-it-shows>.json
```

Before committing a recorded response:

- Trim it to the rows and fields the test needs.
- Remove anything personal. Visit-level reports such as `Live.getLastVisitsDetails` contain IP addresses and visitor IDs; the aggregate reports used here don't.
- Add a row to the table above if the file covers an edge case.
