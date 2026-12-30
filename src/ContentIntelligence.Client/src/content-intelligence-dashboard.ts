// Plain "lit": the Umbraco build aliases this to Umbraco's own Lit
// (@umbraco-cms/backoffice/external/lit); the standalone build bundles it.
import { html, css, nothing } from "lit";
import {
  type CustomRange,
  type LoadState,
  type PeriodChoice,
  ContentIntelligenceApiElement,
  DEFAULT_PERIOD,
  defaultCustomRange,
  periodQuery,
  rangeError,
  renderPeriodPicker,
  baseStyles,
  comparisonNote,
  renderStats,
  type Stat,
  NO_UNIQUE_VISITORS,
  renderNotAvailable,
  renderNotConfigured,
  renderSetupWarnings,
  responseError,
} from "./shared.js";
import type { VisitsOverTime } from "./visits-chart.js";
import type { TrafficSources } from "./sources.js";
import type { GoalsResponse } from "./goals.js";
import type { EventsResponse } from "./events.js";
import type { SiteSearchResponse } from "./site-search.js";
import type { AudienceResponse } from "./audience.js";
import { type AttentionList, renderStatusBadge, statusStyles } from "./status.js";
import type { ApiFetch, ReportCatalogJson } from "./reports.js";

/** The dashboard's own parts (fetched by the dashboard itself), and the tab each belongs to (US-1313). */
type Part = "analytics" | "attention" | "visits" | "audience" | "topPages" | "events" | "search" | "sources" | "goals";

const PARTS_BY_TAB: Record<string, Part[]> = {
  overview: ["analytics", "attention", "visits"],
  visitors: ["audience"],
  behaviour: ["topPages", "events", "search"],
  acquisition: ["sources"],
  goals: ["goals"],
};

const ALL_PARTS = Object.values(PARTS_BY_TAB).flat();

/** The URL parameter that keeps the open tab, so a reload or a shared link opens it again. */
const TAB_PARAM = "ci-tab";

interface SiteSummary {
  visits: number;
  pageViews: number;
  /** null when Matomo has no figure for the period (US-1154). */
  uniqueVisitors: number | null;
  bounceRate: number;
  avgTimeOnSiteSeconds: number;
  goalsConverted: number;
  /** The comparable earlier window (US-1145); null when it couldn't be fetched. */
  previous?: Omit<SiteSummary, "previous"> | null;
}

interface LiveVisitors {
  visitors: number;
  lastMinutes: number;
}

interface PageTrafficSummary {
  url: string;
  pageViews: number;
  /** null when Matomo has no figure for the period (US-1154). */
  uniqueVisitors: number | null;
  bounceRate: number;
}

/**
 * CMS-neutral Content Intelligence dashboard (US-670, US-695, US-696, US-697, US-698, US-1104, US-1148, US-1151, US-1215).
 * With several analytics sites (US-1213, ADR-012) a site selector picks the site every figure is for.
 * Fetches site-wide analytics from the shared server-side API
 * (ContentIntelligenceApiControllerBase, ADR-007) so the Matomo token never
 * reaches the browser. Each CMS entry point registers the element and
 * supplies its own API route via the `api-base` attribute.
 */
export class ContentIntelligenceDashboardElement extends ContentIntelligenceApiElement {
  static properties = {
    ...ContentIntelligenceApiElement.properties,
    _loadState: { state: true },
    _summary: { state: true },
    _errorMessage: { state: true },
    _period: { state: true },
    _range: { state: true },
    _sites: { state: true },
    _site: { state: true },
    _topPagesState: { state: true },
    _topPages: { state: true },
    _topPagesError: { state: true },
    _live: { state: true },
    _visitsState: { state: true },
    _visits: { state: true },
    _visitsError: { state: true },
    _sourcesState: { state: true },
    _goalsState: { state: true },
    _goals: { state: true },
    _goalsError: { state: true },
    _eventsState: { state: true },
    _events: { state: true },
    _eventsError: { state: true },
    _searchState: { state: true },
    _search: { state: true },
    _searchError: { state: true },
    _audienceState: { state: true },
    _audience: { state: true },
    _audienceError: { state: true },
    _sources: { state: true },
    _sourcesError: { state: true },
    _liveLoading: { state: true },
    _liveError: { state: true },
    _attentionState: { state: true },
    _attention: { state: true },
    _attentionError: { state: true },
    _catalog: { state: true },
    _catalogState: { state: true },
    _tab: { state: true },
  };

