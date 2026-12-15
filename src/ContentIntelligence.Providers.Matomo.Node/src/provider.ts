import { MatomoApiError, MatomoClient, type FetchLike, type MatomoOptions, readInt } from "./matomo-client.js";
import {
  type AnalyticsPeriod,
  emptyTrafficSources,
  type PageAnalytics,
  type PageTrafficSummary,
  type PeriodWindow,
  type ReferrerVisits,
  type SiteSummary,
  TRAFFIC_CHANNELS,
  type TrafficChannel,
  type TrafficSources,
  type VisitsOverTime,
  type VisitsPoint,
} from "./models.js";
import { isPage, type MatomoPageRow, parsePercent, pathCandidates, toPath } from "./pages.js";
import { addDays, calendarWindow, compareDates, formatDate, isCalendar, periodDays, type PlainDate, previousWindow, SiteClock } from "./site-clock.js";

/** Minutes Matomo's Live.getCounters looks back for "live" visitors (US-698). */
export const LIVE_WINDOW_MINUTES = 30;

/** The provider's public surface, for the API layer and its fakes (the Node IAnalyticsProvider). */
export interface AnalyticsProvider {
  getSiteSummary(period: AnalyticsPeriod, window?: PeriodWindow): Promise<SiteSummary>;
  getPageAnalytics(url: string, period: AnalyticsPeriod, window?: PeriodWindow): Promise<PageAnalytics | null>;
  getTopPages(period: AnalyticsPeriod, count: number): Promise<PageTrafficSummary[]>;
  getSiteVisitsOverTime(period: AnalyticsPeriod): Promise<VisitsOverTime>;
  getPageVisitsOverTime(url: string, period: AnalyticsPeriod): Promise<VisitsOverTime>;
  getSiteTrafficSources(period: AnalyticsPeriod, top?: number): Promise<TrafficSources>;
  getPageTrafficSources(url: string, period: AnalyticsPeriod, top?: number): Promise<TrafficSources>;
  getLiveVisitorCount(): Promise<number>;
}

export interface ProviderDependencies {
  /** Defaults to the global fetch. */
  fetch?: FetchLike;
  /** The current instant; tests fix it. */
  now?: () => Date;
  /** Base of the retry backoff (2, 4, 8 s by default); tests pass 0. */
  retryBaseMs?: number;
}

/**
 * The Matomo provider for the Optimizely SaaS app (ADR-011): the Node counterpart of
 * ContentIntelligence.Providers.Matomo's MatomoAnalyticsProvider. It sends the same Matomo
 * requests and reads the responses the same way, and both are tested against the shared
 * responses in tests/fixtures/matomo (US-1182).
 */
export class MatomoAnalyticsProvider implements AnalyticsProvider {
  readonly #client: MatomoClient;
  readonly #clock: SiteClock;

  constructor(options: MatomoOptions, dependencies: ProviderDependencies = {}) {
    this.#client = new MatomoClient(options, dependencies.fetch, dependencies.retryBaseMs);
    this.#clock = new SiteClock(() => this.#fetchSiteTimeZone(), dependencies.now);
  }

  async getSiteSummary(period: AnalyticsPeriod, window: PeriodWindow = "Current"): Promise<SiteSummary> {
    const summary = await this.#client.report<Record<string, unknown>>("VisitsSummary.get", await this.#resolvePeriod(period, window));
    const visits = readInt(summary, "nb_visits");

    return {
      visits,
      pageViews: readInt(summary, "nb_actions"),
      uniqueVisitors: summary.nb_uniq_visitors === undefined || summary.nb_uniq_visitors === null ? null : readInt(summary, "nb_uniq_visitors"),
      // From bounce_count / nb_visits, not Matomo's "X%" string, as in .NET.
      bounceRate: visits > 0 ? roundHalfEven((readInt(summary, "bounce_count") / visits) * 100, 1) : 0,
      avgTimeOnSiteSeconds: readInt(summary, "avg_time_on_site"),
      goalsConverted: readInt(summary, "nb_visits_converted"),
    };
  }

