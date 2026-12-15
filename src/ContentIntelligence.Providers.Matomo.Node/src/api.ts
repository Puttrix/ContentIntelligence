import { ANALYTICS_PERIODS, type AnalyticsPeriod, type VisitsOverTime } from "./models.js";
import { MatomoApiError, MatomoTimeLimitError } from "./matomo-client.js";
import { type AnalyticsProvider, LIVE_WINDOW_MINUTES, roundHalfEven } from "./provider.js";

/** An HTTP-like answer: what the .NET API would send, so the Lit client reads it unchanged (ADR-011). */
export interface ApiResponse {
  status: number;
  body: unknown;
}

export type ApiQuery = Record<string, string | undefined>;

const MAX_PAGE_URL_LENGTH = 2048;

/** What the browser is told about a failure that isn't Matomo's own error (US-1349). */
export const GENERIC_UNAVAILABLE_DETAIL =
  "The analytics service could not be reached or gave an unexpected answer. The site log has the details.";

/** Only Matomo's own error message reaches the browser; anything else is logged and gets a generic text (US-1349). */
const unavailable = (error: unknown): ApiResponse => {
  // US-1382: the client has logged which report and period.
  if (error instanceof MatomoTimeLimitError)
    return { status: 503, body: { error: "Analytics unavailable", code: error.code, detail: error.message } };
  console.warn("Content Intelligence: an analytics request failed.", error);
  return {
    status: 503,
    body: { error: "Analytics unavailable", detail: error instanceof MatomoApiError ? error.message : GENERIC_UNAVAILABLE_DETAIL },
  };
};

const badRequest = (error: string): ApiResponse => ({ status: 400, body: { error } });

/**
 * The Dashboard API of ContentIntelligenceApiControllerBase (ADR-007), for the Optimizely SaaS
 * app's backend function (ADR-011): the same routes, query parameters, JSON and status codes.
 * `route` is the action's path ("analytics", "top-pages", "page", "visits-over-time", "sources", "live").
 *
 * Differences from ASP.NET: an unknown period or count is a plain 400 {"error"} rather than a
 * ProblemDetails body, and `url=` with an empty value is rejected rather than read as "no url".
 */
/** The most rows top-pages returns; count is clamped to 1–100 (US-1347). */
export const MAX_TOP_PAGES = 100;

export async function handleApiRequest(provider: AnalyticsProvider, route: string, query: ApiQuery = {}): Promise<ApiResponse> {
  if (route === "live") return live(provider); // takes no period

  const period = parsePeriod(query.period);
  if (period === undefined) return badRequest(`period must be one of ${ANALYTICS_PERIODS.join(", ")}`);

  switch (route) {
    case "analytics":
      return analytics(provider, period);
    case "top-pages": {
      const count = query.count === undefined ? 10 : Number(query.count);
      if (!Number.isInteger(count)) return badRequest("count must be a whole number");
      // Clamped to 1–100, as the ASP.NET API does (US-1347, review S2).
      return topPages(provider, period, Math.min(Math.max(count, 1), MAX_TOP_PAGES));
    }
    case "page":
      return page(provider, query.url, period);
    case "visits-over-time":
      return visitsOverTime(provider, query.url, period);
    case "sources":
      return sources(provider, query.url, period);
    default:
      return { status: 404, body: { error: `Unknown route: ${route}` } };
  }
}

/** Case-insensitive, like ASP.NET's enum binding; Today when absent. */
function parsePeriod(value: string | undefined): AnalyticsPeriod | undefined {
  if (value === undefined) return "Today";
  return ANALYTICS_PERIODS.find((p) => p.toLowerCase() === value.toLowerCase());
}

/** The comparison is a nice-to-have: if it fails, the current figures still go out. */
async function orNullOnFailure<T>(fetch: () => Promise<T>): Promise<T | null> {
  try {
    return await fetch();
  } catch {
    return null;
  }
}

/** Site summary for the period, with the comparable earlier window as `previous` (US-1145; null when it couldn't be fetched). */
async function analytics(provider: AnalyticsProvider, period: AnalyticsPeriod): Promise<ApiResponse> {
  try {
    const previousTask = orNullOnFailure(() => provider.getSiteSummary(period, "Previous"));
    const s = await provider.getSiteSummary(period);
    const p = await previousTask;
    const figures = (x: typeof s) => ({
      visits: x.visits,
      pageViews: x.pageViews,
      uniqueVisitors: x.uniqueVisitors,
      bounceRate: x.bounceRate,
      avgTimeOnSiteSeconds: x.avgTimeOnSiteSeconds,
      goalsConverted: x.goalsConverted,
    });
    return { status: 200, body: { ...figures(s), previous: p === null ? null : figures(p) } };
  } catch (error) {
    return unavailable(error);
  }
}

