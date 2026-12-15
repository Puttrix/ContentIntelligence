// Shared by the dashboard and the page Insights panel (US-671).
// Plain "lit": the Umbraco build aliases this to Umbraco's own Lit.
import { LitElement, css, html, type TemplateResult } from "lit";

export type LoadState = "loading" | "loaded" | "error";

/** Last week and Last month are the previous calendar week (Monday-Sunday) and month (US-1381). */
export type AnalyticsPeriod = "Today" | "Yesterday" | "Last7Days" | "Last30Days" | "LastWeek" | "ThisMonth" | "LastMonth";

/** A preset, or "Custom" for a range of days picked with two dates (US-1211, ADR-012). */
export type PeriodChoice = AnalyticsPeriod | "Custom";

/** A custom range: calendar days as yyyy-mm-dd, both inclusive, in the analytics site's time zone. */
export interface CustomRange {
  from: string;
  to: string;
}

export const PERIOD_OPTIONS: { value: PeriodChoice; label: string }[] = [
  { value: "Today", label: "Today" },
  { value: "Yesterday", label: "Yesterday" },
  { value: "Last7Days", label: "Last 7 days" },
  { value: "Last30Days", label: "Last 30 days" },
  { value: "LastWeek", label: "Last week" },
  { value: "ThisMonth", label: "This month" },
  { value: "LastMonth", label: "Last month" },
  { value: "Custom", label: "Custom range" },
];

/** The longest custom range the API accepts (ADR-012). */
export const MAX_CUSTOM_DAYS = 366;

/** yyyy-mm-dd for the browser's local calendar day. */
export function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(day: string, days: number): string {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + days);
  return isoDay(d);
}

/** What "Custom range" starts with: the 30 days ending yesterday, like the default preset. */
export function defaultCustomRange(today = isoDay(new Date())): CustomRange {
  return { from: addDays(today, -30), to: addDays(today, -1) };
}

/** How many days a range covers, both ends included. */
export function rangeDays(range: CustomRange): number {
  return Math.round((Date.parse(`${range.to}T12:00:00Z`) - Date.parse(`${range.from}T12:00:00Z`)) / 86_400_000) + 1;
}

/** Why a range can't be asked for, or "" when it can (the API checks the same, US-1211). */
export function rangeError(range: CustomRange, today = isoDay(new Date())): string {
  if (!range.from || !range.to) return "Choose a start and an end date.";
  if (range.from > range.to) return "The start date is after the end date.";
  if (range.to > today) return "The end date is in the future.";
  if (rangeDays(range) > MAX_CUSTOM_DAYS) return `A custom range covers at most ${MAX_CUSTOM_DAYS} days.`;
  return "";
}

/** The query string for the period: `period=Last30Days`, or `from=…&to=…` for a custom range. */
export function periodQuery(period: PeriodChoice, range: CustomRange): string {
  return period === "Custom" ? `from=${range.from}&to=${range.to}` : `period=${period}`;
}

/**
 * The period picker shared by the dashboard and the Insights panel: the presets plus "Custom range"
 * with two dates (US-1211). The element owns the state and decides when to fetch.
 */
export function renderPeriodPicker(
  period: PeriodChoice,
  range: CustomRange,
  onPeriod: (period: PeriodChoice) => void,
  onRange: (range: CustomRange) => void
): TemplateResult {
  const today = isoDay(new Date());
  const error = period === "Custom" ? rangeError(range, today) : "";
  const note = periodNote(period);
  return html`
    <div class="toolbar">
      <select aria-label="Period" .value=${period} @change=${(e: Event) => onPeriod((e.target as HTMLSelectElement).value as PeriodChoice)}>
        ${PERIOD_OPTIONS.map((o) => html`<option value=${o.value} ?selected=${o.value === period}>${o.label}</option>`)}
      </select>
      ${period === "Custom"
        ? html`<span class="range">
            <input type="date" aria-label="From" class="range-from" .value=${range.from} max=${today}
              @change=${(e: Event) => onRange({ ...range, from: (e.target as HTMLInputElement).value })} />
            <span aria-hidden="true">–</span>
            <input type="date" aria-label="To" class="range-to" .value=${range.to} max=${today}
              @change=${(e: Event) => onRange({ ...range, to: (e.target as HTMLInputElement).value })} />
          </span>`
        : ""}
      ${error
        ? html`<span class="error range-error" role="alert">${error}</span>`
        : note
        ? html`<span class="muted period-note">${note}</span>`
        : ""}
    </div>
  `;
}

