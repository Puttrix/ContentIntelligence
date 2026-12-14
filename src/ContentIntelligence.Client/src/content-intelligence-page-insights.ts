import { html, css, type PropertyValues } from "lit";
import {
  type AnalyticsPeriod,
  type CustomRange,
  type LoadState,
  type PeriodChoice,
  ContentIntelligenceApiElement,
  DEFAULT_PERIOD,
  defaultCustomRange,
  periodQuery,
  rangeDays,
  rangeError,
  renderPeriodPicker,
  baseStyles,
  comparisonNote,
  renderStats,
  type Stat,
  renderNotConfigured,
} from "./shared.js";
import type { VisitsOverTime } from "./visits-chart.js";
import type { TrafficSources } from "./sources.js";
import type { GoalsResponse } from "./goals.js";
import type { EventsResponse } from "./events.js";
import type { PageFlowResponse } from "./page-flow.js";
import type { AudienceResponse } from "./audience.js";
import { type PageStatus, renderStatusBadge, statusStyles } from "./status.js";

interface PageAnalytics {
  url: string;
  hasData: boolean;
  pageViews: number;
  visits: number;
  bounceRate: number;
  avgTimeOnPageSeconds: number;
  exitRate: number;
  /** The comparable earlier window (US-1145); null when it had no data or couldn't be fetched. */
  previous?: Omit<PageAnalytics, "url" | "hasData" | "previous" | "status"> | null;
  /** How the page is doing, with reasons (US-1214); absent from APIs that don't judge pages yet. */
  status?: PageStatus;
}

/** Per-page figures are daily only (per-hour would need slow Matomo segments), so single days get no chart (US-1148). */
const CHART_PERIODS: AnalyticsPeriod[] = ["Last7Days", "Last30Days", "ThisMonth"];

/**
 * CMS-neutral Insights panel for one page (US-671, US-1136). Shows the page's
 * analytics from `{api-base}/page`, matched by URL (ADR-009), and its daily visits
 * from `{api-base}/visits-over-time` for multi-day periods (US-1148), and where the visits
 * that started on it came from, `{api-base}/sources` (US-1151). Its status and the reasons
 * for it lead the panel (US-1215). With several sites (US-1213, ADR-012) the CMS entry sets `site`
 * (the key, sent with every request) and `site-name`. The CMS entry
 * point sets `page-url`: undefined while it is still being resolved, "" when
 * the content has no public URL yet.
 */
export class ContentIntelligencePageInsightsElement extends ContentIntelligenceApiElement {
  static properties = {
    ...ContentIntelligenceApiElement.properties,
    pageUrl: { type: String, attribute: "page-url" },
    site: { type: String },
    siteName: { type: String, attribute: "site-name" },
    _period: { state: true },
    _range: { state: true },
    _loadState: { state: true },
    _page: { state: true },
    _errorMessage: { state: true },
    _visits: { state: true },
    _visitsLoading: { state: true },
    _visitsError: { state: true },
    _sources: { state: true },
    _sourcesLoading: { state: true },
    _sourcesError: { state: true },
    _goals: { state: true },
    _goalsLoading: { state: true },
    _goalsError: { state: true },
    _events: { state: true },
    _eventsLoading: { state: true },
    _eventsError: { state: true },
    _audience: { state: true },
    _audienceLoading: { state: true },
    _audienceError: { state: true },
    _flowRequested: { state: true },
    _flow: { state: true },
    _flowLoading: { state: true },
    _flowError: { state: true },
  };

  declare pageUrl: string | undefined;
  /** The analytics site's key (ADR-012); unset for the default site. */
  declare site: string | undefined;
  declare siteName: string | undefined;
  declare _period: PeriodChoice;
  declare _range: CustomRange;
  declare _loadState: LoadState;
  declare _page: PageAnalytics | null;
  declare _errorMessage: string;
  declare _visits: VisitsOverTime | null;
  declare _visitsLoading: boolean;
  declare _visitsError: string;
  declare _sources: TrafficSources | null;
  declare _sourcesLoading: boolean;
  declare _sourcesError: string;
  declare _goals: GoalsResponse | null;
  declare _goalsLoading: boolean;
  declare _goalsError: string;
  declare _events: EventsResponse | null;
  declare _eventsLoading: boolean;
  declare _eventsError: string;
  declare _audience: AudienceResponse | null;
  declare _audienceLoading: boolean;
  declare _audienceError: string;
  declare _flowRequested: boolean;
  declare _flow: PageFlowResponse | null;
  declare _flowLoading: boolean;
  declare _flowError: string;

  /** Guards against a slow response for an earlier page or period overwriting a newer one. */
  #request = 0;
  #visitsRequest = 0;
  #sourcesRequest = 0;