  /** One page's figures, matched by URL path (ADR-009); null when Matomo has no data for it in the period. */
  async getPageAnalytics(url: string, period: AnalyticsPeriod, window: PeriodWindow = "Current"): Promise<PageAnalytics | null> {
    const path = toPath(url);
    const row = await this.#findPage(path, await this.#resolvePeriod(period, window));
    if (!row) return null;

    return {
      url: path,
      pageViews: readInt(row, "nb_hits"),
      visits: readInt(row, "nb_visits"),
      bounceRate: parsePercent(row.bounce_rate),
      avgTimeOnPageSeconds: readInt(row, "avg_time_on_page"),
      exitRate: parsePercent(row.exit_rate),
    };
  }

  /** The top pages by page views (US-697), real pages only (US-1155). */
  async getTopPages(period: AnalyticsPeriod, count: number): Promise<PageTrafficSummary[]> {
    const rows = await this.#rows("Actions.getPageUrls", {
      ...(await this.#resolvePeriod(period, "Current")),
      flat: "1",
      // Real pages only (US-1155): Matomo folds low-traffic pages into "<path> - Others"
      // summary rows, which have no url and would otherwise top the list.
      filter_column: "url",
      filter_pattern: ".",
      filter_sort_column: "nb_hits",
      filter_sort_order: "desc",
      filter_limit: String(count),
    });