/**
 * The period both elements open on: Last month (US-1381, Putte 2026-12-14; it was Last 30 days,
 * US-1176). A whole calendar month, which Matomo reports with unique visitors on a self-hosted
 * Matomo (US-1380), compared with the whole month before.
 */
export const DEFAULT_PERIOD: AnalyticsPeriod = "LastMonth";

export const TODAY_LAG_NOTE = "Matomo processes today's figures periodically, so they can lag behind the live count.";

/** What the period picker explains under itself, if anything (US-1144: rolling periods end yesterday). */
export function periodNote(period: PeriodChoice): string {
  switch (period) {
    case "Custom":
      return "Days in the analytics site's time zone.";
    case "Today":
      return TODAY_LAG_NOTE;
    case "Last7Days":
    case "Last30Days":
      return "Up to and including yesterday.";
    case "LastWeek":
      return "Monday to Sunday.";
    default:
      return "";
  }
}

/**
 * What the trend badges compare with (US-1145; Today/This month: same span earlier, Putte 2026-11-04;
 * a custom range: the same number of days directly before it, US-1211).
 */
export function comparisonNote(period: PeriodChoice, range?: CustomRange): string {
  switch (period) {
    case "Custom": {
      const days = range ? rangeDays(range) : 0;
      return days === 1 ? "Trends compare with the day before." : `Trends compare with the ${days} days before.`;
    }
    case "Today":
      return "Trends compare with the same weekday last week (a full day, so today catches up as the day goes on).";
    case "Yesterday":
      return "Trends compare with the day before.";
    case "Last7Days":
      return "Trends compare with the 7 days before.";
    case "Last30Days":
      return "Trends compare with the 30 days before.";
    case "ThisMonth":
      return "Trends compare with the same days last month.";
    case "LastWeek":
      return "Trends compare with the week before.";
    case "LastMonth":
      return "Trends compare with the month before.";
  }
}

/** count/duration: change in %, higher is better. rate (bounce/exit %): change in percentage points, lower is better. */
export type StatKind = "count" | "duration" | "rate";

export interface Stat {
  label: string;
  /** null: the analytics tool has no figure for this period (US-1154), shown as "n/a". */
  value: number | null;
  previous: number | null | undefined;
  kind: StatKind;
  /** Tooltip for "n/a". */
  missing?: string;
  /** A count where less is better, e.g. searches that found nothing (US-1219); rates are always so. */
  lowerIsBetter?: boolean;
}

/** Why unique visitors can be "n/a" (US-1154); the tooltip on the card and the top-pages cell. */
export const NO_UNIQUE_VISITORS = "Matomo doesn't calculate unique visitors for this period.";

export function renderNotAvailable(reason: string): TemplateResult {
  return html`<span class="na" title=${reason}>n/a</span>`;
}

function formatValue(value: number, kind: StatKind): string {
  return kind === "rate" ? `${value.toFixed(1)}%` : kind === "duration" ? formatDuration(value) : value.toLocaleString();
}

/** ▲/▼ change against the comparable earlier window (US-1145); nothing when there is no comparison. */
export function trendBadge(stat: Stat): TemplateResult | string {
  const { value, previous, kind } = stat;
  if (value === null || previous === undefined || previous === null) return "";
  const was = `Before: ${formatValue(previous, kind)}`;
  if (kind !== "rate" && previous === 0)
    return html`<span class="trend flat" title=${was}>\u2013</span>`;

  const change = kind === "rate" ? value - previous : ((value - previous) / previous) * 100;
  const rounded = Math.abs(change) < 10 ? Math.round(Math.abs(change) * 10) / 10 : Math.round(Math.abs(change));
  if (rounded === 0) return html`<span class="trend flat" title=${was}>\u00b10${kind === "rate" ? " pp" : "%"}</span>`;

  const up = change > 0;
  const good = kind === "rate" || stat.lowerIsBetter ? !up : up;
  const amount = `${rounded}${kind === "rate" ? " pp" : "%"}`;
  return html`<span class="trend ${good ? "good" : "bad"}" title=${was}
    aria-label="${up ? "up" : "down"} ${amount}">${up ? "\u25b2" : "\u25bc"} ${amount}</span>`;
}