  declare _loadState: LoadState;
  declare _summary: SiteSummary | null;
  declare _errorMessage: string;
  declare _period: PeriodChoice;
  declare _range: CustomRange;
  /** The configured sites, default first (ADR-012); a selector shows only when there are several. */
  declare _sites: { key: string; name: string; isDefault: boolean }[];
  /** The chosen site's key; "" for the default site. */
  declare _site: string;
  declare _topPagesState: LoadState;
  declare _topPages: PageTrafficSummary[];
  declare _topPagesError: string;
  declare _live: LiveVisitors | null;
  declare _visitsState: LoadState;
  declare _visits: VisitsOverTime | null;
  declare _visitsError: string;
  declare _sourcesState: LoadState;
  declare _goalsState: LoadState;
  declare _goals: GoalsResponse | null;
  declare _goalsError: string;
  declare _eventsState: LoadState;
  declare _events: EventsResponse | null;
  declare _eventsError: string;
  declare _searchState: LoadState;
  declare _search: SiteSearchResponse | null;
  declare _searchError: string;
  declare _audienceState: LoadState;
  declare _audience: AudienceResponse | null;
  declare _audienceError: string;
  declare _sources: TrafficSources | null;
  declare _sourcesError: string;
  declare _liveLoading: boolean;
  declare _liveError: string;
  declare _attentionState: LoadState;
  declare _attention: AttentionList | null;
  declare _attentionError: string;
  /** The site's report sections (ADR-017): one tab each. Null until loaded; without it, one long page. */
  declare _catalog: ReportCatalogJson | null;
  declare _catalogState: LoadState;
  /** The open tab: "overview", a section id, or "settings". */
  declare _tab: string;

  constructor() {
    super();
    this._loadState = "loading";
    this._summary = null;
    this._errorMessage = "";
    this._period = DEFAULT_PERIOD;
    this._range = defaultCustomRange();
    this._sites = [];
    this._site = "";
    this._topPagesState = "loading";
    this._topPages = [];
    this._topPagesError = "";
    this._live = null;
    this._visitsState = "loading";
    this._visits = null;
    this._visitsError = "";
    this._sourcesState = "loading";
    this._sources = null;
    this._goalsState = "loading";
    this._goals = null;
    this._goalsError = "";
    this._eventsState = "loading";
    this._events = null;
    this._eventsError = "";
    this._searchState = "loading";
    this._search = null;
    this._searchError = "";
    this._audienceState = "loading";
    this._audience = null;
    this._audienceError = "";
    this._sourcesError = "";
    this._liveLoading = true;
    this._liveError = "";
    this._attentionState = "loading";
    this._attention = null;
    this._attentionError = "";
    this._catalog = null;
    this._catalogState = "loading";
    this._tab = initialTab();
  }