    return rows
      .filter(isPage)
      .slice(0, count)
      .map((row) => ({
        url: row.url!,
        pageViews: readInt(row, "nb_hits"),
        uniqueVisitors: row.nb_uniq_visitors === undefined || row.nb_uniq_visitors === null ? null : readInt(row, "nb_uniq_visitors"),
        bounceRate: parsePercent(row.bounce_rate),
      }));
  }

  /** Site-wide visits over time (US-1148): hourly for a single day, daily for longer periods. */
  async getSiteVisitsOverTime(period: AnalyticsPeriod): Promise<VisitsOverTime> {
    const now = await this.#clock.nowAsync();
    const today: PlainDate = { year: now.year, month: now.month, day: now.day };
    const { from, to } = periodDays(period, today);

    if (compareDates(from, to) === 0) {
      // One day: per hour. Labels are the hour ("00".."23") in the site's time zone;
      // Matomo leaves out hours without visits, and today's series stops at this hour.
      const rows = await this.#rows("VisitTime.getVisitInformationPerServerTime", {
        period: "day",
        date: formatDate(from),
        hideFutureHoursWhenToday: "1",
        filter_limit: "-1",
      });
      const byHour = new Map(rows.map((row) => [parseInt(String(row.label), 10), row]));
      const lastHour = compareDates(from, today) === 0 ? now.hour : 23;
      const points: VisitsPoint[] = [];
      for (let hour = 0; hour <= lastHour; hour++) {
        const row = byHour.get(hour);
        points.push({ start: { ...from, hour }, visits: row ? readInt(row, "nb_visits") : 0, pageViews: row ? readInt(row, "nb_actions") : 0 });
      }
      return { interval: "Hour", points };
    }

    // Several days: one VisitsSummary row per day, keyed by date ([] for a day without visits).
    const days = await this.#client.report<Record<string, unknown>>("VisitsSummary.get", {
      period: "day",
      date: `${formatDate(from)},${formatDate(to)}`,
    });
    return daily(from, to, days, (day) =>
      isObject(day) ? { visits: readInt(day, "nb_visits"), pageViews: readInt(day, "nb_actions") } : { visits: 0, pageViews: 0 }
    );
  }

  /** One page's visits over time (US-1148), always daily; the page is matched as in getPageAnalytics. */
  async getPageVisitsOverTime(url: string, period: AnalyticsPeriod): Promise<VisitsOverTime> {
    const path = toPath(url);
    const { from, to } = periodDays(period, await this.#clock.todayAsync());

    // As in getPageAnalytics: try each path form until one has data.
    const hasTraffic = (s: VisitsOverTime) => s.points.some((p) => p.visits > 0 || p.pageViews > 0);
    const series = await this.#pageDaily(path, from, to);
    for (const candidate of pathCandidates(path).slice(1)) {
      if (hasTraffic(series)) break;
      const other = await this.#pageDaily(candidate, from, to);
      if (hasTraffic(other)) return other;
    }
    return series;
  }

  async #pageDaily(path: string, from: PlainDate, to: PlainDate): Promise<VisitsOverTime> {
    // Keyed by date: [] for a day without the page, else a one-row array.
    const days = await this.#client.report<Record<string, unknown>>("Actions.getPageUrl", {
      period: "day",
      date: `${formatDate(from)},${formatDate(to)}`,
      pageUrl: path,
    });
    return daily(from, to, days, (day) => {
      const row = Array.isArray(day) ? (day as MatomoPageRow[]).find((r) => isObject(r) && "url" in r) : undefined;
      return row ? { visits: readInt(row, "nb_visits"), pageViews: readInt(row, "nb_hits") } : { visits: 0, pageViews: 0 };
    });
  }

  /** Site-wide traffic sources (US-1151): channels, and the top `top` websites and campaigns. */
  getSiteTrafficSources(period: AnalyticsPeriod, top = 5): Promise<TrafficSources> {
    return this.#trafficSources(period, null, top);
  }

  /** The traffic sources of the visits that landed on one page (US-1151); empty when there were none. */
  async getPageTrafficSources(url: string, period: AnalyticsPeriod, top = 5): Promise<TrafficSources> {
    // The entryPageUrl segment compares whole tracked URLs, host included, while pages are
    // matched by path (ADR-009) - so look up the URL Matomo tracked for this path first.
    const row = await this.#findPage(toPath(url), await this.#resolvePeriod(period, "Current"));
    if (!row?.url) return emptyTrafficSources();

    // Segment values are URL-encoded inside the segment definition (Matomo's segment syntax).
    return this.#trafficSources(period, "entryPageUrl==" + escapeDataString(row.url), top);
  }

  async #trafficSources(period: AnalyticsPeriod, segment: string | null, top: number): Promise<TrafficSources> {
    const matomoPeriod = await this.#resolvePeriod(period, "Current");
    const parameters = (limit: number) => ({ ...matomoPeriod, filter_limit: String(limit), ...(segment === null ? {} : { segment }) });

    // Matomo sorts each report by visits, most first.
    const [types, websites, campaigns] = await Promise.all([
      this.#rows("Referrers.getReferrerType", parameters(-1)),
      this.#rows("Referrers.getWebsites", parameters(top)),
      this.#rows("Referrers.getCampaigns", parameters(top)),
    ]);

    const byChannel = new Map<TrafficChannel, number>();
    for (const row of types) {
      const channel = toChannel(readInt(row, "referrer_type"));
      byChannel.set(channel, (byChannel.get(channel) ?? 0) + readInt(row, "nb_visits"));
    }
    const referrers = (rows: MatomoPageRow[]): ReferrerVisits[] => rows.map((row) => ({ name: String(row.label), visits: readInt(row, "nb_visits") }));

    return {
      channels: TRAFFIC_CHANNELS.filter((c) => c !== "Other" || byChannel.has(c)).map((channel) => ({ channel, visits: byChannel.get(channel) ?? 0 })),
      topWebsites: referrers(websites),
      topCampaigns: referrers(campaigns),
    };
  }

  /** Visitors in the last 30 minutes (US-698). Never cached. */
  async getLiveVisitorCount(): Promise<number> {
    // Success is a one-element array: [{"visits":42,"actions":165,"visitors":36,"visitsConverted":1}].
    const rows = await this.#rows("Live.getCounters", { lastMinutes: String(LIVE_WINDOW_MINUTES) });
    return rows.length === 0 || rows[0].visitors === undefined ? 0 : readInt(rows[0], "visitors");
  }

  /** Tries each path form in turn (see pathCandidates) until Matomo has a real page row for it. */
  async #findPage(path: string, matomoPeriod: { period: string; date: string }): Promise<MatomoPageRow | null> {
    for (const candidate of pathCandidates(path)) {
      const rows = await this.#rows("Actions.getPageUrl", { ...matomoPeriod, pageUrl: candidate });
      const row = rows.find(isPage);
      if (row) return row;
    }
    return null;
  }

  /** A report that answers with an array of rows; anything else is an error, as in .NET. */
  async #rows(method: string, parameters: Record<string, string>): Promise<MatomoPageRow[]> {
    const json = await this.#client.report(method, parameters);
    if (!Array.isArray(json)) throw new MatomoApiError(`Matomo API error: ${(json as { message?: string })?.message ?? "unexpected response"}`);
    return json as MatomoPageRow[];
  }

  /**
   * Matomo period/date for a window (US-1145): the current period uses Matomo's magic dates;
   * earlier windows, Last week and Last month (US-1381) need explicit dates, computed from today
   * in the site's time zone.
   */
  async #resolvePeriod(period: AnalyticsPeriod, window: PeriodWindow) {
    if (window === "Current" && !isCalendar(period)) return toMatomoPeriod(period);
    const today = await this.#clock.todayAsync();
    if (window === "Previous") return previousWindow(period, today);
    return isCalendar(period) ? calendarWindow(period, today) : toMatomoPeriod(period);
  }

  async #fetchSiteTimeZone(): Promise<string | null> {
    const site = await this.#client.report<Record<string, unknown>>("SitesManager.getSiteFromId");
    return typeof site.timezone === "string" ? site.timezone : null;
  }
}