async function topPages(provider: AnalyticsProvider, period: AnalyticsPeriod, count: number): Promise<ApiResponse> {
  try {
    const pages = await provider.getTopPages(period, count);
    return {
      status: 200,
      body: pages.map((p) => ({ url: p.url, pageViews: p.pageViews, uniqueVisitors: p.uniqueVisitors, bounceRate: p.bounceRate })),
    };
  } catch (error) {
    return unavailable(error);
  }
}

/** One page's figures for the Insights panel (US-671); hasData false when Matomo has nothing for it. */
async function page(provider: AnalyticsProvider, url: string | undefined, period: AnalyticsPeriod): Promise<ApiResponse> {
  if (url === undefined || !url.trim() || url.length > MAX_PAGE_URL_LENGTH)
    return badRequest(`url is required (at most ${MAX_PAGE_URL_LENGTH} characters)`);

  try {
    const previousTask = orNullOnFailure(() => provider.getPageAnalytics(url, period, "Previous"));
    const p = await provider.getPageAnalytics(url, period);
    const previous = await previousTask;
    return {
      status: 200,
      body: {
        url: p?.url ?? url,
        hasData: p !== null,
        pageViews: p?.pageViews ?? 0,
        visits: p?.visits ?? 0,
        bounceRate: p?.bounceRate ?? 0,
        avgTimeOnPageSeconds: p?.avgTimeOnPageSeconds ?? 0,
        exitRate: p?.exitRate ?? 0,
        previous:
          previous === null
            ? null
            : {
                pageViews: previous.pageViews,
                visits: previous.visits,
                bounceRate: previous.bounceRate,
                avgTimeOnPageSeconds: previous.avgTimeOnPageSeconds,
                exitRate: previous.exitRate,
              },
      },
    };
  } catch (error) {
    return unavailable(error);
  }
}

const invalidOptionalUrl = (url: string | undefined) =>
  url !== undefined && (!url.trim() || url.length > MAX_PAGE_URL_LENGTH)
    ? badRequest(`url must not be empty (at most ${MAX_PAGE_URL_LENGTH} characters)`)
    : null;

const pad = (n: number) => String(n).padStart(2, "0");

/** Visits over time for the chart (US-1148): `start` is the hour/day's start in the site's time zone, without an offset. */
async function visitsOverTime(provider: AnalyticsProvider, url: string | undefined, period: AnalyticsPeriod): Promise<ApiResponse> {
  const invalid = invalidOptionalUrl(url);
  if (invalid) return invalid;

  try {
    const series: VisitsOverTime = url === undefined ? await provider.getSiteVisitsOverTime(period) : await provider.getPageVisitsOverTime(url, period);
    return {
      status: 200,
      body: {
        interval: series.interval === "Hour" ? "hour" : "day",
        points: series.points.map((p) => ({
          start: `${p.start.year}-${pad(p.start.month)}-${pad(p.start.day)}T${pad(p.start.hour)}:00`,
          visits: p.visits,
          pageViews: p.pageViews,
        })),
      },
    };
  } catch (error) {
    return unavailable(error);
  }
}

/** Traffic sources (US-1151): the site, or the visits that landed on one page. `share` is the channel's % of totalVisits. */
async function sources(provider: AnalyticsProvider, url: string | undefined, period: AnalyticsPeriod): Promise<ApiResponse> {
  const invalid = invalidOptionalUrl(url);
  if (invalid) return invalid;

  try {
    const s = url === undefined ? await provider.getSiteTrafficSources(period) : await provider.getPageTrafficSources(url, period);
    const total = s.channels.reduce((sum, c) => sum + c.visits, 0);
    return {
      status: 200,
      body: {
        totalVisits: total,
        channels: s.channels.map((c) => ({
          channel: c.channel.toLowerCase(),
          visits: c.visits,
          share: total > 0 ? roundHalfEven((c.visits * 100) / total, 1) : 0,
        })),
        websites: s.topWebsites.map((w) => ({ name: w.name, visits: w.visits })),
        campaigns: s.topCampaigns.map((c) => ({ name: c.name, visits: c.visits })),
      },
    };
  } catch (error) {
    return unavailable(error);
  }
}

/** Visitors in the last 30 minutes (US-698). Not period-aware, and never cached. */
async function live(provider: AnalyticsProvider): Promise<ApiResponse> {
  try {
    return { status: 200, body: { visitors: await provider.getLiveVisitorCount(), lastMinutes: LIVE_WINDOW_MINUTES } };
  } catch (error) {
    return unavailable(error);
  }
}