  static styles = [
    baseStyles,
    statusStyles,
    css`
    h1 {
      margin: 0 0 16px;
    }

    h2 {
      margin: 32px 0 12px;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      max-width: 900px;
      background: var(--uui-color-surface, #fff);
    }

    th,
    td {
      text-align: left;
      padding: 8px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
    }

    th {
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    td.numeric,
    th.numeric {
      text-align: right;
    }

    /* Live visitors (US-698): set apart from the period-aware cards - it ignores the period picker. */
    .live {
      display: inline-flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 20px;
      padding: 14px 20px;
      border: 1px solid var(--uui-color-border, #e0e0e0);
      border-left: 4px solid var(--uui-color-positive, #2bc37c);
      border-radius: 6px;
      background: var(--uui-color-surface, #fff);
    }

    .live .value {
      font-size: 1.6rem;
    }

    .live.is-loading .value {
      opacity: 0.4;
    }

    .live-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--uui-color-positive, #2bc37c);
      animation: live-pulse 1.6s ease-in-out infinite;
    }

    @keyframes live-pulse {
      50% {
        opacity: 0.3;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .live-dot {
        animation: none;
      }
    }

    .live-body {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    /* Needs attention (US-1215): one row per page, badge first, so the status reads before the URL. */
    .attention {
      list-style: none;
      margin: 0;
      padding: 0;
      max-width: 900px;
      background: var(--uui-color-surface, #fff);
      border: 1px solid var(--uui-color-border, #e0e0e0);
      border-radius: 6px;
    }

    .attention li {
      display: grid;
      grid-template-columns: 11rem 1fr;
      gap: 4px 16px;
      align-items: baseline;
      padding: 10px 14px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
    }

    .attention li:last-child {
      border-bottom: none;
    }

    .attention .page {
      word-break: break-all;
    }

    .attention .reason {
      grid-column: 2;
      font-size: 0.85rem;
    }

    .attention-note {
      font-size: 0.85rem;
      margin: 0 0 12px;
    }

    /* Tabs (US-1313): Overview first, then Matomo's sections, Settings last for administrators. */
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 2px;
      margin: 8px 0 20px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
    }

    .tabs button {
      padding: 8px 14px;
      border: none;
      border-bottom: 3px solid transparent;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }

    .tabs button[aria-selected="true"] {
      border-bottom-color: var(--uui-color-interactive, #3544b1);
      font-weight: bold;
    }

    .tabs button:focus-visible {
      outline: 2px solid var(--uui-color-focus, #3879ff);
      outline-offset: -2px;
    }

    .tabs .settings-tab {
      margin-left: auto;
    }
  `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.checkSetup();
    this.#fetchLive();
    this.#fetchSites();
    this.#fetchCatalog();
    this.#fetchParts();
    this.addEventListener("content-intelligence-settings-saved", this.#onSettingsSaved);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("content-intelligence-settings-saved", this.#onSettingsSaved);
  }

  /** Runs before connectedCallback's own fetches, which then fetch the active tab's parts again (US-1357). */
  protected refetchAfterReconnect() {
    this.#fetched.clear();
  }

  #onSettingsSaved = () => {
    this.#fetchCatalog();
  };

  /** Lets report blocks fetch with the CMS's authentication. */
  #load: ApiFetch = (path, init) => this.apiGet(path, init);

  #catalogRequest = 0;

  async #fetchCatalog() {
    const request = ++this.#catalogRequest;
    try {
      const res = await this.apiGetLatest("catalog", `/reports/catalog${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`);
      if (!res.ok) throw await responseError(res);
      const catalog = (await res.json()) as ReportCatalogJson;
      if (request !== this.#catalogRequest) return;
      this._catalog = catalog;
      this._catalogState = "loaded";
    } catch {
      if (request !== this.#catalogRequest) return;
      // Without sections the dashboard is one page, as before (ADR-017).
      this._catalog = null;
      this._catalogState = "error";
    }
    this.#fetchParts();
  }

  /** Whether the dashboard shows tabs: the site has report sections. */
  get #tabbed() {
    return !!this._catalog && this._catalog.sections.length > 0;
  }