/**
 * A date range preset as Matomo's period/date. Last 7/30 days are ranges with Matomo's "previousN"
 * magic date: the N days ending yesterday ("lastN" would include today, US-1144).
 */
export function toMatomoPeriod(period: AnalyticsPeriod): { period: string; date: string } {
  switch (period) {
    case "Today":
      return { period: "day", date: "today" };
    case "Yesterday":
      return { period: "day", date: "yesterday" };
    case "Last7Days":
      return { period: "range", date: "previous7" };
    case "Last30Days":
      return { period: "range", date: "previous30" };
    case "ThisMonth":
      return { period: "month", date: "today" };
    case "LastWeek":
    case "LastMonth":
      // They need the site's today (US-1381): the provider resolves them with calendarWindow.
      throw new Error(`${period} needs the site's today: use calendarWindow.`);
  }
}

/** Matomo's referrer_type ids (Referrers plugin); newer types (e.g. AI assistants) count as Other. */
function toChannel(referrerType: number): TrafficChannel {
  switch (referrerType) {
    case 1:
      return "Direct";
    case 2:
      return "Search";
    case 3:
      return "Websites";
    case 6:
      return "Campaigns";
    case 7:
      return "Social";
    default:
      return "Other";
  }
}

/** One point per day from..to, read from Matomo's {"yyyy-MM-dd": ...} object; missing days are zeros. */
function daily(from: PlainDate, to: PlainDate, byDate: Record<string, unknown>, read: (day: unknown) => { visits: number; pageViews: number }): VisitsOverTime {
  const points: VisitsPoint[] = [];
  for (let day = from; compareDates(day, to) <= 0; day = addDays(day, 1)) {
    const key = formatDate(day);
    const { visits, pageViews } = isObject(byDate) && key in byDate ? read(byDate[key]) : { visits: 0, pageViews: 0 };
    points.push({ start: { ...day, hour: 0 }, visits, pageViews });
  }
  return { interval: "Day", points };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** .NET's Uri.EscapeDataString (RFC 3986): encodeURIComponent, plus the !'()* it leaves alone. */
export function escapeDataString(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

/** Rounds as .NET's Math.Round(value, digits) does: a midpoint goes to the even digit (6.25 -> 6.2). */
export function roundHalfEven(value: number, digits: number): number {
  const scale = 10 ** digits;
  const scaled = value * scale;
  const floor = Math.floor(scaled);
  const diff = scaled - floor;
  if (Math.abs(diff - 0.5) < 1e-9) return (floor % 2 === 0 ? floor : floor + 1) / scale;
  return Math.round(scaled) / scale;
}