  constructor() {
    super();
    this.pageUrl = undefined;
    this.site = undefined;
    this.siteName = undefined;
    this._period = DEFAULT_PERIOD;
    this._range = defaultCustomRange();
    this._loadState = "loading";
    this._page = null;
    this._errorMessage = "";
    this._visits = null;
    this._visitsLoading = false;
    this._visitsError = "";
    this._sources = null;
    this._sourcesLoading = false;
    this._sourcesError = "";
    this._goals = null;
    this._goalsLoading = false;
    this._goalsError = "";
    this._events = null;
    this._eventsLoading = false;
    this._eventsError = "";
    this._audience = null;
    this._audienceLoading = false;
    this._audienceError = "";
    this._flowRequested = false;
    this._flow = null;
    this._flowLoading = false;
    this._flowError = "";
  }

  static styles = [
    baseStyles,
    statusStyles,
    css`
      h3 {
        margin: 24px 0 8px;
        font-size: 1rem;
      }

      .page-url {
        margin: 0 0 16px;
        word-break: break-all;
      }

      .site-name {
        margin: -12px 0 16px;
        font-size: 0.85rem;
      }

      .page-status {
        margin: 0 0 16px;
      }
    `,
  ];

  protected updated(changed: PropertyValues<this>) {
    if (changed.has("apiBase")) this.checkSetup();
    if (changed.has("pageUrl") || changed.has("site") || changed.has("_period") || changed.has("_range") || changed.has("apiBase")) {
      // An invalid custom range fetches nothing; the picker says why.
      if (this._period === "Custom" && rangeError(this._range)) return;
      this.#fetchFigures();
      // The page flow is on demand (slow in Matomo): another page starts without it; the same
      // page in another period refetches it if the editor asked for it.
      if (changed.has("pageUrl")) {
        this.#flowRequest++;
        this._flowRequested = false;
        this._flow = null;
        this._flowError = "";
        this._flowLoading = false;
      } else if (this._flowRequested) this.#fetchFlow();
    }
  }