  /** The tabs this user has on this site: Overview, the site's sections, and Settings for administrators. */
  get #tabs(): { id: string; name: string }[] {
    const catalog = this._catalog;
    if (!catalog) return [{ id: "overview", name: "Overview" }];
    return [
      { id: "overview", name: "Overview" },
      ...catalog.sections.map((s) => ({ id: s.id, name: s.name })),
      ...(catalog.canEditSettings ? [{ id: "settings", name: "Settings" }] : []),
    ];
  }

  /**
   * The tab that is actually open. A tab in the URL (or kept from another site) that this user or site
   * doesn't have opens Overview, for fetching and for rendering alike (US-1352, review C1).
   */
  get #activeTab(): string {
    return this.#tabbed && this.#tabs.some((t) => t.id === this._tab) ? this._tab : "overview";
  }

  /** The parts fetched for the current period and site. */
  #fetched = new Set<Part>();

  /**
   * Fetches the dashboard's own parts that the open tab shows (US-1313: Matomo is queried only for the
   * open tab), or all of them on the one-page layout. Each part once per period and site.
   */
  #fetchParts() {
    if (this._period === "Custom" && rangeError(this._range)) return;
    const wanted = this._catalogState === "loading"
      ? PARTS_BY_TAB.overview
      : this.#tabbed ? PARTS_BY_TAB[this.#activeTab] ?? [] : ALL_PARTS;
    for (const part of wanted) {
      if (this.#fetched.has(part)) continue;
      this.#fetched.add(part);
      this.#fetchPart(part);
    }
  }

  #fetchPart(part: Part) {
    switch (part) {
      case "analytics": return this.#fetchAnalytics();
      case "attention": return this.#fetchAttention();
      case "visits": return this.#fetchVisits();
      case "audience": return this.#fetchAudience();
      case "topPages": return this.#fetchTopPages();
      case "events": return this.#fetchEvents();
      case "search": return this.#fetchSearch();
      case "sources": return this.#fetchSources();
      case "goals": return this.#fetchGoals();
    }
  }

  #selectTab(tab: string) {
    if (tab === this._tab) return;
    this._tab = tab;
    saveTab(tab);
    this.#fetchParts();
  }

  #onTabKey(e: KeyboardEvent, tabs: string[]) {
    const i = tabs.indexOf(this.#activeTab);
    const next = e.key === "ArrowRight" ? tabs[(i + 1) % tabs.length]
      : e.key === "ArrowLeft" ? tabs[(i - 1 + tabs.length) % tabs.length]
      : e.key === "Home" ? tabs[0]
      : e.key === "End" ? tabs[tabs.length - 1]
      : undefined;
    if (!next) return;
    e.preventDefault();
    this.#selectTab(next);
    this.updateComplete.then(() => (this.renderRoot.querySelector(`[data-tab="${next}"]`) as HTMLElement | null)?.focus());
  }

  async #fetchSites() {
    try {
      const res = await this.apiGet("/sites");
      if (res.ok) this._sites = (await res.json()) as typeof this._sites;
    } catch {
      // No selector: the default site's figures still show.
    }
  }

  #onSiteChange(e: Event) {
    this._site = (e.target as HTMLSelectElement).value;
    this.#fetchLive();
    this.#fetched.clear();
    this._catalogState = "loading";
    this.#fetchCatalog();
    this.#fetchPeriod();
  }

  /** `&site=key` for a site other than the default, else nothing (single-site requests stay unchanged). */
  get #siteQuery() {
    return this._site ? `&site=${encodeURIComponent(this._site)}` : "";
  }

  #renderSitePicker() {
    if (this._sites.length < 2) return "";
    return html`
      <div class="toolbar">
        <select aria-label="Site" class="site-select" .value=${this._site} @change=${this.#onSiteChange}>
          ${this._sites.map((s) => html`<option value=${s.isDefault ? "" : s.key} ?selected=${(s.isDefault ? "" : s.key) === this._site}>${s.name}</option>`)}
        </select>
      </div>
    `;
  }

  #onRefreshLive() {
    this.#fetchLive();
  }

  #onPeriodChange(period: PeriodChoice) {
    this._period = period;
    this.#fetchPeriod();
  }

  #onRangeChange(range: CustomRange) {
    this._range = range;
    this.#fetchPeriod();
  }

  /** The query for the chosen period (US-1211): a preset, or the custom range's dates. */
  get #query() {
    return periodQuery(this._period, this._range) + this.#siteQuery;
  }

  /**
   * Refetches what depends on the period for the open tab; other tabs fetch when opened. Nothing while
   * a custom range is invalid (the picker says why). Report blocks refetch themselves when the query changes.
   */
  #fetchPeriod() {
    if (this._period === "Custom" && rangeError(this._range)) return;
    this._loadState = "loading";
    this._topPagesState = "loading";
    this.#fetched.clear();
    this.#fetchParts();
  }

  #attentionRequest = 0;

  async #fetchAttention() {
    const request = ++this.#attentionRequest;
    this._attentionState = "loading";
    try {
      const res = await this.apiGetLatest("attention", `/attention?${this.#query}`);
      if (!res.ok) throw await responseError(res);
      const attention = (await res.json()) as AttentionList;
      if (request !== this.#attentionRequest) return;
      this._attention = attention;
      this._attentionState = "loaded";
    } catch (e) {
      if (request !== this.#attentionRequest) return;
      this._attentionError = e instanceof Error ? e.message : "Unknown error";
      this._attentionState = "error";
    }
  }

  #renderAttention() {
    if (this._attentionState === "error") return html`<p class="error">Could not load pages that need attention: ${this._attentionError}</p>`;
    if (this._attention === null) return html`<p class="muted">Judging pages&hellip;</p>`;
    const { covered, pages, leftOut = 0 } = this._attention;
    const pagesWord = covered === 1 ? "page" : "pages";
    if (covered === 0) return html`<p class="muted attention-empty">No page traffic to judge in this period.</p>`;
    return html`
      <p class="muted attention-note">
        ${pages.length === 0
          ? `None of the ${covered.toLocaleString()} most visited ${pagesWord} in this period and the one before needs attention.`
          : `Based on the ${covered.toLocaleString()} most visited ${pagesWord} in this period and the one before.`}
        ${leftOut > 0
          ? html`<span class="attention-left-out">
              ${leftOut.toLocaleString()} of them ${leftOut === 1 ? "wasn't" : "weren't"} judged: the analytics tool took too long for
              their day-by-day visits. Reload later to include more.
            </span>`
          : ""}
      </p>
      ${pages.length === 0
        ? ""
        : html`<ul class="attention" aria-busy=${this._attentionState === "loading"}>
            ${pages.map(
              (p) => html`
                <li data-level=${p.status.level}>
                  ${renderStatusBadge(p.status.level)}
                  <span class="page">${p.editUrl ? html`<a href=${p.editUrl}>${p.url}</a>` : p.url}</span>
                  <span class="muted reason">${p.status.reasons[0]?.text ?? ""}</span>
                </li>
              `
            )}
          </ul>`}
    `;
  }

  /** Guards against a slow response for an earlier period overwriting a newer one. */
  #visitsRequest = 0;

  async #fetchVisits() {
    const request = ++this.#visitsRequest;
    this._visitsState = "loading";
    try {
      const res = await this.apiGetLatest("visits-over-time", `/visits-over-time?${this.#query}`);
      if (!res.ok) throw await responseError(res);
      const visits = (await res.json()) as VisitsOverTime;
      if (request !== this.#visitsRequest) return;
      this._visits = visits;
      this._visitsState = "loaded";
    } catch (e) {
      if (request !== this.#visitsRequest) return;
      this._visitsError = e instanceof Error ? e.message : "Unknown error";
      this._visitsState = "error";
    }
  }

  #sourcesRequest = 0;

  async #fetchSources() {
    const request = ++this.#sourcesRequest;
    this._sourcesState = "loading";
    try {
      const res = await this.apiGetLatest("sources", `/sources?${this.#query}`);
      if (!res.ok) throw await responseError(res);
      const sources = (await res.json()) as TrafficSources;
      if (request !== this.#sourcesRequest) return;
      this._sources = sources;
      this._sourcesState = "loaded";
    } catch (e) {
      if (request !== this.#sourcesRequest) return;
      this._sourcesError = e instanceof Error ? e.message : "Unknown error";
      this._sourcesState = "error";
    }
  }

  #goalsRequest = 0;

  async #fetchGoals() {
    const request = ++this.#goalsRequest;
    this._goalsState = "loading";
    try {
      const res = await this.apiGetLatest("goals", `/goals?${this.#query}`);
      if (!res.ok) throw await responseError(res);
      const goals = (await res.json()) as GoalsResponse;
      if (request !== this.#goalsRequest) return;
      this._goals = goals;
      this._goalsState = "loaded";
    } catch (e) {
      if (request !== this.#goalsRequest) return;
      this._goalsError = e instanceof Error ? e.message : "Unknown error";
      this._goalsState = "error";
    }
  }

  #eventsRequest = 0;

  async #fetchEvents() {
    const request = ++this.#eventsRequest;
    this._eventsState = "loading";
    try {
      const res = await this.apiGetLatest("events", `/events?${this.#query}`);
      if (!res.ok) throw await responseError(res);
      const events = (await res.json()) as EventsResponse;
      if (request !== this.#eventsRequest) return;
      this._events = events;
      this._eventsState = "loaded";
    } catch (e) {
      if (request !== this.#eventsRequest) return;
      this._eventsError = e instanceof Error ? e.message : "Unknown error";
      this._eventsState = "error";
    }
  }

  #searchRequest = 0;

  async #fetchSearch() {
    const request = ++this.#searchRequest;
    this._searchState = "loading";
    try {
      const res = await this.apiGetLatest("site-search", `/site-search?${this.#query}`);
      if (!res.ok) throw await responseError(res);
      const search = (await res.json()) as SiteSearchResponse;
      if (request !== this.#searchRequest) return;
      this._search = search;
      this._searchState = "loaded";
    } catch (e) {
      if (request !== this.#searchRequest) return;
      this._searchError = e instanceof Error ? e.message : "Unknown error";
      this._searchState = "error";
    }
  }

  #audienceRequest = 0;

  async #fetchAudience() {
    const request = ++this.#audienceRequest;
    this._audienceState = "loading";
    try {
      const res = await this.apiGetLatest("audience", `/audience?${this.#query}`);
      if (!res.ok) throw await responseError(res);
      const audience = (await res.json()) as AudienceResponse;
      if (request !== this.#audienceRequest) return;
      this._audience = audience;
      this._audienceState = "loaded";
    } catch (e) {
      if (request !== this.#audienceRequest) return;
      this._audienceError = e instanceof Error ? e.message : "Unknown error";
      this._audienceState = "error";
    }
  }

  #analyticsRequest = 0;

  async #fetchAnalytics() {
    const request = ++this.#analyticsRequest;
    try {
      const res = await this.apiGetLatest("analytics", `/analytics?${this.#query}`);
      if (!res.ok) throw await responseError(res);
      const summary = (await res.json()) as SiteSummary;
      if (request !== this.#analyticsRequest) return;
      this._summary = summary;
      this._loadState = "loaded";
    } catch (e) {
      if (request !== this.#analyticsRequest) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error";
      this._loadState = "error";
    }
  }

  #liveRequest = 0;

  async #fetchLive() {
    const request = ++this.#liveRequest;
    this._liveLoading = true;
    this._liveError = "";
    try {
      // no-store: the live count must always be fresh (the API also sends Cache-Control: no-store).
      const res = await this.apiGet(`/live${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`, { cache: "no-store" });
      if (!res.ok) throw await responseError(res);
      const live = (await res.json()) as LiveVisitors;
      if (request !== this.#liveRequest) return;
      this._live = live;
    } catch (e) {
      if (request !== this.#liveRequest) return;
      this._liveError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      if (request === this.#liveRequest) this._liveLoading = false;
    }
  }

  #topPagesRequest = 0;

  async #fetchTopPages() {
    const request = ++this.#topPagesRequest;
    try {
      const res = await this.apiGetLatest("top-pages", `/top-pages?${this.#query}&count=10`);
      if (!res.ok) throw await responseError(res);
      const pages = (await res.json()) as PageTrafficSummary[];
      if (request !== this.#topPagesRequest) return;
      this._topPages = pages;
      this._topPagesState = "loaded";
    } catch (e) {
      if (request !== this.#topPagesRequest) return;
      this._topPagesError = e instanceof Error ? e.message : "Unknown error";
      this._topPagesState = "error";
    }
  }

  #renderLive() {
    return html`
      <div class="live ${this._liveLoading ? "is-loading" : ""}" aria-live="polite" aria-busy=${this._liveLoading}>
        <span class="live-dot" aria-hidden="true"></span>
        <div class="live-body">
          ${this._liveError
            ? html`<span class="error">Live count unavailable: ${this._liveError}</span>`
            : html`<span class="value">${this._live ? this._live.visitors.toLocaleString() : "\u2013"}</span>`}
          <span class="label">Visitors right now &middot; last ${this._live?.lastMinutes ?? 30} min</span>
        </div>
        <button @click=${this.#onRefreshLive} ?disabled=${this._liveLoading}>
          ${this._liveLoading ? "Refreshing\u2026" : "Refresh"}
        </button>
      </div>
    `;
  }

  #stats(s: SiteSummary): Stat[] {
    const p = s.previous ?? undefined;
    return [
      { label: "Visits", value: s.visits, previous: p?.visits, kind: "count" },
      { label: "Page views", value: s.pageViews, previous: p?.pageViews, kind: "count" },
      // Left out, as in Matomo's own reports, for periods Matomo doesn't calculate it for (US-1380).
      ...(s.uniqueVisitors === null ? [] : [{ label: "Unique visitors", value: s.uniqueVisitors, previous: p?.uniqueVisitors, kind: "count" } satisfies Stat]),
      { label: "Bounce rate", value: s.bounceRate, previous: p?.bounceRate, kind: "rate" },
      { label: "Avg. time on site", value: s.avgTimeOnSiteSeconds, previous: p?.avgTimeOnSiteSeconds, kind: "duration" },
      { label: "Goals converted", value: s.goalsConverted, previous: p?.goalsConverted, kind: "count" },
    ];
  }

  #renderSummary() {
    return this._loadState === "loading"
      ? html`<p class="muted">Loading analytics&hellip;</p>`
      : this._loadState === "error"
      ? html`<p class="error">Could not load analytics: ${this._errorMessage}</p>`
      : html`
          ${this._summary!.previous ? html`<p class="muted compare-note">${comparisonNote(this._period, this._range)}</p>` : ""}
          ${renderStats(this.#stats(this._summary!))}
        `;
  }

  #renderVisits() {
    return this._visitsState === "error"
      ? html`<p class="error">Could not load visits over time: ${this._visitsError}</p>`
      : this._visits === null
      ? html`<p class="muted">Loading visits over time&hellip;</p>`
      : html`<content-intelligence-visits-chart .series=${this._visits}
          ?loading=${this._visitsState === "loading"}></content-intelligence-visits-chart>`;
  }

  #renderSources() {
    return this._sourcesState === "error"
      ? html`<p class="error">Could not load traffic sources: ${this._sourcesError}</p>`
      : this._sources === null
      ? html`<p class="muted">Loading traffic sources&hellip;</p>`
      : html`<content-intelligence-sources .sources=${this._sources}
          ?loading=${this._sourcesState === "loading"}></content-intelligence-sources>`;
  }

  #renderGoals() {
    return this._goalsState === "error"
      ? html`<p class="error">Could not load goals: ${this._goalsError}</p>`
      : this._goals === null
      ? html`<p class="muted">Loading goals&hellip;</p>`
      : html`<content-intelligence-goals .goals=${this._goals} ?loading=${this._goalsState === "loading"}></content-intelligence-goals>`;
  }

  #renderEvents() {
    return this._eventsState === "error"
      ? html`<p class="error">Could not load events: ${this._eventsError}</p>`
      : this._events === null
      ? html`<p class="muted">Loading events&hellip;</p>`
      : html`<content-intelligence-events .events=${this._events} ?loading=${this._eventsState === "loading"}></content-intelligence-events>`;
  }

  #renderSearch() {
    return this._searchState === "error"
      ? html`<p class="error">Could not load site search: ${this._searchError}</p>`
      : this._search === null
      ? html`<p class="muted">Loading site search&hellip;</p>`
      : html`<content-intelligence-site-search .search=${this._search} ?loading=${this._searchState === "loading"}></content-intelligence-site-search>`;
  }

  #renderAudience() {
    return this._audienceState === "error"
      ? html`<p class="error">Could not load devices and locations: ${this._audienceError}</p>`
      : this._audience === null
      ? html`<p class="muted">Loading devices and locations&hellip;</p>`
      : html`<content-intelligence-audience .audience=${this._audience} ?loading=${this._audienceState === "loading"}></content-intelligence-audience>`;
  }

  #renderTopPages() {
    return this._topPagesState === "loading"
      ? html`<p class="muted">Loading top pages&hellip;</p>`
      : this._topPagesState === "error"
      ? html`<p class="error">Could not load top pages: ${this._topPagesError}</p>`
      : this._topPages.length === 0
      ? html`<p class="muted">No page traffic for this period.</p>`
      : this.#renderTopPagesTable();
  }

  /** The unique visitors column only when Matomo has the figure for the period, as in its own reports (US-1380). */
  #renderTopPagesTable() {
    const uniques = this._topPages.some((p) => p.uniqueVisitors !== null);
    return html`
      <table class="top-pages">
        <thead>
          <tr>
            <th>URL</th>
            <th class="numeric">Page views</th>
            ${uniques ? html`<th class="numeric">Unique visitors</th>` : nothing}
            <th class="numeric">Bounce rate</th>
          </tr>
        </thead>
        <tbody>
          ${this._topPages.map(
            (p) => html`
              <tr>
                <td>${p.url}</td>
                <td class="numeric">${p.pageViews.toLocaleString()}</td>
                ${uniques
                  ? html`<td class="numeric">${p.uniqueVisitors === null ? renderNotAvailable(NO_UNIQUE_VISITORS) : p.uniqueVisitors.toLocaleString()}</td>`
                  : nothing}
                <td class="numeric">${p.bounceRate.toFixed(1)}%</td>
              </tr>
            `
          )}
        </tbody>
      </table>
    `;
  }

  /** The dashboard's own parts a section's tab shows above Matomo's reports (US-1313). */
  #renderOwnParts(tab: string) {
    switch (tab) {
      case "visitors":
        return html`<h2>Devices and locations</h2>${this.#renderAudience()}`;
      case "behaviour":
        return html`<h2>Top pages</h2>${this.#renderTopPages()}
          <h2>Events</h2>${this.#renderEvents()}
          <h2>Site search</h2>${this.#renderSearch()}`;
      case "acquisition":
        return html`<h2>Traffic sources</h2>${this.#renderSources()}`;
      case "goals":
        return html`<h2>Goals</h2>${this.#renderGoals()}`;
      default:
        return "";
    }
  }

  #renderOverview() {
    return html`
      ${this.#renderLive()}
      ${this.#renderSummary()}
      <h2>Needs attention</h2>
      ${this.#renderAttention()}
      <h2>Visits over time</h2>
      ${this.#renderVisits()}
    `;
  }

  #renderTabs() {
    const tabs = this.#tabs;
    const ids = tabs.map((t) => t.id);
    const active = this.#activeTab;
    const section = this._catalog!.sections.find((s) => s.id === active);
    return html`
      <div class="tabs" role="tablist" aria-label="Report sections">
        ${tabs.map((t) => html`<button role="tab" id="tab-${t.id}" data-tab=${t.id} class=${t.id === "settings" ? "settings-tab" : ""}
          aria-selected=${t.id === active} aria-controls="panel" tabindex=${t.id === active ? 0 : -1}
          @click=${() => this.#selectTab(t.id)} @keydown=${(e: KeyboardEvent) => this.#onTabKey(e, ids)}>${t.name}</button>`)}
      </div>
      <div role="tabpanel" id="panel" aria-labelledby="tab-${active}">
        ${active === "overview"
          ? this.#renderOverview()
          : active === "settings"
          ? html`<content-intelligence-report-settings .site=${this._site} .load=${this.#load}></content-intelligence-report-settings>`
          : section
          ? html`<content-intelligence-report-section .section=${section} .query=${this.#query} .load=${this.#load}>
              ${this.#renderOwnParts(active)}
            </content-intelligence-report-section>`
          : ""}
      </div>
    `;
  }

  /** The one-page layout, when the site has no report sections (or they couldn't be loaded). */
  #renderOnePage() {
    return html`
      ${this.#renderOverview()}
      <h2>Traffic sources</h2>
      ${this.#renderSources()}
      <h2>Goals</h2>
      ${this.#renderGoals()}
      <h2>Events</h2>
      ${this.#renderEvents()}
      <h2>Site search</h2>
      ${this.#renderSearch()}
      <h2>Devices and locations</h2>
      ${this.#renderAudience()}
      <h2>Top pages</h2>
      ${this.#renderTopPages()}
    `;
  }

  render() {
    if (this._setupProblems.length) return html`<h1>Content Intelligence</h1>${renderNotConfigured(this._setupProblems)}`;
    return html`
      <h1>Content Intelligence</h1>
      ${renderSetupWarnings(this._setupWarnings)}
      ${this.#renderSitePicker()}
      ${this.#activeTab === "settings"
        ? ""
        : renderPeriodPicker(this._period, this._range, (p) => this.#onPeriodChange(p), (r) => this.#onRangeChange(r))}
      ${this._catalogState === "loading"
        ? this.#renderOverview()
        : this.#tabbed
        ? this.#renderTabs()
        : this.#renderOnePage()}
    `;
  }
}



/** The tab in the URL (US-1313), or Overview. */
function initialTab(): string {
  try {
    return new URL(window.location.href).searchParams.get(TAB_PARAM) || "overview";
  } catch {
    return "overview";
  }
}

/** Keeps the open tab in the URL without a navigation, so a reload or a link opens it again. */
function saveTab(tab: string) {
  try {
    const url = new URL(window.location.href);
    if (tab === "overview") url.searchParams.delete(TAB_PARAM);
    else url.searchParams.set(TAB_PARAM, tab);
    window.history.replaceState(window.history.state, "", url);
  } catch {
    // The tab still works; it just isn't kept in the URL.
  }
}
