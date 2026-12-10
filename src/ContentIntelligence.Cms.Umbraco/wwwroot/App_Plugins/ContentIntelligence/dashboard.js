var ee = (r) => {
  throw TypeError(r);
};
var Et = (r, a, t) => a.has(r) || ee("Cannot " + t);
var o = (r, a, t) => (Et(r, a, "read from private field"), t ? t.call(r) : a.get(r)), g = (r, a, t) => a.has(r) ? ee("Cannot add the same private member more than once") : a instanceof WeakSet ? a.add(r) : a.set(r, t), tt = (r, a, t, e) => (Et(r, a, "write to private field"), e ? e.call(r, t) : a.set(r, t), t), n = (r, a, t) => (Et(r, a, "access private method"), t);
var f = (r, a, t, e) => ({
  set _(i) {
    tt(r, a, i, t);
  },
  get _() {
    return o(r, a, e);
  }
});
import { UMB_ACTION_EVENT_CONTEXT as es } from "@umbraco-cms/backoffice/action";
import { UMB_AUTH_CONTEXT as ss } from "@umbraco-cms/backoffice/auth";
import { UmbDocumentUrlRepository as is, UMB_DOCUMENT_WORKSPACE_CONTEXT as as } from "@umbraco-cms/backoffice/document";
import { UmbElementMixin as rs } from "@umbraco-cms/backoffice/element-api";
import { UmbRequestReloadStructureForEntityEvent as os } from "@umbraco-cms/backoffice/entity-action";
import { UMB_PROPERTY_DATASET_CONTEXT as ns } from "@umbraco-cms/backoffice/property";
import { LitElement as U, css as b, html as s, svg as O } from "@umbraco-cms/backoffice/external/lit";
const ls = [
  { value: "Today", label: "Today" },
  { value: "Yesterday", label: "Yesterday" },
  { value: "Last7Days", label: "Last 7 days" },
  { value: "Last30Days", label: "Last 30 days" },
  { value: "ThisMonth", label: "This month" },
  { value: "Custom", label: "Custom range" }
], se = 366;
function yt(r) {
  const a = (t) => String(t).padStart(2, "0");
  return `${r.getFullYear()}-${a(r.getMonth() + 1)}-${a(r.getDate())}`;
}
function ie(r, a) {
  const t = /* @__PURE__ */ new Date(`${r}T12:00:00`);
  return t.setDate(t.getDate() + a), yt(t);
}
function ne(r = yt(/* @__PURE__ */ new Date())) {
  return { from: ie(r, -30), to: ie(r, -1) };
}
function Xt(r) {
  return Math.round((Date.parse(`${r.to}T12:00:00Z`) - Date.parse(`${r.from}T12:00:00Z`)) / 864e5) + 1;
}
function Qt(r, a = yt(/* @__PURE__ */ new Date())) {
  return !r.from || !r.to ? "Choose a start and an end date." : r.from > r.to ? "The start date is after the end date." : r.to > a ? "The end date is in the future." : Xt(r) > se ? `A custom range covers at most ${se} days.` : "";
}
function le(r, a) {
  return r === "Custom" ? `from=${a.from}&to=${a.to}` : `period=${r}`;
}
function ce(r, a, t, e) {
  const i = yt(/* @__PURE__ */ new Date()), l = r === "Custom" ? Qt(a, i) : "", h = us(r);
  return s`
    <div class="toolbar">
      <select aria-label="Period" .value=${r} @change=${(c) => t(c.target.value)}>
        ${ls.map((c) => s`<option value=${c.value} ?selected=${c.value === r}>${c.label}</option>`)}
      </select>
      ${r === "Custom" ? s`<span class="range">
            <input type="date" aria-label="From" class="range-from" .value=${a.from} max=${i}
              @change=${(c) => e({ ...a, from: c.target.value })} />
            <span aria-hidden="true">–</span>
            <input type="date" aria-label="To" class="range-to" .value=${a.to} max=${i}
              @change=${(c) => e({ ...a, to: c.target.value })} />
          </span>` : ""}
      ${l ? s`<span class="error range-error" role="alert">${l}</span>` : h ? s`<span class="muted period-note">${h}</span>` : ""}
    </div>
  `;
}
const ue = "Last30Days", cs = "Matomo processes today's figures periodically, so they can lag behind the live count.";
function us(r) {
  switch (r) {
    case "Custom":
      return "Days in the analytics site's time zone.";
    case "Today":
      return cs;
    case "Last7Days":
    case "Last30Days":
      return "Up to and including yesterday.";
    default:
      return "";
  }
}
function he(r, a) {
  switch (r) {
    case "Custom": {
      const t = a ? Xt(a) : 0;
      return t === 1 ? "Trends compare with the day before." : `Trends compare with the ${t} days before.`;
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
  }
}
const ae = "Matomo doesn't calculate unique visitors for this period.";
function de(r) {
  return s`<span class="na" title=${r}>n/a</span>`;
}
function pe(r, a) {
  return a === "rate" ? `${r.toFixed(1)}%` : a === "duration" ? hs(r) : r.toLocaleString();
}
function E(r) {
  const { value: a, previous: t, kind: e } = r;
  if (a === null || t === void 0 || t === null) return "";
  const i = `Before: ${pe(t, e)}`;
  if (e !== "rate" && t === 0)
    return s`<span class="trend flat" title=${i}>\u2013</span>`;
  const l = e === "rate" ? a - t : (a - t) / t * 100, h = Math.abs(l) < 10 ? Math.round(Math.abs(l) * 10) / 10 : Math.round(Math.abs(l));
  if (h === 0) return s`<span class="trend flat" title=${i}>\u00b10${e === "rate" ? " pp" : "%"}</span>`;
  const c = l > 0, v = e === "rate" || r.lowerIsBetter ? !c : c, y = `${h}${e === "rate" ? " pp" : "%"}`;
  return s`<span class="trend ${v ? "good" : "bad"}" title=${i}
    aria-label="${c ? "up" : "down"} ${y}">${c ? "▲" : "▼"} ${y}</span>`;
}
function ge(r) {
  return s`
    <div class="stats">
      ${r.map(
    (a) => s`
          <div class="stat">
            <span class="value">${a.value === null ? de(a.missing ?? "No figure for this period.") : pe(a.value, a.kind)}</span>
            <span class="label">${a.label}</span>
            ${E(a)}
          </div>
        `
  )}
    </div>
  `;
}
function hs(r) {
  const a = Math.floor(r / 60), t = r % 60;
  return a > 0 ? `${a}m ${t}s` : `${t}s`;
}
var P;
const Zt = class Zt extends U {
  constructor() {
    super();
    g(this, P, /* @__PURE__ */ new Map());
    this.apiBase = "", this._setupProblems = [], this._setupWarnings = [];
  }
  /**
   * Asks the API whether analytics is set up (US-1222). Runs alongside the data requests, which
   * would each fail with "not configured", so the element can show one setup message instead.
   * A failed or missing endpoint (an older server) changes nothing.
   */
  async checkSetup() {
    var t;
    try {
      const e = await this.apiGet("/setup");
      if (!e.ok) return;
      const i = await e.json();
      this._setupProblems = i.configured ? [] : (t = i.problems) != null && t.length ? i.problems : ["Unknown setup problem."], this._setupWarnings = i.configured ? i.warnings ?? [] : [];
    } catch {
    }
  }
  /**
   * Extra request options for every API call. Default: none, so cookie-authenticated
   * hosts (Optimizely, CmsEdit policy) work as-is. The Umbraco entry overrides this
   * to send the backoffice bearer token (US-1114).
   */
  async requestInit() {
    return {};
  }
  async apiGet(t, e = {}) {
    const i = await this.requestInit();
    return fetch(`${this.apiBase}${t}`, { ...i, ...e, headers: { ...i.headers, ...e.headers } });
  }
  /**
   * {@link apiGet}, cancelling the previous request with the same `key` (one per section). Over
   * HTTP/1.1 a browser opens only a few connections per host, so requests for a period the editor has
   * already left (slow the first time in Matomo) would otherwise make the new period's requests queue.
   * A cancelled request rejects; the sections' request counters already ignore stale answers.
   */
  apiGetLatest(t, e, i = {}) {
    var h;
    (h = o(this, P).get(t)) == null || h.abort();
    const l = new AbortController();
    return o(this, P).set(t, l), this.apiGet(e, { ...i, signal: l.signal });
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    for (const t of o(this, P).values()) t.abort();
    o(this, P).clear();
  }
};
P = new WeakMap(), Zt.properties = {
  apiBase: { type: String, attribute: "api-base" },
  _setupProblems: { state: !0 },
  _setupWarnings: { state: !0 }
};
let J = Zt;
function fe(r) {
  return s`
    <section class="not-configured" role="alert">
      <h2>Matomo is not configured</h2>
      <p>Content Intelligence needs your Matomo address, the site's ID in Matomo and a read-only API token.
        A developer adds them to the site's settings (appsettings.json, or environment variables for the token) and restarts the site.</p>
      <p>To fix:</p>
      <ul>${r.map((a) => s`<li><code>${a}</code></li>`)}</ul>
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
function ds(r) {
  return r.length ? s`
    <section class="setup-warning" role="status">
      ${r.map((a) => s`<p>${a}</p>`)}
      <p class="muted">A developer can create a token for a Matomo user with view access and replace it in the site's settings.</p>
    </section>
  ` : "";
}
const me = b`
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
`, ps = {
  healthy: { icon: "✓", label: "Healthy" },
  watch: { icon: "●", label: "Watch" },
  needsAttention: { icon: "!", label: "Needs attention" },
  notEnoughData: { icon: "–", label: "Not enough data" }
};
function ve(r) {
  const { icon: a, label: t } = ps[r];
  return s`<span class="status-badge ${r}" data-level=${r}><span class="status-icon" aria-hidden="true">${a}</span>${t}</span>`;
}
const $e = b`
  .status-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 10px 2px 4px;
    border-radius: 999px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    background: var(--uui-color-surface, #fff);
    color: var(--uui-color-text, #1a1a1a);
    font-size: 0.85rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .status-icon {
    display: inline-grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    font-size: 0.7rem;
    font-weight: 700;
    color: #fff;
  }

  .healthy .status-icon {
    background: var(--uui-color-positive, #1d7b4d);
  }

  .watch .status-icon {
    background: var(--uui-color-warning, #b35f00);
  }

  .needsAttention .status-icon {
    background: var(--uui-color-danger, #b81c41);
  }

  .notEnoughData .status-icon {
    background: var(--uui-color-text-alt, #6f6f72);
  }

  .status-reasons {
    margin: 8px 0 0;
    padding-left: 20px;
    font-size: 0.9rem;
  }

  .status-reasons li {
    margin: 2px 0;
  }
`;
var u, be, _e, xe, ye, we, ke, Se, x, lt, G, Tt, Ee, j, Ut, H, Rt, F, Mt, I, Pt, W, qt, Y, zt, K, Nt, q, ct, X, Ct, Le, Te;
const dt = class dt extends J {
  constructor() {
    super();
    g(this, u);
    g(this, G, 0);
    /** Guards against a slow response for an earlier period overwriting a newer one. */
    g(this, j, 0);
    g(this, H, 0);
    g(this, F, 0);
    g(this, I, 0);
    g(this, W, 0);
    g(this, Y, 0);
    g(this, K, 0);
    g(this, q, 0);
    g(this, X, 0);
    this._loadState = "loading", this._summary = null, this._errorMessage = "", this._period = ue, this._range = ne(), this._sites = [], this._site = "", this._topPagesState = "loading", this._topPages = [], this._topPagesError = "", this._live = null, this._visitsState = "loading", this._visits = null, this._visitsError = "", this._sourcesState = "loading", this._sources = null, this._goalsState = "loading", this._goals = null, this._goalsError = "", this._eventsState = "loading", this._events = null, this._eventsError = "", this._searchState = "loading", this._search = null, this._searchError = "", this._audienceState = "loading", this._audience = null, this._audienceError = "", this._sourcesError = "", this._liveLoading = !0, this._liveError = "", this._attentionState = "loading", this._attention = null, this._attentionError = "";
  }
  connectedCallback() {
    super.connectedCallback(), this.checkSetup(), n(this, u, ct).call(this), n(this, u, Nt).call(this), n(this, u, Ct).call(this), n(this, u, Ut).call(this), n(this, u, Rt).call(this), n(this, u, Mt).call(this), n(this, u, Pt).call(this), n(this, u, qt).call(this), n(this, u, zt).call(this), n(this, u, Tt).call(this), n(this, u, be).call(this);
  }
  render() {
    return this._setupProblems.length ? s`<h1>Content Intelligence</h1>${fe(this._setupProblems)}` : s`
      <h1>Content Intelligence</h1>
      ${ds(this._setupWarnings)}
      ${n(this, u, ye).call(this)}
      ${n(this, u, Le).call(this)}
      ${ce(this._period, this._range, (t) => n(this, u, ke).call(this, t), (t) => n(this, u, Se).call(this, t))}
      ${this._loadState === "loading" ? s`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? s`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : s`
            ${this._summary.previous ? s`<p class="muted compare-note">${he(this._period, this._range)}</p>` : ""}
            ${ge(n(this, u, Te).call(this, this._summary))}
          `}
      <h2>Needs attention</h2>
      ${n(this, u, Ee).call(this)}
      <h2>Visits over time</h2>
      ${this._visitsState === "error" ? s`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits === null ? s`<p class="muted">Loading visits over time&hellip;</p>` : s`<content-intelligence-visits-chart .series=${this._visits}
            ?loading=${this._visitsState === "loading"}></content-intelligence-visits-chart>`}
      <h2>Traffic sources</h2>
      ${this._sourcesState === "error" ? s`<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources === null ? s`<p class="muted">Loading traffic sources&hellip;</p>` : s`<content-intelligence-sources .sources=${this._sources}
            ?loading=${this._sourcesState === "loading"}></content-intelligence-sources>`}
      <h2>Goals</h2>
      ${this._goalsState === "error" ? s`<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals === null ? s`<p class="muted">Loading goals&hellip;</p>` : s`<content-intelligence-goals .goals=${this._goals} ?loading=${this._goalsState === "loading"}></content-intelligence-goals>`}
      <h2>Events</h2>
      ${this._eventsState === "error" ? s`<p class="error">Could not load events: ${this._eventsError}</p>` : this._events === null ? s`<p class="muted">Loading events&hellip;</p>` : s`<content-intelligence-events .events=${this._events} ?loading=${this._eventsState === "loading"}></content-intelligence-events>`}
      <h2>Site search</h2>
      ${this._searchState === "error" ? s`<p class="error">Could not load site search: ${this._searchError}</p>` : this._search === null ? s`<p class="muted">Loading site search&hellip;</p>` : s`<content-intelligence-site-search .search=${this._search} ?loading=${this._searchState === "loading"}></content-intelligence-site-search>`}
      <h2>Devices and locations</h2>
      ${this._audienceState === "error" ? s`<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience === null ? s`<p class="muted">Loading devices and locations&hellip;</p>` : s`<content-intelligence-audience .audience=${this._audience} ?loading=${this._audienceState === "loading"}></content-intelligence-audience>`}
      <h2>Top pages</h2>
      ${this._topPagesState === "loading" ? s`<p class="muted">Loading top pages&hellip;</p>` : this._topPagesState === "error" ? s`<p class="error">Could not load top pages: ${this._topPagesError}</p>` : this._topPages.length === 0 ? s`<p class="muted">No page traffic for this period.</p>` : s`
            <table class="top-pages">
              <thead>
                <tr>
                  <th>URL</th>
                  <th class="numeric">Page views</th>
                  <th class="numeric">Unique visitors</th>
                  <th class="numeric">Bounce rate</th>
                </tr>
              </thead>
              <tbody>
                ${this._topPages.map(
      (t) => s`
                    <tr>
                      <td>${t.url}</td>
                      <td class="numeric">${t.pageViews.toLocaleString()}</td>
                      <td class="numeric">${t.uniqueVisitors === null ? de(ae) : t.uniqueVisitors.toLocaleString()}</td>
                      <td class="numeric">${t.bounceRate.toFixed(1)}%</td>
                    </tr>
                  `
    )}
              </tbody>
            </table>
          `}
    `;
  }
};
u = new WeakSet(), be = async function() {
  try {
    const t = await this.apiGet("/sites");
    t.ok && (this._sites = await t.json());
  } catch {
  }
}, _e = function(t) {
  this._site = t.target.value, n(this, u, ct).call(this), n(this, u, lt).call(this);
}, xe = function() {
  return this._site ? `&site=${encodeURIComponent(this._site)}` : "";
}, ye = function() {
  return this._sites.length < 2 ? "" : s`
      <div class="toolbar">
        <select aria-label="Site" class="site-select" .value=${this._site} @change=${n(this, u, _e)}>
          ${this._sites.map((t) => s`<option value=${t.isDefault ? "" : t.key} ?selected=${(t.isDefault ? "" : t.key) === this._site}>${t.name}</option>`)}
        </select>
      </div>
    `;
}, we = function() {
  n(this, u, ct).call(this);
}, ke = function(t) {
  this._period = t, n(this, u, lt).call(this);
}, Se = function(t) {
  this._range = t, n(this, u, lt).call(this);
}, x = function() {
  return le(this._period, this._range) + o(this, u, xe);
}, /** Refetches everything that depends on the period; nothing while a custom range is invalid (the picker says why). */
lt = function() {
  this._period === "Custom" && Qt(this._range) || (this._loadState = "loading", this._topPagesState = "loading", n(this, u, Nt).call(this), n(this, u, Ct).call(this), n(this, u, Ut).call(this), n(this, u, Rt).call(this), n(this, u, Mt).call(this), n(this, u, Pt).call(this), n(this, u, qt).call(this), n(this, u, zt).call(this), n(this, u, Tt).call(this));
}, G = new WeakMap(), Tt = async function() {
  const t = ++f(this, G)._;
  this._attentionState = "loading";
  try {
    const e = await this.apiGetLatest("attention", `/attention?${o(this, u, x)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, G)) return;
    this._attention = i, this._attentionState = "loaded";
  } catch (e) {
    if (t !== o(this, G)) return;
    this._attentionError = e instanceof Error ? e.message : "Unknown error", this._attentionState = "error";
  }
}, Ee = function() {
  if (this._attentionState === "error") return s`<p class="error">Could not load pages that need attention: ${this._attentionError}</p>`;
  if (this._attention === null) return s`<p class="muted">Judging pages&hellip;</p>`;
  const { covered: t, pages: e } = this._attention, i = t === 1 ? "page" : "pages";
  return t === 0 ? s`<p class="muted attention-empty">No page traffic to judge in this period.</p>` : s`
      <p class="muted attention-note">
        ${e.length === 0 ? `None of the ${t.toLocaleString()} most visited ${i} in this period and the one before needs attention.` : `Based on the ${t.toLocaleString()} most visited ${i} in this period and the one before.`}
      </p>
      ${e.length === 0 ? "" : s`<ul class="attention" aria-busy=${this._attentionState === "loading"}>
            ${e.map(
    (l) => {
      var h;
      return s`
                <li data-level=${l.status.level}>
                  ${ve(l.status.level)}
                  <span class="page">${l.editUrl ? s`<a href=${l.editUrl}>${l.url}</a>` : l.url}</span>
                  <span class="muted reason">${((h = l.status.reasons[0]) == null ? void 0 : h.text) ?? ""}</span>
                </li>
              `;
    }
  )}
          </ul>`}
    `;
}, j = new WeakMap(), Ut = async function() {
  const t = ++f(this, j)._;
  this._visitsState = "loading";
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?${o(this, u, x)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, j)) return;
    this._visits = i, this._visitsState = "loaded";
  } catch (e) {
    if (t !== o(this, j)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error", this._visitsState = "error";
  }
}, H = new WeakMap(), Rt = async function() {
  const t = ++f(this, H)._;
  this._sourcesState = "loading";
  try {
    const e = await this.apiGetLatest("sources", `/sources?${o(this, u, x)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, H)) return;
    this._sources = i, this._sourcesState = "loaded";
  } catch (e) {
    if (t !== o(this, H)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error", this._sourcesState = "error";
  }
}, F = new WeakMap(), Mt = async function() {
  const t = ++f(this, F)._;
  this._goalsState = "loading";
  try {
    const e = await this.apiGetLatest("goals", `/goals?${o(this, u, x)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, F)) return;
    this._goals = i, this._goalsState = "loaded";
  } catch (e) {
    if (t !== o(this, F)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error", this._goalsState = "error";
  }
}, I = new WeakMap(), Pt = async function() {
  const t = ++f(this, I)._;
  this._eventsState = "loading";
  try {
    const e = await this.apiGetLatest("events", `/events?${o(this, u, x)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, I)) return;
    this._events = i, this._eventsState = "loaded";
  } catch (e) {
    if (t !== o(this, I)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error", this._eventsState = "error";
  }
}, W = new WeakMap(), qt = async function() {
  const t = ++f(this, W)._;
  this._searchState = "loading";
  try {
    const e = await this.apiGetLatest("site-search", `/site-search?${o(this, u, x)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, W)) return;
    this._search = i, this._searchState = "loaded";
  } catch (e) {
    if (t !== o(this, W)) return;
    this._searchError = e instanceof Error ? e.message : "Unknown error", this._searchState = "error";
  }
}, Y = new WeakMap(), zt = async function() {
  const t = ++f(this, Y)._;
  this._audienceState = "loading";
  try {
    const e = await this.apiGetLatest("audience", `/audience?${o(this, u, x)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, Y)) return;
    this._audience = i, this._audienceState = "loaded";
  } catch (e) {
    if (t !== o(this, Y)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error", this._audienceState = "error";
  }
}, K = new WeakMap(), Nt = async function() {
  const t = ++f(this, K)._;
  try {
    const e = await this.apiGetLatest("analytics", `/analytics?${o(this, u, x)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, K)) return;
    this._summary = i, this._loadState = "loaded";
  } catch (e) {
    if (t !== o(this, K)) return;
    this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
  }
}, q = new WeakMap(), ct = async function() {
  const t = ++f(this, q)._;
  this._liveLoading = !0, this._liveError = "";
  try {
    const e = await this.apiGet(`/live${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`, { cache: "no-store" });
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, q)) return;
    this._live = i;
  } catch (e) {
    if (t !== o(this, q)) return;
    this._liveError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === o(this, q) && (this._liveLoading = !1);
  }
}, X = new WeakMap(), Ct = async function() {
  const t = ++f(this, X)._;
  try {
    const e = await this.apiGetLatest("top-pages", `/top-pages?${o(this, u, x)}&count=10`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, X)) return;
    this._topPages = i, this._topPagesState = "loaded";
  } catch (e) {
    if (t !== o(this, X)) return;
    this._topPagesError = e instanceof Error ? e.message : "Unknown error", this._topPagesState = "error";
  }
}, Le = function() {
  var t;
  return s`
      <div class="live ${this._liveLoading ? "is-loading" : ""}" aria-live="polite" aria-busy=${this._liveLoading}>
        <span class="live-dot" aria-hidden="true"></span>
        <div class="live-body">
          ${this._liveError ? s`<span class="error">Live count unavailable: ${this._liveError}</span>` : s`<span class="value">${this._live ? this._live.visitors.toLocaleString() : "–"}</span>`}
          <span class="label">Visitors right now &middot; last ${((t = this._live) == null ? void 0 : t.lastMinutes) ?? 30} min</span>
        </div>
        <button @click=${n(this, u, we)} ?disabled=${this._liveLoading}>
          ${this._liveLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    `;
}, Te = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Unique visitors", value: t.uniqueVisitors, previous: e == null ? void 0 : e.uniqueVisitors, kind: "count", missing: ae },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on site", value: t.avgTimeOnSiteSeconds, previous: e == null ? void 0 : e.avgTimeOnSiteSeconds, kind: "duration" },
    { label: "Goals converted", value: t.goalsConverted, previous: e == null ? void 0 : e.goalsConverted, kind: "count" }
  ];
}, dt.properties = {
  ...J.properties,
  _loadState: { state: !0 },
  _summary: { state: !0 },
  _errorMessage: { state: !0 },
  _period: { state: !0 },
  _range: { state: !0 },
  _sites: { state: !0 },
  _site: { state: !0 },
  _topPagesState: { state: !0 },
  _topPages: { state: !0 },
  _topPagesError: { state: !0 },
  _live: { state: !0 },
  _visitsState: { state: !0 },
  _visits: { state: !0 },
  _visitsError: { state: !0 },
  _sourcesState: { state: !0 },
  _goalsState: { state: !0 },
  _goals: { state: !0 },
  _goalsError: { state: !0 },
  _eventsState: { state: !0 },
  _events: { state: !0 },
  _eventsError: { state: !0 },
  _searchState: { state: !0 },
  _search: { state: !0 },
  _searchError: { state: !0 },
  _audienceState: { state: !0 },
  _audience: { state: !0 },
  _audienceError: { state: !0 },
  _sources: { state: !0 },
  _sourcesError: { state: !0 },
  _liveLoading: { state: !0 },
  _liveError: { state: !0 },
  _attentionState: { state: !0 },
  _attention: { state: !0 },
  _attentionError: { state: !0 }
}, dt.styles = [
  me,
  $e,
  b`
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
  `
];
let Lt = dt;
const gs = ["Last7Days", "Last30Days", "ThisMonth"];
var Q, z, N, p, w, Dt, Ue, Re, Me, C, Pe, qe, A, ze, Ne, D, Ce, Ae, k, Bt, De, Be, Oe, Ot, Ve, Ge;
const pt = class pt extends J {
  constructor() {
    super();
    g(this, p);
    /** Guards against a slow response for an earlier page or period overwriting a newer one. */
    g(this, Q, 0);
    g(this, z, 0);
    g(this, N, 0);
    g(this, C, 0);
    g(this, A, 0);
    g(this, D, 0);
    g(this, k, 0);
    this.pageUrl = void 0, this.site = void 0, this.siteName = void 0, this._period = ue, this._range = ne(), this._loadState = "loading", this._page = null, this._errorMessage = "", this._visits = null, this._visitsLoading = !1, this._visitsError = "", this._sources = null, this._sourcesLoading = !1, this._sourcesError = "", this._goals = null, this._goalsLoading = !1, this._goalsError = "", this._events = null, this._eventsLoading = !1, this._eventsError = "", this._audience = null, this._audienceLoading = !1, this._audienceError = "", this._flowRequested = !1, this._flow = null, this._flowLoading = !1, this._flowError = "";
  }
  updated(t) {
    if (t.has("apiBase") && this.checkSetup(), t.has("pageUrl") || t.has("site") || t.has("_period") || t.has("_range") || t.has("apiBase")) {
      if (this._period === "Custom" && Qt(this._range)) return;
      n(this, p, Ue).call(this), n(this, p, Re).call(this), n(this, p, Me).call(this), n(this, p, Pe).call(this), n(this, p, ze).call(this), n(this, p, Ce).call(this), t.has("pageUrl") ? (f(this, k)._++, this._flowRequested = !1, this._flow = null, this._flowError = "", this._flowLoading = !1) : this._flowRequested && n(this, p, Bt).call(this);
    }
  }
  /** Performance only: the SEO, Accessibility and AI tabs return if and when those features are built (US-1177). */
  render() {
    return this._setupProblems.length ? fe(this._setupProblems) : n(this, p, Ge).call(this);
  }
};
Q = new WeakMap(), z = new WeakMap(), N = new WeakMap(), p = new WeakSet(), w = function() {
  return le(this._period, this._range) + (this.site ? `&site=${encodeURIComponent(this.site)}` : "");
}, Dt = function() {
  return this._period === "Custom" ? Xt(this._range) > 1 : gs.includes(this._period);
}, Ue = async function() {
  const t = ++f(this, Q)._;
  if (this.pageUrl) {
    this._loadState = "loading";
    try {
      const e = await this.apiGetLatest("page", `/page?url=${encodeURIComponent(this.pageUrl)}&${o(this, p, w)}`);
      if (!e.ok) throw new Error(`HTTP ${e.status}`);
      const i = await e.json();
      if (t !== o(this, Q)) return;
      this._page = i, this._loadState = "loaded";
    } catch (e) {
      if (t !== o(this, Q)) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
    }
  }
}, Re = async function() {
  const t = ++f(this, z)._;
  if (this._visitsError = "", !this.pageUrl || !o(this, p, Dt)) {
    this._visits = null;
    return;
  }
  this._visitsLoading = !0;
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?url=${encodeURIComponent(this.pageUrl)}&${o(this, p, w)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, z)) return;
    this._visits = i;
  } catch (e) {
    if (t !== o(this, z)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === o(this, z) && (this._visitsLoading = !1);
  }
}, Me = async function() {
  const t = ++f(this, N)._;
  if (this._sourcesError = "", !this.pageUrl) {
    this._sources = null;
    return;
  }
  this._sourcesLoading = !0;
  try {
    const e = await this.apiGetLatest("sources", `/sources?url=${encodeURIComponent(this.pageUrl)}&${o(this, p, w)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, N)) return;
    this._sources = i;
  } catch (e) {
    if (t !== o(this, N)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === o(this, N) && (this._sourcesLoading = !1);
  }
}, C = new WeakMap(), Pe = async function() {
  const t = ++f(this, C)._;
  if (this._goalsError = "", !this.pageUrl) {
    this._goals = null;
    return;
  }
  this._goalsLoading = !0;
  try {
    const e = await this.apiGetLatest("goals", `/goals?url=${encodeURIComponent(this.pageUrl)}&${o(this, p, w)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, C)) return;
    this._goals = i;
  } catch (e) {
    if (t !== o(this, C)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === o(this, C) && (this._goalsLoading = !1);
  }
}, qe = function() {
  const t = s`<h3>Goals</h3>`;
  return this._goalsError ? s`${t}<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals ? s`${t}<content-intelligence-goals page .goals=${this._goals} ?loading=${this._goalsLoading}></content-intelligence-goals>` : s`${t}<p class="muted goals-loading">Loading goals&hellip; the first time for a page can take up to a minute while Matomo processes it.</p>`;
}, A = new WeakMap(), ze = async function() {
  const t = ++f(this, A)._;
  if (this._eventsError = "", !this.pageUrl) {
    this._events = null;
    return;
  }
  this._eventsLoading = !0;
  try {
    const e = await this.apiGetLatest("events", `/events?url=${encodeURIComponent(this.pageUrl)}&${o(this, p, w)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, A)) return;
    this._events = i;
  } catch (e) {
    if (t !== o(this, A)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === o(this, A) && (this._eventsLoading = !1);
  }
}, Ne = function() {
  const t = s`<h3>Events</h3>`;
  return this._eventsError ? s`${t}<p class="error">Could not load events: ${this._eventsError}</p>` : this._events ? s`${t}<content-intelligence-events page .events=${this._events} ?loading=${this._eventsLoading}></content-intelligence-events>` : s`${t}<p class="muted events-loading">Loading events&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, D = new WeakMap(), Ce = async function() {
  const t = ++f(this, D)._;
  if (this._audienceError = "", !this.pageUrl) {
    this._audience = null;
    return;
  }
  this._audienceLoading = !0;
  try {
    const e = await this.apiGetLatest("audience", `/audience?url=${encodeURIComponent(this.pageUrl)}&${o(this, p, w)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== o(this, D)) return;
    this._audience = i;
  } catch (e) {
    if (t !== o(this, D)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === o(this, D) && (this._audienceLoading = !1);
  }
}, Ae = function() {
  const t = s`<h3>Devices and locations</h3>`;
  return this._audienceError ? s`${t}<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience ? s`${t}<content-intelligence-audience page .audience=${this._audience} ?loading=${this._audienceLoading}></content-intelligence-audience>` : s`${t}<p class="muted audience-loading">Loading devices and locations&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, k = new WeakMap(), Bt = async function() {
  const t = ++f(this, k)._;
  if (this._flowRequested = !0, this._flowError = "", !!this.pageUrl) {
    this._flowLoading = !0;
    try {
      const e = await this.apiGetLatest("page-flow", `/page-flow?url=${encodeURIComponent(this.pageUrl)}&${o(this, p, w)}`);
      if (!e.ok) {
        const l = await e.json().catch(() => null);
        throw new Error((l == null ? void 0 : l.detail) ?? `HTTP ${e.status}`);
      }
      const i = await e.json();
      if (t !== o(this, k)) return;
      this._flow = i;
    } catch (e) {
      if (t !== o(this, k)) return;
      this._flowError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      t === o(this, k) && (this._flowLoading = !1);
    }
  }
}, De = function() {
  const t = s`<h3>Page flow</h3>`;
  return this._flowRequested ? this._flowError ? s`${t}<p class="error flow-error">Could not load the page flow: ${this._flowError}</p>` : this._flow ? s`${t}<content-intelligence-page-flow .flow=${this._flow} ?loading=${this._flowLoading}></content-intelligence-page-flow>` : s`${t}<p class="muted flow-loading">Loading the page flow&hellip; this can take up to half a minute.</p>` : s`${t}
        <p class="muted flow-intro">Where visitors came from and went next. Matomo works this out from raw visit data, which can take up to half a minute for a long period.</p>
        <button class="show-flow" @click=${() => n(this, p, Bt).call(this)}>Show page flow</button>`;
}, Be = function() {
  const t = s`<h3>Where visitors came from</h3>`;
  return this._sourcesError ? s`${t}<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources ? s`${t}
      <content-intelligence-sources entry-page .sources=${this._sources} ?loading=${this._sourcesLoading}></content-intelligence-sources>` : s`${t}<p class="muted sources-loading">Loading traffic sources&hellip; the first time for a page can take a few seconds.</p>`;
}, Oe = function() {
  return o(this, p, Dt) ? this._visitsError ? s`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits ? s`<h3>Visits per day</h3>
      <content-intelligence-visits-chart .series=${this._visits} ?loading=${this._visitsLoading}></content-intelligence-visits-chart>` : s`<p class="muted">Loading visits over time&hellip;</p>` : "";
}, /** The badge with every reason visible, no click needed; NotEnoughData is shown as such, never as healthy. */
Ot = function(t) {
  return t ? s`
      <div class="page-status">
        ${ve(t.level)}
        <ul class="status-reasons">
          ${t.reasons.map((e) => s`<li data-code=${e.code}>${e.text}</li>`)}
        </ul>
      </div>
    ` : "";
}, Ve = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on page", value: t.avgTimeOnPageSeconds, previous: e == null ? void 0 : e.avgTimeOnPageSeconds, kind: "duration" },
    { label: "Exit rate", value: t.exitRate, previous: e == null ? void 0 : e.exitRate, kind: "rate" }
  ];
}, Ge = function() {
  return this.pageUrl === void 0 ? s`<p class="muted">Loading page&hellip;</p>` : this.pageUrl === "" ? s`<p class="muted no-url">Publish this page to see its analytics.</p>` : s`
      <p class="muted page-url">${this.pageUrl}</p>
      ${this.siteName ? s`<p class="muted site-name">Site: ${this.siteName}</p>` : ""}
      ${ce(this._period, this._range, (t) => this._period = t, (t) => this._range = t)}
      ${this._loadState === "loading" ? s`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? s`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : this._page.hasData ? s`
            ${n(this, p, Ot).call(this, this._page.status)}
            ${this._page.previous ? s`<p class="muted compare-note">${he(this._period, this._range)}</p>` : ""}
            ${ge(n(this, p, Ve).call(this, this._page))}
            ${n(this, p, Oe).call(this)}
            ${n(this, p, Be).call(this)}
            ${n(this, p, qe).call(this)}
            ${n(this, p, Ne).call(this)}
            ${n(this, p, Ae).call(this)}
            ${n(this, p, De).call(this)}
          ` : s`${n(this, p, Ot).call(this, this._page.status)}<p class="muted no-data">No analytics for this page in this period.</p>`}
    `;
}, pt.properties = {
  ...J.properties,
  pageUrl: { type: String, attribute: "page-url" },
  site: { type: String },
  siteName: { type: String, attribute: "site-name" },
  _period: { state: !0 },
  _range: { state: !0 },
  _loadState: { state: !0 },
  _page: { state: !0 },
  _errorMessage: { state: !0 },
  _visits: { state: !0 },
  _visitsLoading: { state: !0 },
  _visitsError: { state: !0 },
  _sources: { state: !0 },
  _sourcesLoading: { state: !0 },
  _sourcesError: { state: !0 },
  _goals: { state: !0 },
  _goalsLoading: { state: !0 },
  _goalsError: { state: !0 },
  _events: { state: !0 },
  _eventsLoading: { state: !0 },
  _eventsError: { state: !0 },
  _audience: { state: !0 },
  _audienceLoading: { state: !0 },
  _audienceError: { state: !0 },
  _flowRequested: { state: !0 },
  _flow: { state: !0 },
  _flowLoading: { state: !0 },
  _flowError: { state: !0 }
}, pt.styles = [
  me,
  $e,
  b`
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
    `
];
let At = pt;
const M = [
  { key: "visits", label: "Visits", color: "var(--ci-series-1, #2a78d6)" },
  { key: "pageViews", label: "Page views", color: "var(--ci-series-2, #eb6834)" }
], nt = 220, m = { top: 12, right: 56, bottom: 28, left: 48 }, fs = 14;
function ms(r) {
  const [a, t, e, i, l] = r.split(/[-T:]/).map(Number);
  return new Date(a, t - 1, e, i, l);
}
function et(r, a) {
  const t = ms(r);
  return a === "hour" ? `${String(t.getHours()).padStart(2, "0")}:00` : t.toLocaleDateString(void 0, { day: "numeric", month: "short" });
}
function vs(r) {
  if (r <= 0) return { top: 4, step: 1 };
  const a = r / 4, t = 10 ** Math.floor(Math.log10(a)), e = [1, 2, 5, 10].map((i) => i * t).find((i) => i >= a);
  return { top: Math.ceil(r / e) * e, step: e };
}
function $s(r, a) {
  return a >= 1e4 && r > 0 ? `${Math.round(r / 1e3)}K` : r.toLocaleString();
}
var st, T, je, He, Fe;
const gt = class gt extends U {
  constructor() {
    super();
    g(this, T);
    g(this, st, new ResizeObserver(([t]) => this._width = Math.round(t.contentRect.width)));
    this.series = null, this.loading = !1, this._width = 0, this._active = null;
  }
  connectedCallback() {
    super.connectedCallback(), o(this, st).observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), o(this, st).disconnect();
  }
  willUpdate(t) {
    t.has("series") && (this._active = null);
  }
  render() {
    const t = this.series;
    if (!t) return s``;
    const e = t.points;
    if (e.every((d) => d.visits === 0 && d.pageViews === 0))
      return s`<p class="muted no-visits">No visits in this period.</p>`;
    const i = Math.max(this._width, 280), l = i - m.left - m.right, h = nt - m.top - m.bottom, { top: c, step: v } = vs(Math.max(...e.map((d) => Math.max(d.visits, d.pageViews)))), y = (d) => m.top + h - d / c * h, R = (d) => n(this, T, je).call(this, d, e.length, l), Ke = Array.from({ length: Math.round(c / v) + 1 }, (d, $) => $ * v), Xe = Math.max(1, Math.ceil(e.length / Math.max(2, Math.floor(l / 64)))), Qe = e.map((d, $) => ({ i: $, text: et(d.start, t.interval) })).filter(({ i: d }) => d % Xe === 0), wt = e[e.length - 1], kt = M.map((d) => ({ ...d, value: wt[d.key], y: y(wt[d.key]) })), Ze = Math.abs(kt[0].y - kt[1].y) >= fs, _ = this._active, Jt = t.interval === "hour" ? "hour" : "day", te = (d) => e.reduce(($, St) => $ + St[d], 0).toLocaleString(), Je = `Visits and page views per ${Jt}, ${et(e[0].start, t.interval)} to ${et(wt.start, t.interval)}: ${te("visits")} visits and ${te("pageViews")} page views in total. Use the arrow keys to read each ${Jt}.`, ts = _ === null ? 0 : Math.min(Math.max(R(_) + 12, 0), i - 150);
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <div class="legend">
          ${M.map((d) => s`<span><span class="key" style="background:${d.color}"></span>${d.label}</span>`)}
        </div>
        <svg width=${i} height=${nt} role="img" tabindex="0" aria-label=${Je}
          @pointermove=${(d) => n(this, T, He).call(this, d, e.length, l)}
          @pointerleave=${() => this._active = null}
          @keydown=${(d) => n(this, T, Fe).call(this, d, e.length)}
          @blur=${() => this._active = null}>
          ${Ke.map((d) => O`
            <line class="grid" x1=${m.left} x2=${m.left + l} y1=${y(d)} y2=${y(d)}></line>
            <text class="axis-text" x=${m.left - 8} y=${y(d)} text-anchor="end" dominant-baseline="middle">${$s(d, c)}</text>
          `)}
          ${Qe.map(({ i: d, text: $ }) => O`
            <text class="axis-text x-label" x=${R(d)} y=${nt - 8} text-anchor="middle">${$}</text>
          `)}
          ${[...M].reverse().map((d) => O`
            <polyline class="line line-${d.key}" fill="none" stroke=${d.color} stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round"
              points=${e.map(($, St) => `${R(St)},${y($[d.key])}`).join(" ")}></polyline>
          `)}
          ${Ze ? kt.map((d) => O`
            <text class="end-label" x=${R(e.length - 1) + 8} y=${d.y} dominant-baseline="middle">${d.value.toLocaleString()}</text>
          `) : ""}
          ${_ === null ? "" : O`
            <line class="crosshair" x1=${R(_)} x2=${R(_)} y1=${m.top} y2=${m.top + h}></line>
            ${M.map((d) => O`<circle class="dot" cx=${R(_)} cy=${y(e[_][d.key])} r="4" fill=${d.color}></circle>`)}
          `}
          <rect x=${m.left - 8} y="0" width=${l + 16} height=${nt} fill="transparent"></rect>
        </svg>
        ${_ === null ? "" : s`
          <div class="tooltip" style="left:${ts}px; top:${m.top + 24}px" role="status">
            <div>${et(e[_].start, t.interval)}</div>
            ${M.map((d) => s`
              <div><span class="key" style="background:${d.color}"></span><strong>${e[_][d.key].toLocaleString()}</strong> ${d.label}</div>
            `)}
          </div>
        `}
      </div>
      <details>
        <summary>Show figures</summary>
        <table>
          <thead><tr><th>${t.interval === "hour" ? "Hour" : "Day"}</th>${M.map((d) => s`<th>${d.label}</th>`)}</tr></thead>
          <tbody>
            ${e.map((d) => s`<tr><td>${et(d.start, t.interval)}</td>${M.map(($) => s`<td>${d[$.key].toLocaleString()}</td>`)}</tr>`)}
          </tbody>
        </table>
      </details>
    `;
  }
};
st = new WeakMap(), T = new WeakSet(), je = function(t, e, i) {
  return m.left + (e === 1 ? i / 2 : t / (e - 1) * i);
}, He = function(t, e, i) {
  const l = t.currentTarget.getBoundingClientRect().left, h = e === 1 ? 0 : (t.clientX - l - m.left) / i;
  this._active = Math.max(0, Math.min(e - 1, Math.round(h * (e - 1))));
}, Fe = function(t, e) {
  const i = { ArrowRight: 1, ArrowLeft: -1 };
  if (t.key === "Home") this._active = 0;
  else if (t.key === "End") this._active = e - 1;
  else if (t.key in i) this._active = Math.max(0, Math.min(e - 1, (this._active ?? -i[t.key]) + i[t.key]));
  else if (t.key === "Escape") this._active = null;
  else return;
  t.preventDefault();
}, gt.properties = {
  series: { attribute: !1 },
  loading: { type: Boolean },
  _width: { state: !0 },
  _active: { state: !0 }
}, gt.styles = b`
    :host {
      display: block;
      max-width: 900px;
    }

    .frame {
      position: relative;
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .legend {
      display: flex;
      gap: 16px;
      margin-bottom: 8px;
      font-size: 0.85rem;
      color: var(--uui-color-text, #1a1a1a);
    }

    .legend span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .key {
      width: 14px;
      height: 2px;
      border-radius: 1px;
    }

    svg {
      display: block;
      overflow: visible;
    }

    svg:focus-visible {
      outline: 2px solid var(--uui-color-focus, #3879ff);
      outline-offset: 2px;
    }

    .grid {
      stroke: var(--uui-color-border, #e0e0e0);
      stroke-width: 1;
    }

    .axis-text {
      font-size: 11px;
      fill: var(--uui-color-text-alt, #6f6f72);
      font-variant-numeric: tabular-nums;
    }

    .end-label {
      font-size: 11px;
      font-weight: 600;
      fill: var(--uui-color-text, #1a1a1a);
    }

    .crosshair {
      stroke: var(--uui-color-text-alt, #6f6f72);
      stroke-width: 1;
    }

    .dot {
      stroke: var(--uui-color-surface, #fff);
      stroke-width: 2;
    }

    .tooltip {
      position: absolute;
      top: 0;
      pointer-events: none;
      background: var(--uui-color-surface, #fff);
      border: 1px solid var(--uui-color-border, #e0e0e0);
      border-radius: 4px;
      padding: 6px 10px;
      font-size: 0.8rem;
      white-space: nowrap;
      box-shadow: 0 2px 6px rgb(0 0 0 / 0.12);
      color: var(--uui-color-text-alt, #6f6f72);
    }

    .tooltip div {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .tooltip strong {
      color: var(--uui-color-text, #1a1a1a);
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    details {
      margin-top: 8px;
      font-size: 0.85rem;
    }

    summary {
      cursor: pointer;
      color: var(--uui-color-text-alt, #6f6f72);
    }

    table {
      border-collapse: collapse;
      margin-top: 8px;
    }

    th,
    td {
      padding: 4px 12px;
      text-align: right;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-variant-numeric: tabular-nums;
    }

    th:first-child,
    td:first-child {
      text-align: left;
    }
  `;
let Vt = gt;
const Ie = {
  search: "Search engines",
  direct: "Direct",
  websites: "Websites",
  social: "Social networks",
  aiassistants: "AI assistants",
  campaigns: "Campaigns",
  other: "Other"
};
var Z, ut;
const ft = class ft extends U {
  constructor() {
    super();
    g(this, Z);
    this.sources = null, this.loading = !1, this.entryPage = !1;
  }
  render() {
    const t = this.sources;
    if (!t) return s``;
    if (t.totalVisits === 0)
      return s`<p class="muted no-sources">${this.entryPage ? "No visits started on this page in this period." : "No visits in this period."}</p>`;
    const e = [...t.channels].sort((h, c) => c.visits - h.visits), i = Math.max(...e.map((h) => h.visits)), l = (h) => `${h.toLocaleString()} ${h === 1 ? "visit" : "visits"}`;
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">${this.entryPage ? `${l(t.totalVisits)} started on this page.` : `${l(t.totalVisits)} in total.`}</p>
        <ul class="channels" aria-label="Visits by channel">
          ${e.map(
      (h) => s`
              <li class="channel" data-channel=${h.channel}>
                <span class="name">${Ie[h.channel]}</span>
                <span class="track" aria-hidden="true">
                  <span class="bar ${h.visits === 0 ? "zero" : ""}" style="display:block; width:${h.visits / i * 100}%"></span>
                </span>
                <span class="figure"><strong>${h.share.toFixed(1)}%</strong> <span class="count">(${h.visits.toLocaleString()})</span></span>
              </li>
            `
    )}
        </ul>
        <div class="lists">
          ${n(this, Z, ut).call(this, "Top websites", "websites", t.websites, "No visits from other websites in this period.")}
          ${n(this, Z, ut).call(this, "Campaigns", "campaigns", t.campaigns, "No campaign visits in this period.")}
          ${t.aiAssistantsAvailable === !1 ? s`<section class="ai-assistants"><h4>AI assistants</h4>
                <p class="muted empty ai-unavailable">Not reported by this Matomo (AI assistants need Matomo 5.5 or later).</p></section>` : t.aiAssistants ? n(this, Z, ut).call(this, "AI assistants", "ai-assistants", t.aiAssistants, "No visits from AI assistants in this period.") : ""}
        </div>
      </div>
    `;
  }
};
Z = new WeakSet(), ut = function(t, e, i, l) {
  return s`
      <section class=${e}>
        <h4>${t}</h4>
        ${i.length === 0 ? s`<p class="muted empty">${l}</p>` : s`<ol>
              ${i.map((h) => s`<li><span class="name">${h.name}</span><span class="visits">${h.visits.toLocaleString()}</span></li>`)}
            </ol>`}
      </section>
    `;
}, ft.properties = {
  sources: { attribute: !1 },
  loading: { type: Boolean },
  entryPage: { type: Boolean, attribute: "entry-page" }
}, ft.styles = b`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    .total {
      margin: 0 0 12px;
      font-size: 0.85rem;
    }

    .channels {
      list-style: none;
      margin: 0 0 20px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .channels li {
      display: grid;
      grid-template-columns: 8.5rem minmax(60px, 1fr) 7.5rem;
      align-items: center;
      gap: 12px;
      font-size: 0.9rem;
    }

    .track {
      height: 10px;
    }

    .bar {
      height: 100%;
      min-width: 2px;
      border-radius: 0 4px 4px 0;
      background: var(--ci-series-1, #2a78d6);
    }

    .bar.zero {
      min-width: 0;
    }

    .figure {
      font-size: 0.85rem;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }

    .figure .count {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    .lists {
      display: flex;
      flex-wrap: wrap;
      gap: 16px 48px;
    }

    .lists section {
      flex: 1 1 220px;
    }

    h4 {
      margin: 0 0 8px;
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    ol {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    ol li {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    ol .name {
      overflow-wrap: anywhere;
    }

    ol .visits {
      font-variant-numeric: tabular-nums;
    }

    p.empty {
      margin: 0;
      font-size: 0.9rem;
    }
  `;
let Gt = ft;
const re = "Set them up in Matomo under Goals → Manage goals to see their conversions here.", oe = (r) => r.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), mt = class mt extends U {
  constructor() {
    super(), this.goals = null, this.loading = !1, this.page = !1;
  }
  render() {
    var i;
    const a = this.goals;
    if (!a) return s``;
    if (!a.configured && a.goals.length === 0)
      return s`<p class="muted no-goals">No goals are set up in Matomo for this site. ${re}</p>`;
    const t = a.goals.some((l) => l.revenue > 0), e = E({ value: a.conversions, previous: (i = a.previous) == null ? void 0 : i.conversions, kind: "count" });
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        ${this.page ? s`<p class="muted attribution">Conversions in visits that viewed this page: a conversion counts for every page its visit viewed.</p>` : ""}
        ${this.page && a.conversions === 0 ? s`<p class="muted no-conversions">No conversions in visits that viewed this page in this period.</p>` : s`
              <p class="summary">
                <strong>${a.conversions.toLocaleString()}</strong> ${a.conversions === 1 ? "conversion" : "conversions"}${e}
                <span class="muted">&middot; ${a.conversionRate.toFixed(2)}% conversion rate${a.revenue > 0 ? s` &middot; ${oe(a.revenue)} revenue` : ""}</span>
              </p>
              <table class="goals">
                <thead>
                  <tr>
                    <th>Goal</th>
                    <th class="numeric">Conversions</th>
                    <th class="numeric">Conversion rate</th>
                    ${t ? s`<th class="numeric">Revenue</th>` : ""}
                  </tr>
                </thead>
                <tbody>
                  ${a.goals.map(
      (l) => s`
                      <tr data-goal=${l.id}>
                        <td class="name">${l.name}</td>
                        <td class="numeric">${l.conversions.toLocaleString()}${E({ value: l.conversions, previous: l.previousConversions, kind: "count" })}</td>
                        <td class="numeric">${l.conversionRate.toFixed(2)}%</td>
                        ${t ? s`<td class="numeric">${oe(l.revenue)}</td>` : ""}
                      </tr>
                    `
    )}
                </tbody>
              </table>
            `}
        ${a.configured ? "" : s`<p class="muted no-goals-hint">No other goals are set up in Matomo for this site. ${re}</p>`}
      </div>
    `;
  }
};
mt.properties = {
  goals: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, mt.styles = b`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .summary strong {
      font-size: 1.1rem;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      background: var(--uui-color-surface, #fff);
    }

    th,
    td {
      text-align: left;
      padding: 8px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    th {
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .no-goals-hint {
      margin-top: 12px;
    }

    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .trend {
      font-size: 0.8rem;
      font-weight: 600;
      margin-left: 6px;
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
  `;
let jt = mt;
const bs = "Events come from Matomo event tracking, for example a form's submit sent as category Form, action Submit.", vt = class vt extends U {
  constructor() {
    super(), this.events = null, this.loading = !1, this.page = !1;
  }
  render() {
    var l, h;
    const a = this.events;
    if (!a) return s``;
    const t = (c) => s`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${c}</div>`;
    if (a.total === 0)
      return t(
        this.page ? s`<p class="muted no-events">No events were sent from this page in this period.</p>` : s`<p class="muted no-events">No events were recorded in this period. ${bs}</p>`
      );
    const e = a.events.some((c) => c.value > 0), i = a.highlightCategories;
    return t(s`
      ${this.page ? s`<p class="muted attribution">Events sent from this page.</p>` : ""}
      <p class="summary">
        <strong>${a.total.toLocaleString()}</strong> ${a.total === 1 ? "event" : "events"}${E({ value: a.total, previous: (l = a.previous) == null ? void 0 : l.total, kind: "count" })}
        ${i.length > 0 ? s`<span class="highlighted-total"
              >&middot; <strong>${a.highlightedEvents.toLocaleString()}</strong> ${i.join(", ")}${E({
      value: a.highlightedEvents,
      previous: (h = a.previous) == null ? void 0 : h.highlightedEvents,
      kind: "count"
    })}</span
            >` : ""}
      </p>
      <table class="events">
        <thead>
          <tr>
            <th>Category</th>
            <th>Action</th>
            <th class="numeric">Events</th>
            <th class="numeric">Visits</th>
            ${e ? s`<th class="numeric">Value</th>` : ""}
          </tr>
        </thead>
        <tbody>
          ${a.events.map(
      (c) => s`
              <tr class=${c.highlighted ? "highlighted" : ""} data-event=${`${c.category}/${c.action}`}>
                <td class="category">${c.category}${c.highlighted ? s`<span class="tag">conversion-like</span>` : ""}</td>
                <td class="action">${c.action}</td>
                <td class="numeric">${c.events.toLocaleString()}${E({ value: c.events, previous: c.previousEvents, kind: "count" })}</td>
                <td class="numeric">${c.visits.toLocaleString()}</td>
                ${e ? s`<td class="numeric">${c.value.toLocaleString()}</td>` : ""}
              </tr>
            `
    )}
        </tbody>
      </table>
      ${a.names.length > 0 ? s`
            <h4>Top event names</h4>
            <table class="names">
              <thead>
                <tr>
                  <th>Name</th>
                  <th class="numeric">Events</th>
                </tr>
              </thead>
              <tbody>
                ${a.names.map((c) => s`<tr><td>${c.name}</td><td class="numeric">${c.events.toLocaleString()}</td></tr>`)}
              </tbody>
            </table>
          ` : ""}
    `);
  }
};
vt.properties = {
  events: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, vt.styles = b`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .summary strong {
      font-size: 1.1rem;
    }

    h4 {
      margin: 16px 0 8px;
      font-size: 0.9rem;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      background: var(--uui-color-surface, #fff);
    }

    th,
    td {
      text-align: left;
      padding: 8px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    th {
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    tr.highlighted td {
      background: var(--uui-color-surface-alt, #f3f3f5);
    }

    .tag {
      display: inline-block;
      margin-left: 6px;
      padding: 0 6px;
      border-radius: 4px;
      border: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.75rem;
      color: var(--uui-color-text-alt, #6f6f72);
      white-space: nowrap;
    }

    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .trend {
      font-size: 0.8rem;
      font-weight: 600;
      margin-left: 6px;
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
  `;
let Ht = vt;
const _s = "Turn it on in Matomo under Administration → Websites → Manage: edit the site and enable Site search, with the query parameter your search page uses (for example q).";
var it, It;
const $t = class $t extends U {
  constructor() {
    super();
    g(this, it);
    this.search = null, this.loading = !1;
  }
  render() {
    var i, l;
    const t = this.search;
    if (!t) return s``;
    const e = (h) => s`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${h}</div>`;
    return t.enabled ? t.searches === 0 ? e(s`<p class="muted no-searches">No searches on the site in this period.</p>`) : e(s`
      <p class="summary">
        <strong>${t.searches.toLocaleString()}</strong> ${t.searches === 1 ? "search" : "searches"}${E({ value: t.searches, previous: (i = t.previous) == null ? void 0 : i.searches, kind: "count" })}
        <span class="muted no-result-total"
          >&middot; ${t.noResultSearches.toLocaleString()} found nothing${E({
      value: t.noResultSearches,
      previous: (l = t.previous) == null ? void 0 : l.noResultSearches,
      kind: "count",
      lowerIsBetter: !0
    })}</span
        >
      </p>
      <div class="lists">
        <section>
          <h4>Top keywords</h4>
          <p class="muted">What visitors searched for most.</p>
          ${n(this, it, It).call(this, "keywords", t.keywords)}
        </section>
        <section>
          <h4>Searches that found nothing</h4>
          <p class="muted">Possible content gaps: visitors looked for these and got no results.</p>
          ${t.noResultKeywords.length > 0 ? n(this, it, It).call(this, "no-results", t.noResultKeywords) : s`<p class="muted none-without-results">Every search found something in this period.</p>`}
        </section>
        <section>
          <h4>Pages opened after a search</h4>
          <p class="muted">Where searching visitors went next.</p>
          ${t.pagesAfterSearch === null ? s`<p class="muted pages-unavailable">Matomo couldn't report the pages opened after a search for this period.</p>` : t.pagesAfterSearch.length === 0 ? s`<p class="muted">No pages were opened after a search in this period.</p>` : s`
                <table class="pages-after">
                  <thead>
                    <tr>
                      <th>Page title</th>
                      <th class="numeric">After a search</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${t.pagesAfterSearch.map(
      (h) => s`<tr><td class="title">${h.title}</td><td class="numeric">${h.visits.toLocaleString()}</td></tr>`
    )}
                  </tbody>
                </table>
              `}
        </section>
      </div>
    `) : e(s`<p class="muted search-off">Site search tracking is off in Matomo for this site. ${_s}</p>`);
  }
};
it = new WeakSet(), It = function(t, e) {
  return s`
      <table class=${t}>
        <thead>
          <tr>
            <th>Keyword</th>
            <th class="numeric">Searches</th>
            <th class="numeric" title="Searches after which the visitor left the site">Left the site</th>
          </tr>
        </thead>
        <tbody>
          ${e.map(
    (i) => s`<tr>
              <td class="keyword">${i.keyword}</td>
              <td class="numeric">${i.searches.toLocaleString()}</td>
              <td class="numeric">${Math.round(i.exitRate)}%</td>
            </tr>`
  )}
        </tbody>
      </table>
    `;
}, $t.properties = {
  search: { attribute: !1 },
  loading: { type: Boolean }
}, $t.styles = b`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .summary strong {
      font-size: 1.1rem;
    }

    .lists {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px 24px;
    }

    h4 {
      margin: 0 0 4px;
      font-size: 0.9rem;
    }

    h4 + p {
      font-size: 0.8rem;
      margin-bottom: 8px;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      background: var(--uui-color-surface, #fff);
    }

    th,
    td {
      text-align: left;
      padding: 6px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    th {
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    td.title {
      overflow-wrap: anywhere;
    }

    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .trend {
      font-size: 0.8rem;
      font-weight: 600;
      margin-left: 6px;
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
  `;
let Ft = $t;
var at, Yt;
const bt = class bt extends U {
  constructor() {
    super();
    g(this, at);
    this.flow = null, this.loading = !1;
  }
  render() {
    const t = this.flow;
    if (!t) return s``;
    if (!t.hasData) return s`<p class="muted no-flow">No views of this page in this period, so there is no flow to show.</p>`;
    const e = (c) => ({ kind: "Page", label: c.label === "Others" ? "Other pages" : c.label, count: c.count }), i = (c) => ({ kind: "Site search", label: c.label === "Others" ? "Other searches" : c.label, count: c.count }), l = [
      ...t.previousPages.map(e),
      ...t.entrySources.map((c) => ({ kind: "From outside", label: Ie[c.channel] ?? c.channel, count: c.visits })),
      ...t.previousSiteSearches.map(i)
    ].sort((c, v) => v.count - c.count), h = [
      ...t.followingPages.map(e),
      ...t.followingSiteSearches.map(i),
      ...t.outlinks.map((c) => ({ kind: "Link", label: c.label === "Others" ? "Other links" : c.label, count: c.count })),
      ...t.downloads.map((c) => ({ kind: "Download", label: c.label === "Others" ? "Other downloads" : c.label, count: c.count })),
      ...t.exits > 0 ? [{ kind: "Left", label: "Left the site", count: t.exits }] : []
    ].sort((c, v) => v.count - c.count);
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="summary">
          <strong>${t.pageViews.toLocaleString()}</strong> ${t.pageViews === 1 ? "view" : "views"}:
          ${t.entries.toLocaleString()} started the visit here, ${t.exits.toLocaleString()} ended it here${t.loops > 0 ? s`, ${t.loops.toLocaleString()} ${t.loops === 1 ? "reload" : "reloads"}` : ""}.
        </p>
        <div class="columns">
          <section>
            <h4>Came from</h4>
            ${n(this, at, Yt).call(this, "came-from", l, "Nothing recorded.")}
          </section>
          <section>
            <h4>Went next</h4>
            ${n(this, at, Yt).call(this, "went-next", h, "Nothing recorded.")}
          </section>
        </div>
      </div>
    `;
  }
};
at = new WeakSet(), Yt = function(t, e, i) {
  return e.length === 0 ? s`<p class="muted">${i}</p>` : s`
      <table class=${t}>
        <tbody>
          ${e.map(
    (l) => s`<tr>
              <td class="kind">${l.kind}</td>
              <td class="label">${l.label}</td>
              <td class="numeric">${l.count.toLocaleString()}</td>
            </tr>`
  )}
        </tbody>
      </table>
    `;
}, bt.properties = {
  flow: { attribute: !1 },
  loading: { type: Boolean }
}, bt.styles = b`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .columns {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 16px 24px;
    }

    h4 {
      margin: 0 0 8px;
      font-size: 0.9rem;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      background: var(--uui-color-surface, #fff);
    }

    td {
      text-align: left;
      padding: 6px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    td.kind {
      color: var(--uui-color-text-alt, #6f6f72);
      font-size: 0.8rem;
      white-space: nowrap;
    }

    td.label {
      overflow-wrap: anywhere;
    }

    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
  `;
let Wt = bt;
var S, V;
const _t = class _t extends U {
  constructor() {
    super();
    g(this, S);
    this.audience = null, this.loading = !1, this.page = !1;
  }
  render() {
    const t = this.audience;
    return t ? t.visits === 0 ? s`<p class="muted no-visits">${this.page ? "No visits viewed this page in this period." : "No visits in this period."}</p>` : s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">
          Share of ${t.visits.toLocaleString()} ${t.visits === 1 ? "visit" : "visits"}${this.page ? " that viewed this page" : ""}.
        </p>
        <div class="groups">
          <div class="devices">
            ${n(this, S, V).call(this, "Device type", "device-types", t.deviceTypes)}
            ${n(this, S, V).call(this, "Browser", "browsers", t.browsers)}
            ${n(this, S, V).call(this, "Operating system", "operating-systems", t.operatingSystems)}
          </div>
          <div class="locations">
            ${n(this, S, V).call(this, "Country", "countries", t.countries.map((e) => ({ label: e.name, visits: e.visits, share: e.share })))}
            ${n(this, S, V).call(this, "Region", "regions", t.regions)}
          </div>
        </div>
      </div>
    ` : s``;
  }
};
S = new WeakSet(), V = function(t, e, i) {
  if (i.length === 0) return "";
  const l = Math.max(...i.map((h) => h.visits));
  return s`
      <section class=${e}>
        <h4>${t}</h4>
        <ul aria-label=${t}>
          ${i.map(
    (h) => s`
              <li title="${h.visits.toLocaleString()} ${h.visits === 1 ? "visit" : "visits"}">
                <span class="name">${h.label}</span>
                <span class="track" aria-hidden="true"><span class="bar" style="width:${h.visits / l * 100}%"></span></span>
                <span class="figure">${h.share.toFixed(1)}%</span>
              </li>
            `
  )}
        </ul>
      </section>
    `;
}, _t.properties = {
  audience: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, _t.styles = b`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .groups {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px 32px;
    }

    h4 {
      margin: 0 0 8px;
      font-size: 0.9rem;
    }

    ul {
      list-style: none;
      margin: 0 0 16px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    li {
      display: grid;
      grid-template-columns: minmax(6rem, 10rem) minmax(40px, 1fr) 4rem;
      align-items: center;
      gap: 10px;
      font-size: 0.85rem;
    }

    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .track {
      height: 8px;
    }

    .bar {
      display: block;
      height: 100%;
      min-width: 2px;
      border-radius: 0 4px 4px 0;
      background: var(--ci-series-1, #2a78d6);
    }

    .figure {
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
  `;
let Kt = _t;
const xs = "/umbraco/api/content-intelligence";
function We(r) {
  var t;
  class a extends rs(r) {
    constructor(...l) {
      super(...l);
      g(this, t, this.getContext(ss));
      this.apiBase = xs;
    }
    async requestInit() {
      var c;
      const l = (c = await o(this, t)) == null ? void 0 : c.getOpenApiConfiguration(), h = await (l == null ? void 0 : l.token());
      return { credentials: "include", headers: h ? { Authorization: `Bearer ${h}` } : {} };
    }
  }
  return t = new WeakMap(), a;
}
class ys extends We(Lt) {
}
var xt, B, rt, L, ht, ot, Ye;
class ws extends We(At) {
  constructor() {
    super();
    g(this, L);
    g(this, xt, new is(this));
    g(this, B);
    g(this, rt, null);
    g(this, ot);
    this.consumeContext(ns, (t) => {
      tt(this, rt, (t == null ? void 0 : t.getVariantId().culture) ?? null), n(this, L, ht).call(this);
    }), this.consumeContext(as, (t) => {
      this.observe(t == null ? void 0 : t.unique, (e) => {
        tt(this, B, e ?? void 0), n(this, L, ht).call(this);
      }, "observeUnique");
    }), this.consumeContext(es, (t) => {
      t == null || t.addEventListener(os.TYPE, (e) => {
        e.getUnique() === o(this, B) && n(this, L, ht).call(this);
      });
    });
  }
}
xt = new WeakMap(), B = new WeakMap(), rt = new WeakMap(), L = new WeakSet(), ht = async function() {
  var h, c;
  const t = o(this, B);
  if (!t) return;
  const [{ data: e }, i] = await Promise.all([o(this, xt).requestItems([t]), n(this, L, Ye).call(this, t)]);
  if (t !== o(this, B)) return;
  const l = (((h = e == null ? void 0 : e[0]) == null ? void 0 : h.urls) ?? []).filter((v) => v.url);
  this.site = i == null ? void 0 : i.site, this.siteName = i == null ? void 0 : i.name, this.pageUrl = ((c = l.find((v) => v.culture === o(this, rt)) ?? l[0]) == null ? void 0 : c.url) ?? "";
}, ot = new WeakMap(), Ye = async function(t) {
  if (o(this, ot) ?? tt(this, ot, this.apiGet("/sites").then((i) => i.ok ? i.json() : [], () => [])), (await o(this, ot)).length < 2) return;
  const e = await this.apiGet(`/document-site?key=${encodeURIComponent(t)}`).catch(() => {
  });
  return e != null && e.ok ? await e.json() : void 0;
};
customElements.define("content-intelligence-visits-chart", Vt);
customElements.define("content-intelligence-sources", Gt);
customElements.define("content-intelligence-goals", jt);
customElements.define("content-intelligence-events", Ht);
customElements.define("content-intelligence-site-search", Ft);
customElements.define("content-intelligence-page-flow", Wt);
customElements.define("content-intelligence-audience", Kt);
customElements.define("content-intelligence-dashboard", ys);
customElements.define("content-intelligence-page-insights", ws);
export {
  ys as UmbracoContentIntelligenceDashboardElement,
  ws as UmbracoContentIntelligencePageInsightsElement
};