export function renderStats(stats: Stat[]): TemplateResult {
  return html`
    <div class="stats">
      ${stats.map(
        (s) => html`
          <div class="stat">
            <span class="value">${s.value === null ? renderNotAvailable(s.missing ?? "No figure for this period.") : formatValue(s.value, s.kind)}</span>
            <span class="label">${s.label}</span>
            ${trendBadge(s)}
          </div>
        `
      )}
    </div>
  `;
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

/**
 * Base for elements that call a CMS adapter's Content Intelligence API
 * (ContentIntelligenceApiControllerBase, ADR-007) under `api-base`.
 */
export class ContentIntelligenceApiElement extends LitElement {
  static properties = {
    apiBase: { type: String, attribute: "api-base" },
    _setupProblems: { state: true },
    _setupWarnings: { state: true },
  };

  /** Route prefix of the CMS adapter's API, e.g. "/umbraco/api/content-intelligence". */
  declare apiBase: string;

  /** The settings to fix when analytics is not configured (US-1222); empty when configured or unknown. */
  declare _setupProblems: string[];

  /** Setup that works but is unwise (US-1231), such as a Matomo token that can change settings. */
  declare _setupWarnings: string[];

  constructor() {
    super();
    this.apiBase = "";
    this._setupProblems = [];
    this._setupWarnings = [];
  }

  /**
   * Asks the API whether analytics is set up (US-1222). Runs alongside the data requests, which
   * would each fail with "not configured", so the element can show one setup message instead.
   * A failed or missing endpoint (an older server) changes nothing.
   */
  protected async checkSetup() {
    try {
      const res = await this.apiGet("/setup");
      if (!res.ok) return;
      const setup = (await res.json()) as { configured: boolean; problems?: string[]; warnings?: string[] };
      this._setupProblems = setup.configured ? [] : setup.problems?.length ? setup.problems : ["Unknown setup problem."];
      this._setupWarnings = setup.configured ? setup.warnings ?? [] : [];
    } catch {
      // Unknown: the sections show their own errors as before.
    }
  }

  /**
   * Extra request options for every API call. Default: none, so cookie-authenticated
   * hosts (Optimizely, CmsEdit policy) work as-is. The Umbraco entry overrides this
   * to send the backoffice bearer token (US-1114).
   */
  protected async requestInit(): Promise<RequestInit> {
    return {};
  }

  protected async apiGet(path: string, init: RequestInit = {}) {
    const extra = await this.requestInit();
    return fetch(`${this.apiBase}${path}`, { ...extra, ...init, headers: { ...extra.headers, ...init.headers } });
  }

  /** Requests still under way, by key; a settled request is removed. */
  #inFlight = new Map<string, AbortController>();
  /** A disconnect cut requests off, so they are fetched again on reconnect (US-1357). */
  #interrupted = false;

  /**
   * {@link apiGet}, cancelling the previous request with the same `key` (one per section). Over
   * HTTP/1.1 a browser opens only a few connections per host, so requests for a period the editor has
   * already left (slow the first time in Matomo) would otherwise make the new period's requests queue.
   * A cancelled request never settles (US-1357): it was replaced, or the element was removed, so
   * its AbortError must not reach a section as "Could not load".
   */
  protected async apiGetLatest(key: string, path: string, init: RequestInit = {}): Promise<Response> {
    this.#inFlight.get(key)?.abort();
    const controller = new AbortController();
    this.#inFlight.set(key, controller);
    const never = () => new Promise<never>(() => {});
    let res: Response;
    try {
      res = await this.apiGet(path, { ...init, signal: controller.signal });
    } catch (e) {
      if (controller.signal.aborted) return never();
      throw e;
    } finally {
      if (this.#inFlight.get(key) === controller) this.#inFlight.delete(key);
    }
    // The body can still be cut off while it's read.
    const json = res.json.bind(res);
    res.json = () => json().catch((e: unknown) => (controller.signal.aborted ? never() : Promise.reject(e)));
    return res;
  }

  /**
   * Called on reconnect when the last disconnect cancelled requests (US-1357): their sections are
   * still waiting, so fetch them again. Nothing by default.
   */
  protected refetchAfterReconnect(): void {}

  connectedCallback() {
    super.connectedCallback();
    if (this.#interrupted) {
      this.#interrupted = false;
      this.refetchAfterReconnect();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#interrupted = this.#inFlight.size > 0;
    for (const controller of this.#inFlight.values()) controller.abort();
    this.#inFlight.clear();
  }
}

/**
 * One message instead of a dashboard full of errors when the analytics settings are missing or
 * invalid (US-1222). Names the settings to fix (keys only, never values) and shows the minimal setup.
 */
export function renderNotConfigured(problems: string[]): TemplateResult {
  return html`
    <section class="not-configured" role="alert">
      <h2>Matomo is not configured</h2>
      <p>Content Intelligence needs your Matomo address, the site's ID in Matomo and a read-only API token.
        A developer adds them to the site's settings (appsettings.json, or environment variables for the token) and restarts the site.</p>
      <p>To fix:</p>
      <ul>${problems.map((p) => html`<li><code>${p}</code></li>`)}</ul>
      <pre>"ContentIntelligence": {
  "Matomo": {
    "BaseUrl": "https://your-matomo-instance",
    "SiteId": 1,
    "ApiToken": "a-read-only-api-token"
  }
}</pre>
    </section>
  `;
}

/**
 * A notice about setup that works but is unwise (US-1231), e.g. a Matomo token with admin access.
 * Doesn't block anything; the text comes from the server and never contains the token.
 */
export function renderSetupWarnings(warnings: string[]): TemplateResult | string {
  if (!warnings.length) return "";
  return html`
    <section class="setup-warning" role="status">
      ${warnings.map((w) => html`<p>${w}</p>`)}
      <p class="muted">A developer can create a token for a Matomo user with view access and replace it in the site's settings.</p>
    </section>
  `;
}

/** Stat cards, period picker and status text, in the backoffice's (UUI) colours where available. */
export const baseStyles = css`
  :host {
    display: block;
    padding: var(--uui-size-layout-1, 24px);
  }

  .stats {
    display: flex;
    gap: 24px;
    flex-wrap: wrap;
  }

  .stat {
    background: var(--uui-color-surface, #fff);
    border: 1px solid var(--uui-color-border, #e0e0e0);
    border-radius: 6px;
    padding: 20px 28px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 140px;
  }

  .value {
    font-size: 2rem;
    font-weight: 700;
    line-height: 1;
    color: var(--uui-color-text, #1a1a1a);
  }

  .label {
    font-size: 0.8rem;
    color: var(--uui-color-text-alt, #6f6f72);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .trend {
    font-size: 0.8rem;
    font-weight: 600;
  }

  .trend.good {
    color: var(--uui-color-positive-standalone, #1d7b4d);
  }

  .trend.bad {
    color: var(--uui-color-danger-standalone, #b81c41);
  }

  .trend.flat {
    color: var(--uui-color-text-alt, #6f6f72);
  }

  .compare-note {
    font-size: 0.85rem;
    margin: 0 0 12px;
  }

  .na {
    color: var(--uui-color-text-alt, #6f6f72);
    cursor: help;
  }

  .muted {
    color: var(--uui-color-text-alt, #6f6f72);
  }

  .error {
    color: var(--uui-color-danger, #d42054);
  }

  .toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 16px;
  }

  .period-note,
  .range-error {
    font-size: 0.85rem;
  }

  .range {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  input[type="date"] {
    font: inherit;
    padding: 5px 8px;
    border-radius: 4px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    background: var(--uui-color-surface, #fff);
    color: var(--uui-color-text, #1a1a1a);
  }

  select {
    font: inherit;
    padding: 6px 10px;
    border-radius: 4px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    background: var(--uui-color-surface, #fff);
    color: var(--uui-color-text, #1a1a1a);
  }

  button {
    font: inherit;
    padding: 6px 14px;
    border-radius: 4px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    background: var(--uui-color-surface, #fff);
    color: var(--uui-color-text, #1a1a1a);
    cursor: pointer;
  }

  button:disabled {
    cursor: default;
    opacity: 0.6;
  }

  .not-configured {
    background: var(--uui-color-surface, #fff);
    border: 1px solid var(--uui-color-warning, #f0ac00);
    border-left-width: 4px;
    border-radius: 6px;
    padding: 16px 20px;
    max-width: 720px;
  }

  .setup-warning {
    background: var(--uui-color-surface, #fff);
    border: 1px solid var(--uui-color-warning, #f0ac00);
    border-left-width: 4px;
    border-radius: 6px;
    padding: 4px 16px;
    margin: 0 0 16px;
    max-width: 720px;
  }

  .not-configured h2 {
    margin-top: 0;
  }

  .not-configured pre {
    background: var(--uui-color-background, #f3f3f5);
    padding: 12px;
    border-radius: 4px;
    font-size: 0.85rem;
    overflow-x: auto;
  }
`;

/**
 * The error for a failed API response (US-1382). When Matomo ran out of time building a report the
 * API says so with code "matomoTimeLimit", and its message (what to try) is shown; anything else
 * keeps `fallback`, by default "HTTP <status>".
 */
export async function responseError(res: Response, fallback = `HTTP ${res.status}`): Promise<Error> {
  if (res.status === 503) {
    try {
      const body = (await res.json()) as { code?: string; detail?: string } | null;
      if (body?.code === "matomoTimeLimit" && body.detail) return new Error(body.detail);
    } catch {
      // Not JSON: the fallback.
    }
  }
  return new Error(fallback);
}
