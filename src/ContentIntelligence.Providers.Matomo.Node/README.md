# content-intelligence-matomo (Node)

This is the Matomo provider for the Optimizely CMS (SaaS) app (ADR-011). It is the Node counterpart of `ContentIntelligence.Providers.Matomo`: it sends the same Matomo requests and reads the responses the same way. Self-hosted Umbraco and Optimizely PaaS keep using the .NET provider; this package is not part of their NuGet packages.

- `MatomoAnalyticsProvider` has the same methods as the .NET `IAnalyticsProvider`: site summary, page analytics, top pages, visits over time, traffic sources and the live count.
- `handleApiRequest(provider, route, query)` answers like `ContentIntelligenceApiControllerBase`, with the same routes (`analytics`, `top-pages`, `page`, `visits-over-time`, `sources`, `live`), query parameters, JSON and status codes. The Lit panel and dashboard can therefore read its answers unchanged.

```ts
import { MatomoAnalyticsProvider, handleApiRequest } from "content-intelligence-matomo";

const provider = new MatomoAnalyticsProvider({ baseUrl, siteId, apiToken }); // apiToken: a read-only token, from secret settings
const { status, body } = await handleApiRequest(provider, "page", { url: "/about/", period: "Last30Days" });
```

The token is only ever sent in the POST body to Matomo. It is never logged and never put in a URL.

## Kept in step with the .NET provider

- Both test suites read the same Matomo responses from `tests/fixtures/matomo` (US-1182).
- Each Node test is a port of a .NET test. When you change a Matomo rule, change both providers and both tests.
- These details match .NET exactly:
  - retries: 3 retries after 2, 4 and 8 s, on network errors, 408 and 5xx;
  - rounding: a midpoint rounds to even, as in `Math.Round`;
  - segment escaping: as in `Uri.EscapeDataString`;
  - the site's time zone: IANA ids and Matomo's `UTC±n` offsets.
- Differences from ASP.NET:
  - An unknown `period` or `count` gets a plain `400 {"error"}`, not a ProblemDetails body.
  - `url=` with an empty value is rejected, where ASP.NET reads it as "no url". The client never sends an empty url.
  - There is no response cache yet. ADR-011 leaves caching to the spike.

## Build and test (Docker, no local Node needed)

```sh
docker run --rm -v "$PWD":/repo -v ci-npm:/root/.npm -w /repo/src/ContentIntelligence.Providers.Matomo.Node node:22 sh -c "npm ci && npm test"
```