  #fetchFigures() {
    this.#fetchPage();
    this.#fetchVisits();
    this.#fetchSources();
    this.#fetchGoals();
    this.#fetchEvents();
    this.#fetchAudience();
  }

  /** The figures (and the page flow, if asked for) again after a disconnect cancelled them (US-1357). */
  protected refetchAfterReconnect() {
    if (this._period === "Custom" && rangeError(this._range)) return;
    this.#fetchFigures();
    if (this._flowRequested) this.#fetchFlow();
  }

  /** The query for the chosen period (US-1211): a preset, or the custom range's dates. */
  get #query() {
    return periodQuery(this._period, this._range) + (this.site ? `&site=${encodeURIComponent(this.site)}` : "");
  }

  /** Per-page figures are daily only, so a single day (a preset or a one-day range) gets no chart (US-1148). */
  get #chartable() {
    return this._period === "Custom" ? rangeDays(this._range) > 1 : CHART_PERIODS.includes(this._period);
  }

  async #fetchPage() {
    const request = ++this.#request;
    if (!this.pageUrl) return;
    this._loadState = "loading";
    try {
      const res = await this.apiGetLatest("page", `/page?url=${encodeURIComponent(this.pageUrl)}&${this.#query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const page = (await res.json()) as PageAnalytics;
      if (request !== this.#request) return;
      this._page = page;
      this._loadState = "loaded";
    } catch (e) {
      if (request !== this.#request) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error";
      this._loadState = "error";
    }
  }

  async #fetchVisits() {
    const request = ++this.#visitsRequest;
    this._visitsError = "";
    if (!this.pageUrl || !this.#chartable) {
      this._visits = null;
      return;
    }
    this._visitsLoading = true;
    try {
      const res = await this.apiGetLatest("visits-over-time", `/visits-over-time?url=${encodeURIComponent(this.pageUrl)}&${this.#query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const visits = (await res.json()) as VisitsOverTime;
      if (request !== this.#visitsRequest) return;
      this._visits = visits;
    } catch (e) {
      if (request !== this.#visitsRequest) return;
      this._visitsError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      if (request === this.#visitsRequest) this._visitsLoading = false;
    }
  }

  /** Segmented by entry page in Matomo, so a page's first request can take several seconds (cached afterwards). */
  async #fetchSources() {
    const request = ++this.#sourcesRequest;
    this._sourcesError = "";
    if (!this.pageUrl) {
      this._sources = null;
      return;
    }
    this._sourcesLoading = true;
    try {
      const res = await this.apiGetLatest("sources", `/sources?url=${encodeURIComponent(this.pageUrl)}&${this.#query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const sources = (await res.json()) as TrafficSources;
      if (request !== this.#sourcesRequest) return;
      this._sources = sources;
    } catch (e) {
      if (request !== this.#sourcesRequest) return;
      this._sourcesError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      if (request === this.#sourcesRequest) this._sourcesLoading = false;
    }
  }

  #goalsRequest = 0;

  /** Segmented by the page in Matomo (pageUrl==), so a page's first request can take a while (cached afterwards). */
  async #fetchGoals() {
    const request = ++this.#goalsRequest;
    this._goalsError = "";
    if (!this.pageUrl) {
      this._goals = null;
      return;
    }
    this._goalsLoading = true;
    try {
      const res = await this.apiGetLatest("goals", `/goals?url=${encodeURIComponent(this.pageUrl)}&${this.#query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const goals = (await res.json()) as GoalsResponse;
      if (request !== this.#goalsRequest) return;
      this._goals = goals;
    } catch (e) {
      if (request !== this.#goalsRequest) return;
      this._goalsError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      if (request === this.#goalsRequest) this._goalsLoading = false;
    }
  }

  #renderGoals() {
    const heading = html`<h3>Goals</h3>`;
    if (this._goalsError) return html`${heading}<p class="error">Could not load goals: ${this._goalsError}</p>`;
    if (!this._goals)
      return html`${heading}<p class="muted goals-loading">Loading goals&hellip; the first time for a page can take up to a minute while Matomo processes it.</p>`;
    return html`${heading}<content-intelligence-goals page .goals=${this._goals} ?loading=${this._goalsLoading}></content-intelligence-goals>`;
  }

  #eventsRequest = 0;

  /** Segmented by the page in Matomo (eventUrl==): only the events sent from it, the first time slower (cached afterwards). */
  async #fetchEvents() {
    const request = ++this.#eventsRequest;
    this._eventsError = "";
    if (!this.pageUrl) {
      this._events = null;
      return;
    }
    this._eventsLoading = true;
    try {
      const res = await this.apiGetLatest("events", `/events?url=${encodeURIComponent(this.pageUrl)}&${this.#query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const events = (await res.json()) as EventsResponse;
      if (request !== this.#eventsRequest) return;
      this._events = events;
    } catch (e) {
      if (request !== this.#eventsRequest) return;
      this._eventsError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      if (request === this.#eventsRequest) this._eventsLoading = false;
    }
  }

  #renderEvents() {
    const heading = html`<h3>Events</h3>`;
    if (this._eventsError) return html`${heading}<p class="error">Could not load events: ${this._eventsError}</p>`;
    if (!this._events)
      return html`${heading}<p class="muted events-loading">Loading events&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
    return html`${heading}<content-intelligence-events page .events=${this._events} ?loading=${this._eventsLoading}></content-intelligence-events>`;
  }

  #audienceRequest = 0;

  /** Segmented by the page in Matomo (pageUrl==), like goals: the first time slower (cached afterwards). */
  async #fetchAudience() {
    const request = ++this.#audienceRequest;
    this._audienceError = "";
    if (!this.pageUrl) {
      this._audience = null;
      return;
    }
    this._audienceLoading = true;
    try {
      const res = await this.apiGetLatest("audience", `/audience?url=${encodeURIComponent(this.pageUrl)}&${this.#query}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const audience = (await res.json()) as AudienceResponse;
      if (request !== this.#audienceRequest) return;
      this._audience = audience;
    } catch (e) {
      if (request !== this.#audienceRequest) return;
      this._audienceError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      if (request === this.#audienceRequest) this._audienceLoading = false;
    }
  }

  #renderAudience() {
    const heading = html`<h3>Devices and locations</h3>`;
    if (this._audienceError) return html`${heading}<p class="error">Could not load devices and locations: ${this._audienceError}</p>`;
    if (!this._audience)
      return html`${heading}<p class="muted audience-loading">Loading devices and locations&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
    return html`${heading}<content-intelligence-audience page .audience=${this._audience} ?loading=${this._audienceLoading}></content-intelligence-audience>`;
  }

  #flowRequest = 0;

  /** Matomo Transitions reads raw visit data on every call: ~20 s for 30 days of a busy site (cached afterwards). */
  async #fetchFlow() {
    const request = ++this.#flowRequest;
    this._flowRequested = true;
    this._flowError = "";
    if (!this.pageUrl) return;
    this._flowLoading = true;
    try {
      const res = await this.apiGetLatest("page-flow", `/page-flow?url=${encodeURIComponent(this.pageUrl)}&${this.#query}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(body?.detail ?? `HTTP ${res.status}`);
      }
      const flow = (await res.json()) as PageFlowResponse;
      if (request !== this.#flowRequest) return;
      this._flow = flow;
    } catch (e) {
      if (request !== this.#flowRequest) return;
      this._flowError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      if (request === this.#flowRequest) this._flowLoading = false;
    }
  }

  #renderFlow() {
    const heading = html`<h3>Page flow</h3>`;
    if (!this._flowRequested)
      return html`${heading}
        <p class="muted flow-intro">Where visitors came from and went next. Matomo works this out from raw visit data, which can take up to half a minute for a long period.</p>
        <button class="show-flow" @click=${() => this.#fetchFlow()}>Show page flow</button>`;
    if (this._flowError) return html`${heading}<p class="error flow-error">Could not load the page flow: ${this._flowError}</p>`;
    if (!this._flow) return html`${heading}<p class="muted flow-loading">Loading the page flow&hellip; this can take up to half a minute.</p>`;
    return html`${heading}<content-intelligence-page-flow .flow=${this._flow} ?loading=${this._flowLoading}></content-intelligence-page-flow>`;
  }

  #renderSources() {
    const heading = html`<h3>Where visitors came from</h3>`;
    if (this._sourcesError) return html`${heading}<p class="error">Could not load traffic sources: ${this._sourcesError}</p>`;
    if (!this._sources) return html`${heading}<p class="muted sources-loading">Loading traffic sources&hellip; the first time for a page can take a few seconds.</p>`;
    return html`${heading}
      <content-intelligence-sources entry-page .sources=${this._sources} ?loading=${this._sourcesLoading}></content-intelligence-sources>`;
  }

  #renderVisits() {
    if (!this.#chartable) return "";
    if (this._visitsError) return html`<p class="error">Could not load visits over time: ${this._visitsError}</p>`;
    if (!this._visits) return html`<p class="muted">Loading visits over time&hellip;</p>`;
    return html`<h3>Visits per day</h3>
      <content-intelligence-visits-chart .series=${this._visits} ?loading=${this._visitsLoading}></content-intelligence-visits-chart>`;
  }

  /** The badge with every reason visible, no click needed; NotEnoughData is shown as such, never as healthy. */
  #renderStatus(status: PageStatus | undefined) {
    if (!status) return "";
    return html`
      <div class="page-status">
        ${renderStatusBadge(status.level)}
        <ul class="status-reasons">
          ${status.reasons.map((r) => html`<li data-code=${r.code}>${r.text}</li>`)}
        </ul>
      </div>
    `;
  }

  #stats(p: PageAnalytics): Stat[] {
    const was = p.previous ?? undefined;
    return [
      { label: "Page views", value: p.pageViews, previous: was?.pageViews, kind: "count" },
      { label: "Visits", value: p.visits, previous: was?.visits, kind: "count" },
      { label: "Bounce rate", value: p.bounceRate, previous: was?.bounceRate, kind: "rate" },
      { label: "Avg. time on page", value: p.avgTimeOnPageSeconds, previous: was?.avgTimeOnPageSeconds, kind: "duration" },
      { label: "Exit rate", value: p.exitRate, previous: was?.exitRate, kind: "rate" },
    ];
  }

  #renderPerformance() {
    if (this.pageUrl === undefined) return html`<p class="muted">Loading page&hellip;</p>`;
    if (this.pageUrl === "") return html`<p class="muted no-url">Publish this page to see its analytics.</p>`;
    return html`
      <p class="muted page-url">${this.pageUrl}</p>
      ${this.siteName ? html`<p class="muted site-name">Site: ${this.siteName}</p>` : ""}
      ${renderPeriodPicker(this._period, this._range, (p) => (this._period = p), (r) => (this._range = r))}
      ${this._loadState === "loading"
        ? html`<p class="muted">Loading analytics&hellip;</p>`
        : this._loadState === "error"
        ? html`<p class="error">Could not load analytics: ${this._errorMessage}</p>`
        : !this._page!.hasData
        ? html`${this.#renderStatus(this._page!.status)}<p class="muted no-data">No analytics for this page in this period.</p>`
        : html`
            ${this.#renderStatus(this._page!.status)}
            ${this._page!.previous ? html`<p class="muted compare-note">${comparisonNote(this._period, this._range)}</p>` : ""}
            ${renderStats(this.#stats(this._page!))}
            ${this.#renderVisits()}
            ${this.#renderSources()}
            ${this.#renderGoals()}
            ${this.#renderEvents()}
            ${this.#renderAudience()}
            ${this.#renderFlow()}
          `}
    `;
  }

  /** Performance only: the SEO, Accessibility and AI tabs return if and when those features are built (US-1177). */
  render() {
    if (this._setupProblems.length) return renderNotConfigured(this._setupProblems);
    return this.#renderPerformance();
  }
}
