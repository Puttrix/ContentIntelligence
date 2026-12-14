var Re = (o) => {
  throw TypeError(o);
};
var Zt = (o, a, t) => a.has(o) || Re("Cannot " + t);
var u = (o, a, t) => (Zt(o, a, "read from private field"), t ? t.call(o) : a.get(o)), g = (o, a, t) => a.has(o) ? Re("Cannot add the same private member more than once") : a instanceof WeakSet ? a.add(o) : a.set(o, t), M = (o, a, t, e) => (Zt(o, a, "write to private field"), e ? e.call(o, t) : a.set(o, t), t), l = (o, a, t) => (Zt(o, a, "access private method"), t);
var $ = (o, a, t, e) => ({
  set _(i) {
    M(o, a, i, t);
  },
  get _() {
    return u(o, a, e);
  }
});
import { UMB_ACTION_EVENT_CONTEXT as ei } from "@umbraco-cms/backoffice/action";
import { UMB_AUTH_CONTEXT as si } from "@umbraco-cms/backoffice/auth";
import { UmbDocumentUrlRepository as ii, UMB_DOCUMENT_WORKSPACE_CONTEXT as ai } from "@umbraco-cms/backoffice/document";
import { UmbElementMixin as ri } from "@umbraco-cms/backoffice/element-api";
import { UmbRequestReloadStructureForEntityEvent as oi } from "@umbraco-cms/backoffice/entity-action";
import { UMB_PROPERTY_DATASET_CONTEXT as ni } from "@umbraco-cms/backoffice/property";
import { LitElement as L, css as x, html as s, svg as X } from "@umbraco-cms/backoffice/external/lit";
const li = [
  { value: "Today", label: "Today" },
  { value: "Yesterday", label: "Yesterday" },
  { value: "Last7Days", label: "Last 7 days" },
  { value: "Last30Days", label: "Last 30 days" },
  { value: "ThisMonth", label: "This month" },
  { value: "Custom", label: "Custom range" }
], qe = 366;
function Qt(o) {
  const a = (t) => String(t).padStart(2, "0");
  return `${o.getFullYear()}-${a(o.getMonth() + 1)}-${a(o.getDate())}`;
}
function Ce(o, a) {
  const t = /* @__PURE__ */ new Date(`${o}T12:00:00`);
  return t.setDate(t.getDate() + a), Qt(t);
}
function je(o = Qt(/* @__PURE__ */ new Date())) {
  return { from: Ce(o, -30), to: Ce(o, -1) };
}
function Te(o) {
  return Math.round((Date.parse(`${o.to}T12:00:00Z`) - Date.parse(`${o.from}T12:00:00Z`)) / 864e5) + 1;
}
function Nt(o, a = Qt(/* @__PURE__ */ new Date())) {
  return !o.from || !o.to ? "Choose a start and an end date." : o.from > o.to ? "The start date is after the end date." : o.to > a ? "The end date is in the future." : Te(o) > qe ? `A custom range covers at most ${qe} days.` : "";
}
function Be(o, a) {
  return o === "Custom" ? `from=${a.from}&to=${a.to}` : `period=${o}`;
}
function Ge(o, a, t, e) {
  const i = Qt(/* @__PURE__ */ new Date()), r = o === "Custom" ? Nt(a, i) : "", h = ui(o);
  return s`
    <div class="toolbar">
      <select aria-label="Period" .value=${o} @change=${(c) => t(c.target.value)}>
        ${li.map((c) => s`<option value=${c.value} ?selected=${c.value === o}>${c.label}</option>`)}
      </select>
      ${o === "Custom" ? s`<span class="range">
            <input type="date" aria-label="From" class="range-from" .value=${a.from} max=${i}
              @change=${(c) => e({ ...a, from: c.target.value })} />
            <span aria-hidden="true">–</span>
            <input type="date" aria-label="To" class="range-to" .value=${a.to} max=${i}
              @change=${(c) => e({ ...a, to: c.target.value })} />
          </span>` : ""}
      ${r ? s`<span class="error range-error" role="alert">${r}</span>` : h ? s`<span class="muted period-note">${h}</span>` : ""}
    </div>
  `;
}
const Ve = "Last30Days", ci = "Matomo processes today's figures periodically, so they can lag behind the live count.";
function ui(o) {
  switch (o) {
    case "Custom":
      return "Days in the analytics site's time zone.";
    case "Today":
      return ci;
    case "Last7Days":
    case "Last30Days":
      return "Up to and including yesterday.";
    default:
      return "";
  }
}
function He(o, a) {
  switch (o) {
    case "Custom": {
      const t = a ? Te(a) : 0;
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
const Ne = "Matomo doesn't calculate unique visitors for this period.";
function Fe(o) {
  return s`<span class="na" title=${o}>n/a</span>`;
}
function Ie(o, a) {
  return a === "rate" ? `${o.toFixed(1)}%` : a === "duration" ? Ke(o) : o.toLocaleString();
}
function C(o) {
  const { value: a, previous: t, kind: e } = o;
  if (a === null || t === void 0 || t === null) return "";
  const i = `Before: ${Ie(t, e)}`;
  if (e !== "rate" && t === 0)
    return s`<span class="trend flat" title=${i}>\u2013</span>`;
  const r = e === "rate" ? a - t : (a - t) / t * 100, h = Math.abs(r) < 10 ? Math.round(Math.abs(r) * 10) / 10 : Math.round(Math.abs(r));
  if (h === 0) return s`<span class="trend flat" title=${i}>\u00b10${e === "rate" ? " pp" : "%"}</span>`;
  const c = r > 0, m = e === "rate" || o.lowerIsBetter ? !c : c, v = `${h}${e === "rate" ? " pp" : "%"}`;
  return s`<span class="trend ${m ? "good" : "bad"}" title=${i}
    aria-label="${c ? "up" : "down"} ${v}">${c ? "▲" : "▼"} ${v}</span>`;
}
function We(o) {
  return s`
    <div class="stats">
      ${o.map(
    (a) => s`
          <div class="stat">
            <span class="value">${a.value === null ? Fe(a.missing ?? "No figure for this period.") : Ie(a.value, a.kind)}</span>
            <span class="label">${a.label}</span>
            ${C(a)}
          </div>
        `
  )}
    </div>
  `;
}
function Ke(o) {
  const a = Math.floor(o / 60), t = o % 60;
  return a > 0 ? `${a}m ${t}s` : `${t}s`;
}
var O;
const Ue = class Ue extends L {
  constructor() {
    super();
    g(this, O, /* @__PURE__ */ new Map());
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
    (h = u(this, O).get(t)) == null || h.abort();
    const r = new AbortController();
    return u(this, O).set(t, r), this.apiGet(e, { ...i, signal: r.signal });
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    for (const t of u(this, O).values()) t.abort();
    u(this, O).clear();
  }
};
O = new WeakMap(), Ue.properties = {
  apiBase: { type: String, attribute: "api-base" },
  _setupProblems: { state: !0 },
  _setupWarnings: { state: !0 }
};
let dt = Ue;
function Ye(o) {
  return s`
    <section class="not-configured" role="alert">
      <h2>Matomo is not configured</h2>
      <p>Content Intelligence needs your Matomo address, the site's ID in Matomo and a read-only API token.
        A developer adds them to the site's settings (appsettings.json, or environment variables for the token) and restarts the site.</p>
      <p>To fix:</p>
      <ul>${o.map((a) => s`<li><code>${a}</code></li>`)}</ul>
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
function hi(o) {
  return o.length ? s`
    <section class="setup-warning" role="status">
      ${o.map((a) => s`<p>${a}</p>`)}
      <p class="muted">A developer can create a token for a Matomo user with view access and replace it in the site's settings.</p>
    </section>
  ` : "";
}
const kt = x`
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
`, di = {
  healthy: { icon: "✓", label: "Healthy" },
  watch: { icon: "●", label: "Watch" },
  needsAttention: { icon: "!", label: "Needs attention" },
  notEnoughData: { icon: "–", label: "Not enough data" }
};
function Xe(o) {
  const { icon: a, label: t } = di[o];
  return s`<span class="status-badge ${o}" data-level=${o}><span class="status-icon" aria-hidden="true">${a}</span>${t}</span>`;
}
const Qe = x`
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
`, te = {
  overview: ["analytics", "attention", "visits"],
  visitors: ["audience"],
  behaviour: ["topPages", "events", "search"],
  acquisition: ["sources"],
  goals: ["goals"]
}, pi = Object.values(te).flat(), ee = "ci-tab";
var mt, vt, J, n, Lt, Tt, j, gt, Je, ie, Ze, ts, es, ss, is, as, rs, os, S, Ut, Z, ns, ls, tt, cs, et, us, st, hs, it, ds, at, ps, rt, gs, ot, fs, B, Mt, nt, ms, vs, $s, bs, _s, ae, re, oe, ne, le, ce, xs, Pt, ys, ws;
const zt = class zt extends dt {
  constructor() {
    super();
    g(this, n);
    g(this, mt, () => {
      l(this, n, Lt).call(this);
    });
    /** Lets report blocks fetch with the CMS's authentication. */
    g(this, vt, (t, e) => this.apiGet(t, e));
    g(this, J, 0);
    /** The parts fetched for the current period and site. */
    g(this, j, /* @__PURE__ */ new Set());
    g(this, Z, 0);
    /** Guards against a slow response for an earlier period overwriting a newer one. */
    g(this, tt, 0);
    g(this, et, 0);
    g(this, st, 0);
    g(this, it, 0);
    g(this, at, 0);
    g(this, rt, 0);
    g(this, ot, 0);
    g(this, B, 0);
    g(this, nt, 0);
    this._loadState = "loading", this._summary = null, this._errorMessage = "", this._period = Ve, this._range = je(), this._sites = [], this._site = "", this._topPagesState = "loading", this._topPages = [], this._topPagesError = "", this._live = null, this._visitsState = "loading", this._visits = null, this._visitsError = "", this._sourcesState = "loading", this._sources = null, this._goalsState = "loading", this._goals = null, this._goalsError = "", this._eventsState = "loading", this._events = null, this._eventsError = "", this._searchState = "loading", this._search = null, this._searchError = "", this._audienceState = "loading", this._audience = null, this._audienceError = "", this._sourcesError = "", this._liveLoading = !0, this._liveError = "", this._attentionState = "loading", this._attention = null, this._attentionError = "", this._catalog = null, this._catalogState = "loading", this._tab = gi();
  }
  connectedCallback() {
    super.connectedCallback(), this.checkSetup(), l(this, n, Mt).call(this), l(this, n, ts).call(this), l(this, n, Lt).call(this), l(this, n, gt).call(this), this.addEventListener("content-intelligence-settings-saved", u(this, mt));
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this.removeEventListener("content-intelligence-settings-saved", u(this, mt));
  }
  render() {
    return this._setupProblems.length ? s`<h1>Content Intelligence</h1>${Ye(this._setupProblems)}` : s`
      <h1>Content Intelligence</h1>
      ${hi(this._setupWarnings)}
      ${l(this, n, is).call(this)}
      ${this._tab === "settings" && u(this, n, Tt) ? "" : Ge(this._period, this._range, (t) => l(this, n, rs).call(this, t), (t) => l(this, n, os).call(this, t))}
      ${this._catalogState === "loading" ? l(this, n, Pt).call(this) : u(this, n, Tt) ? l(this, n, ys).call(this) : l(this, n, ws).call(this)}
    `;
  }
};
mt = new WeakMap(), vt = new WeakMap(), J = new WeakMap(), n = new WeakSet(), Lt = async function() {
  const t = ++$(this, J)._;
  try {
    const e = await this.apiGetLatest("catalog", `/reports/catalog${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, J)) return;
    this._catalog = i, this._catalogState = "loaded";
  } catch {
    if (t !== u(this, J)) return;
    this._catalog = null, this._catalogState = "error";
  }
  l(this, n, gt).call(this);
}, Tt = function() {
  return !!this._catalog && this._catalog.sections.length > 0;
}, j = new WeakMap(), /**
 * Fetches the dashboard's own parts that the open tab shows (US-1313: Matomo is queried only for the
 * open tab), or all of them on the one-page layout. Each part once per period and site.
 */
gt = function() {
  if (this._period === "Custom" && Nt(this._range)) return;
  const t = this._catalogState === "loading" ? te.overview : u(this, n, Tt) ? te[this._tab] ?? [] : pi;
  for (const e of t)
    u(this, j).has(e) || (u(this, j).add(e), l(this, n, Je).call(this, e));
}, Je = function(t) {
  switch (t) {
    case "analytics":
      return l(this, n, fs).call(this);
    case "attention":
      return l(this, n, ns).call(this);
    case "visits":
      return l(this, n, cs).call(this);
    case "audience":
      return l(this, n, gs).call(this);
    case "topPages":
      return l(this, n, ms).call(this);
    case "events":
      return l(this, n, ds).call(this);
    case "search":
      return l(this, n, ps).call(this);
    case "sources":
      return l(this, n, us).call(this);
    case "goals":
      return l(this, n, hs).call(this);
  }
}, ie = function(t) {
  t !== this._tab && (this._tab = t, fi(t), l(this, n, gt).call(this));
}, Ze = function(t, e) {
  const i = e.indexOf(this._tab), r = t.key === "ArrowRight" ? e[(i + 1) % e.length] : t.key === "ArrowLeft" ? e[(i - 1 + e.length) % e.length] : t.key === "Home" ? e[0] : t.key === "End" ? e[e.length - 1] : void 0;
  r && (t.preventDefault(), l(this, n, ie).call(this, r), this.updateComplete.then(() => {
    var h;
    return (h = this.renderRoot.querySelector(`[data-tab="${r}"]`)) == null ? void 0 : h.focus();
  }));
}, ts = async function() {
  try {
    const t = await this.apiGet("/sites");
    t.ok && (this._sites = await t.json());
  } catch {
  }
}, es = function(t) {
  this._site = t.target.value, l(this, n, Mt).call(this), u(this, j).clear(), this._catalogState = "loading", l(this, n, Lt).call(this), l(this, n, Ut).call(this);
}, ss = function() {
  return this._site ? `&site=${encodeURIComponent(this._site)}` : "";
}, is = function() {
  return this._sites.length < 2 ? "" : s`
      <div class="toolbar">
        <select aria-label="Site" class="site-select" .value=${this._site} @change=${l(this, n, es)}>
          ${this._sites.map((t) => s`<option value=${t.isDefault ? "" : t.key} ?selected=${(t.isDefault ? "" : t.key) === this._site}>${t.name}</option>`)}
        </select>
      </div>
    `;
}, as = function() {
  l(this, n, Mt).call(this);
}, rs = function(t) {
  this._period = t, l(this, n, Ut).call(this);
}, os = function(t) {
  this._range = t, l(this, n, Ut).call(this);
}, S = function() {
  return Be(this._period, this._range) + u(this, n, ss);
}, /**
 * Refetches what depends on the period for the open tab; other tabs fetch when opened. Nothing while
 * a custom range is invalid (the picker says why). Report blocks refetch themselves when the query changes.
 */
Ut = function() {
  this._period === "Custom" && Nt(this._range) || (this._loadState = "loading", this._topPagesState = "loading", u(this, j).clear(), l(this, n, gt).call(this));
}, Z = new WeakMap(), ns = async function() {
  const t = ++$(this, Z)._;
  this._attentionState = "loading";
  try {
    const e = await this.apiGetLatest("attention", `/attention?${u(this, n, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, Z)) return;
    this._attention = i, this._attentionState = "loaded";
  } catch (e) {
    if (t !== u(this, Z)) return;
    this._attentionError = e instanceof Error ? e.message : "Unknown error", this._attentionState = "error";
  }
}, ls = function() {
  if (this._attentionState === "error") return s`<p class="error">Could not load pages that need attention: ${this._attentionError}</p>`;
  if (this._attention === null) return s`<p class="muted">Judging pages&hellip;</p>`;
  const { covered: t, pages: e } = this._attention, i = t === 1 ? "page" : "pages";
  return t === 0 ? s`<p class="muted attention-empty">No page traffic to judge in this period.</p>` : s`
      <p class="muted attention-note">
        ${e.length === 0 ? `None of the ${t.toLocaleString()} most visited ${i} in this period and the one before needs attention.` : `Based on the ${t.toLocaleString()} most visited ${i} in this period and the one before.`}
      </p>
      ${e.length === 0 ? "" : s`<ul class="attention" aria-busy=${this._attentionState === "loading"}>
            ${e.map(
    (r) => {
      var h;
      return s`
                <li data-level=${r.status.level}>
                  ${Xe(r.status.level)}
                  <span class="page">${r.editUrl ? s`<a href=${r.editUrl}>${r.url}</a>` : r.url}</span>
                  <span class="muted reason">${((h = r.status.reasons[0]) == null ? void 0 : h.text) ?? ""}</span>
                </li>
              `;
    }
  )}
          </ul>`}
    `;
}, tt = new WeakMap(), cs = async function() {
  const t = ++$(this, tt)._;
  this._visitsState = "loading";
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?${u(this, n, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, tt)) return;
    this._visits = i, this._visitsState = "loaded";
  } catch (e) {
    if (t !== u(this, tt)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error", this._visitsState = "error";
  }
}, et = new WeakMap(), us = async function() {
  const t = ++$(this, et)._;
  this._sourcesState = "loading";
  try {
    const e = await this.apiGetLatest("sources", `/sources?${u(this, n, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, et)) return;
    this._sources = i, this._sourcesState = "loaded";
  } catch (e) {
    if (t !== u(this, et)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error", this._sourcesState = "error";
  }
}, st = new WeakMap(), hs = async function() {
  const t = ++$(this, st)._;
  this._goalsState = "loading";
  try {
    const e = await this.apiGetLatest("goals", `/goals?${u(this, n, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, st)) return;
    this._goals = i, this._goalsState = "loaded";
  } catch (e) {
    if (t !== u(this, st)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error", this._goalsState = "error";
  }
}, it = new WeakMap(), ds = async function() {
  const t = ++$(this, it)._;
  this._eventsState = "loading";
  try {
    const e = await this.apiGetLatest("events", `/events?${u(this, n, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, it)) return;
    this._events = i, this._eventsState = "loaded";
  } catch (e) {
    if (t !== u(this, it)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error", this._eventsState = "error";
  }
}, at = new WeakMap(), ps = async function() {
  const t = ++$(this, at)._;
  this._searchState = "loading";
  try {
    const e = await this.apiGetLatest("site-search", `/site-search?${u(this, n, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, at)) return;
    this._search = i, this._searchState = "loaded";
  } catch (e) {
    if (t !== u(this, at)) return;
    this._searchError = e instanceof Error ? e.message : "Unknown error", this._searchState = "error";
  }
}, rt = new WeakMap(), gs = async function() {
  const t = ++$(this, rt)._;
  this._audienceState = "loading";
  try {
    const e = await this.apiGetLatest("audience", `/audience?${u(this, n, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, rt)) return;
    this._audience = i, this._audienceState = "loaded";
  } catch (e) {
    if (t !== u(this, rt)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error", this._audienceState = "error";
  }
}, ot = new WeakMap(), fs = async function() {
  const t = ++$(this, ot)._;
  try {
    const e = await this.apiGetLatest("analytics", `/analytics?${u(this, n, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, ot)) return;
    this._summary = i, this._loadState = "loaded";
  } catch (e) {
    if (t !== u(this, ot)) return;
    this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
  }
}, B = new WeakMap(), Mt = async function() {
  const t = ++$(this, B)._;
  this._liveLoading = !0, this._liveError = "";
  try {
    const e = await this.apiGet(`/live${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`, { cache: "no-store" });
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, B)) return;
    this._live = i;
  } catch (e) {
    if (t !== u(this, B)) return;
    this._liveError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === u(this, B) && (this._liveLoading = !1);
  }
}, nt = new WeakMap(), ms = async function() {
  const t = ++$(this, nt)._;
  try {
    const e = await this.apiGetLatest("top-pages", `/top-pages?${u(this, n, S)}&count=10`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, nt)) return;
    this._topPages = i, this._topPagesState = "loaded";
  } catch (e) {
    if (t !== u(this, nt)) return;
    this._topPagesError = e instanceof Error ? e.message : "Unknown error", this._topPagesState = "error";
  }
}, vs = function() {
  var t;
  return s`
      <div class="live ${this._liveLoading ? "is-loading" : ""}" aria-live="polite" aria-busy=${this._liveLoading}>
        <span class="live-dot" aria-hidden="true"></span>
        <div class="live-body">
          ${this._liveError ? s`<span class="error">Live count unavailable: ${this._liveError}</span>` : s`<span class="value">${this._live ? this._live.visitors.toLocaleString() : "–"}</span>`}
          <span class="label">Visitors right now &middot; last ${((t = this._live) == null ? void 0 : t.lastMinutes) ?? 30} min</span>
        </div>
        <button @click=${l(this, n, as)} ?disabled=${this._liveLoading}>
          ${this._liveLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    `;
}, $s = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Unique visitors", value: t.uniqueVisitors, previous: e == null ? void 0 : e.uniqueVisitors, kind: "count", missing: Ne },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on site", value: t.avgTimeOnSiteSeconds, previous: e == null ? void 0 : e.avgTimeOnSiteSeconds, kind: "duration" },
    { label: "Goals converted", value: t.goalsConverted, previous: e == null ? void 0 : e.goalsConverted, kind: "count" }
  ];
}, bs = function() {
  return this._loadState === "loading" ? s`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? s`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : s`
          ${this._summary.previous ? s`<p class="muted compare-note">${He(this._period, this._range)}</p>` : ""}
          ${We(l(this, n, $s).call(this, this._summary))}
        `;
}, _s = function() {
  return this._visitsState === "error" ? s`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits === null ? s`<p class="muted">Loading visits over time&hellip;</p>` : s`<content-intelligence-visits-chart .series=${this._visits}
          ?loading=${this._visitsState === "loading"}></content-intelligence-visits-chart>`;
}, ae = function() {
  return this._sourcesState === "error" ? s`<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources === null ? s`<p class="muted">Loading traffic sources&hellip;</p>` : s`<content-intelligence-sources .sources=${this._sources}
          ?loading=${this._sourcesState === "loading"}></content-intelligence-sources>`;
}, re = function() {
  return this._goalsState === "error" ? s`<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals === null ? s`<p class="muted">Loading goals&hellip;</p>` : s`<content-intelligence-goals .goals=${this._goals} ?loading=${this._goalsState === "loading"}></content-intelligence-goals>`;
}, oe = function() {
  return this._eventsState === "error" ? s`<p class="error">Could not load events: ${this._eventsError}</p>` : this._events === null ? s`<p class="muted">Loading events&hellip;</p>` : s`<content-intelligence-events .events=${this._events} ?loading=${this._eventsState === "loading"}></content-intelligence-events>`;
}, ne = function() {
  return this._searchState === "error" ? s`<p class="error">Could not load site search: ${this._searchError}</p>` : this._search === null ? s`<p class="muted">Loading site search&hellip;</p>` : s`<content-intelligence-site-search .search=${this._search} ?loading=${this._searchState === "loading"}></content-intelligence-site-search>`;
}, le = function() {
  return this._audienceState === "error" ? s`<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience === null ? s`<p class="muted">Loading devices and locations&hellip;</p>` : s`<content-intelligence-audience .audience=${this._audience} ?loading=${this._audienceState === "loading"}></content-intelligence-audience>`;
}, ce = function() {
  return this._topPagesState === "loading" ? s`<p class="muted">Loading top pages&hellip;</p>` : this._topPagesState === "error" ? s`<p class="error">Could not load top pages: ${this._topPagesError}</p>` : this._topPages.length === 0 ? s`<p class="muted">No page traffic for this period.</p>` : s`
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
                    <td class="numeric">${t.uniqueVisitors === null ? Fe(Ne) : t.uniqueVisitors.toLocaleString()}</td>
                    <td class="numeric">${t.bounceRate.toFixed(1)}%</td>
                  </tr>
                `
  )}
            </tbody>
          </table>
        `;
}, /** The dashboard's own parts a section's tab shows above Matomo's reports (US-1313). */
xs = function(t) {
  switch (t) {
    case "visitors":
      return s`<h2>Devices and locations</h2>${l(this, n, le).call(this)}`;
    case "behaviour":
      return s`<h2>Top pages</h2>${l(this, n, ce).call(this)}
          <h2>Events</h2>${l(this, n, oe).call(this)}
          <h2>Site search</h2>${l(this, n, ne).call(this)}`;
    case "acquisition":
      return s`<h2>Traffic sources</h2>${l(this, n, ae).call(this)}`;
    case "goals":
      return s`<h2>Goals</h2>${l(this, n, re).call(this)}`;
    default:
      return "";
  }
}, Pt = function() {
  return s`
      ${l(this, n, vs).call(this)}
      ${l(this, n, bs).call(this)}
      <h2>Needs attention</h2>
      ${l(this, n, ls).call(this)}
      <h2>Visits over time</h2>
      ${l(this, n, _s).call(this)}
    `;
}, ys = function() {
  const t = this._catalog, e = [
    { id: "overview", name: "Overview" },
    ...t.sections.map((c) => ({ id: c.id, name: c.name })),
    ...t.canEditSettings ? [{ id: "settings", name: "Settings" }] : []
  ], i = e.map((c) => c.id), r = i.includes(this._tab) ? this._tab : "overview", h = t.sections.find((c) => c.id === r);
  return s`
      <div class="tabs" role="tablist" aria-label="Report sections">
        ${e.map((c) => s`<button role="tab" id="tab-${c.id}" data-tab=${c.id} class=${c.id === "settings" ? "settings-tab" : ""}
          aria-selected=${c.id === r} aria-controls="panel" tabindex=${c.id === r ? 0 : -1}
          @click=${() => l(this, n, ie).call(this, c.id)} @keydown=${(m) => l(this, n, Ze).call(this, m, i)}>${c.name}</button>`)}
      </div>
      <div role="tabpanel" id="panel" aria-labelledby="tab-${r}">
        ${r === "overview" ? l(this, n, Pt).call(this) : r === "settings" ? s`<content-intelligence-report-settings .site=${this._site} .load=${u(this, vt)}></content-intelligence-report-settings>` : h ? s`<content-intelligence-report-section .section=${h} .query=${u(this, n, S)} .load=${u(this, vt)}>
              ${l(this, n, xs).call(this, r)}
            </content-intelligence-report-section>` : ""}
      </div>
    `;
}, /** The one-page layout, when the site has no report sections (or they couldn't be loaded). */
ws = function() {
  return s`
      ${l(this, n, Pt).call(this)}
      <h2>Traffic sources</h2>
      ${l(this, n, ae).call(this)}
      <h2>Goals</h2>
      ${l(this, n, re).call(this)}
      <h2>Events</h2>
      ${l(this, n, oe).call(this)}
      <h2>Site search</h2>
      ${l(this, n, ne).call(this)}
      <h2>Devices and locations</h2>
      ${l(this, n, le).call(this)}
      <h2>Top pages</h2>
      ${l(this, n, ce).call(this)}
    `;
}, zt.properties = {
  ...dt.properties,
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
  _attentionError: { state: !0 },
  _catalog: { state: !0 },
  _catalogState: { state: !0 },
  _tab: { state: !0 }
}, zt.styles = [
  kt,
  Qe,
  x`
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
  `
];
let se = zt;
function gi() {
  try {
    return new URL(window.location.href).searchParams.get(ee) || "overview";
  } catch {
    return "overview";
  }
}
function fi(o) {
  try {
    const a = new URL(window.location.href);
    o === "overview" ? a.searchParams.delete(ee) : a.searchParams.set(ee, o), window.history.replaceState(window.history.state, "", a);
  } catch {
  }
}
const mi = ["Last7Days", "Last30Days", "ThisMonth"];
var lt, G, V, p, P, he, ks, Ss, Es, H, Ls, Ts, F, Us, Ms, I, Ps, Rs, R, de, qs, Cs, Ns, pe, As, zs;
const Dt = class Dt extends dt {
  constructor() {
    super();
    g(this, p);
    /** Guards against a slow response for an earlier page or period overwriting a newer one. */
    g(this, lt, 0);
    g(this, G, 0);
    g(this, V, 0);
    g(this, H, 0);
    g(this, F, 0);
    g(this, I, 0);
    g(this, R, 0);
    this.pageUrl = void 0, this.site = void 0, this.siteName = void 0, this._period = Ve, this._range = je(), this._loadState = "loading", this._page = null, this._errorMessage = "", this._visits = null, this._visitsLoading = !1, this._visitsError = "", this._sources = null, this._sourcesLoading = !1, this._sourcesError = "", this._goals = null, this._goalsLoading = !1, this._goalsError = "", this._events = null, this._eventsLoading = !1, this._eventsError = "", this._audience = null, this._audienceLoading = !1, this._audienceError = "", this._flowRequested = !1, this._flow = null, this._flowLoading = !1, this._flowError = "";
  }
  updated(t) {
    if (t.has("apiBase") && this.checkSetup(), t.has("pageUrl") || t.has("site") || t.has("_period") || t.has("_range") || t.has("apiBase")) {
      if (this._period === "Custom" && Nt(this._range)) return;
      l(this, p, ks).call(this), l(this, p, Ss).call(this), l(this, p, Es).call(this), l(this, p, Ls).call(this), l(this, p, Us).call(this), l(this, p, Ps).call(this), t.has("pageUrl") ? ($(this, R)._++, this._flowRequested = !1, this._flow = null, this._flowError = "", this._flowLoading = !1) : this._flowRequested && l(this, p, de).call(this);
    }
  }
  /** Performance only: the SEO, Accessibility and AI tabs return if and when those features are built (US-1177). */
  render() {
    return this._setupProblems.length ? Ye(this._setupProblems) : l(this, p, zs).call(this);
  }
};
lt = new WeakMap(), G = new WeakMap(), V = new WeakMap(), p = new WeakSet(), P = function() {
  return Be(this._period, this._range) + (this.site ? `&site=${encodeURIComponent(this.site)}` : "");
}, he = function() {
  return this._period === "Custom" ? Te(this._range) > 1 : mi.includes(this._period);
}, ks = async function() {
  const t = ++$(this, lt)._;
  if (this.pageUrl) {
    this._loadState = "loading";
    try {
      const e = await this.apiGetLatest("page", `/page?url=${encodeURIComponent(this.pageUrl)}&${u(this, p, P)}`);
      if (!e.ok) throw new Error(`HTTP ${e.status}`);
      const i = await e.json();
      if (t !== u(this, lt)) return;
      this._page = i, this._loadState = "loaded";
    } catch (e) {
      if (t !== u(this, lt)) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
    }
  }
}, Ss = async function() {
  const t = ++$(this, G)._;
  if (this._visitsError = "", !this.pageUrl || !u(this, p, he)) {
    this._visits = null;
    return;
  }
  this._visitsLoading = !0;
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?url=${encodeURIComponent(this.pageUrl)}&${u(this, p, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, G)) return;
    this._visits = i;
  } catch (e) {
    if (t !== u(this, G)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === u(this, G) && (this._visitsLoading = !1);
  }
}, Es = async function() {
  const t = ++$(this, V)._;
  if (this._sourcesError = "", !this.pageUrl) {
    this._sources = null;
    return;
  }
  this._sourcesLoading = !0;
  try {
    const e = await this.apiGetLatest("sources", `/sources?url=${encodeURIComponent(this.pageUrl)}&${u(this, p, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, V)) return;
    this._sources = i;
  } catch (e) {
    if (t !== u(this, V)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === u(this, V) && (this._sourcesLoading = !1);
  }
}, H = new WeakMap(), Ls = async function() {
  const t = ++$(this, H)._;
  if (this._goalsError = "", !this.pageUrl) {
    this._goals = null;
    return;
  }
  this._goalsLoading = !0;
  try {
    const e = await this.apiGetLatest("goals", `/goals?url=${encodeURIComponent(this.pageUrl)}&${u(this, p, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, H)) return;
    this._goals = i;
  } catch (e) {
    if (t !== u(this, H)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === u(this, H) && (this._goalsLoading = !1);
  }
}, Ts = function() {
  const t = s`<h3>Goals</h3>`;
  return this._goalsError ? s`${t}<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals ? s`${t}<content-intelligence-goals page .goals=${this._goals} ?loading=${this._goalsLoading}></content-intelligence-goals>` : s`${t}<p class="muted goals-loading">Loading goals&hellip; the first time for a page can take up to a minute while Matomo processes it.</p>`;
}, F = new WeakMap(), Us = async function() {
  const t = ++$(this, F)._;
  if (this._eventsError = "", !this.pageUrl) {
    this._events = null;
    return;
  }
  this._eventsLoading = !0;
  try {
    const e = await this.apiGetLatest("events", `/events?url=${encodeURIComponent(this.pageUrl)}&${u(this, p, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, F)) return;
    this._events = i;
  } catch (e) {
    if (t !== u(this, F)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === u(this, F) && (this._eventsLoading = !1);
  }
}, Ms = function() {
  const t = s`<h3>Events</h3>`;
  return this._eventsError ? s`${t}<p class="error">Could not load events: ${this._eventsError}</p>` : this._events ? s`${t}<content-intelligence-events page .events=${this._events} ?loading=${this._eventsLoading}></content-intelligence-events>` : s`${t}<p class="muted events-loading">Loading events&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, I = new WeakMap(), Ps = async function() {
  const t = ++$(this, I)._;
  if (this._audienceError = "", !this.pageUrl) {
    this._audience = null;
    return;
  }
  this._audienceLoading = !0;
  try {
    const e = await this.apiGetLatest("audience", `/audience?url=${encodeURIComponent(this.pageUrl)}&${u(this, p, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== u(this, I)) return;
    this._audience = i;
  } catch (e) {
    if (t !== u(this, I)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === u(this, I) && (this._audienceLoading = !1);
  }
}, Rs = function() {
  const t = s`<h3>Devices and locations</h3>`;
  return this._audienceError ? s`${t}<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience ? s`${t}<content-intelligence-audience page .audience=${this._audience} ?loading=${this._audienceLoading}></content-intelligence-audience>` : s`${t}<p class="muted audience-loading">Loading devices and locations&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, R = new WeakMap(), de = async function() {
  const t = ++$(this, R)._;
  if (this._flowRequested = !0, this._flowError = "", !!this.pageUrl) {
    this._flowLoading = !0;
    try {
      const e = await this.apiGetLatest("page-flow", `/page-flow?url=${encodeURIComponent(this.pageUrl)}&${u(this, p, P)}`);
      if (!e.ok) {
        const r = await e.json().catch(() => null);
        throw new Error((r == null ? void 0 : r.detail) ?? `HTTP ${e.status}`);
      }
      const i = await e.json();
      if (t !== u(this, R)) return;
      this._flow = i;
    } catch (e) {
      if (t !== u(this, R)) return;
      this._flowError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      t === u(this, R) && (this._flowLoading = !1);
    }
  }
}, qs = function() {
  const t = s`<h3>Page flow</h3>`;
  return this._flowRequested ? this._flowError ? s`${t}<p class="error flow-error">Could not load the page flow: ${this._flowError}</p>` : this._flow ? s`${t}<content-intelligence-page-flow .flow=${this._flow} ?loading=${this._flowLoading}></content-intelligence-page-flow>` : s`${t}<p class="muted flow-loading">Loading the page flow&hellip; this can take up to half a minute.</p>` : s`${t}
        <p class="muted flow-intro">Where visitors came from and went next. Matomo works this out from raw visit data, which can take up to half a minute for a long period.</p>
        <button class="show-flow" @click=${() => l(this, p, de).call(this)}>Show page flow</button>`;
}, Cs = function() {
  const t = s`<h3>Where visitors came from</h3>`;
  return this._sourcesError ? s`${t}<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources ? s`${t}
      <content-intelligence-sources entry-page .sources=${this._sources} ?loading=${this._sourcesLoading}></content-intelligence-sources>` : s`${t}<p class="muted sources-loading">Loading traffic sources&hellip; the first time for a page can take a few seconds.</p>`;
}, Ns = function() {
  return u(this, p, he) ? this._visitsError ? s`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits ? s`<h3>Visits per day</h3>
      <content-intelligence-visits-chart .series=${this._visits} ?loading=${this._visitsLoading}></content-intelligence-visits-chart>` : s`<p class="muted">Loading visits over time&hellip;</p>` : "";
}, /** The badge with every reason visible, no click needed; NotEnoughData is shown as such, never as healthy. */
pe = function(t) {
  return t ? s`
      <div class="page-status">
        ${Xe(t.level)}
        <ul class="status-reasons">
          ${t.reasons.map((e) => s`<li data-code=${e.code}>${e.text}</li>`)}
        </ul>
      </div>
    ` : "";
}, As = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on page", value: t.avgTimeOnPageSeconds, previous: e == null ? void 0 : e.avgTimeOnPageSeconds, kind: "duration" },
    { label: "Exit rate", value: t.exitRate, previous: e == null ? void 0 : e.exitRate, kind: "rate" }
  ];
}, zs = function() {
  return this.pageUrl === void 0 ? s`<p class="muted">Loading page&hellip;</p>` : this.pageUrl === "" ? s`<p class="muted no-url">Publish this page to see its analytics.</p>` : s`
      <p class="muted page-url">${this.pageUrl}</p>
      ${this.siteName ? s`<p class="muted site-name">Site: ${this.siteName}</p>` : ""}
      ${Ge(this._period, this._range, (t) => this._period = t, (t) => this._range = t)}
      ${this._loadState === "loading" ? s`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? s`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : this._page.hasData ? s`
            ${l(this, p, pe).call(this, this._page.status)}
            ${this._page.previous ? s`<p class="muted compare-note">${He(this._period, this._range)}</p>` : ""}
            ${We(l(this, p, As).call(this, this._page))}
            ${l(this, p, Ns).call(this)}
            ${l(this, p, Cs).call(this)}
            ${l(this, p, Ts).call(this)}
            ${l(this, p, Ms).call(this)}
            ${l(this, p, Rs).call(this)}
            ${l(this, p, qs).call(this)}
          ` : s`${l(this, p, pe).call(this, this._page.status)}<p class="muted no-data">No analytics for this page in this period.</p>`}
    `;
}, Dt.properties = {
  ...dt.properties,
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
}, Dt.styles = [
  kt,
  Qe,
  x`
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
let ue = Dt;
const D = [
  { key: "visits", label: "Visits", color: "var(--ci-series-1, #2a78d6)" },
  { key: "pageViews", label: "Page views", color: "var(--ci-series-2, #eb6834)" }
], Et = 220, _ = { top: 12, right: 56, bottom: 28, left: 48 }, vi = 14;
function $i(o) {
  const [a, t, e, i, r] = o.split(/[-T:]/).map(Number);
  return new Date(a, t - 1, e, i, r);
}
function pt(o, a) {
  const t = $i(o);
  return a === "hour" ? `${String(t.getHours()).padStart(2, "0")}:00` : t.toLocaleDateString(void 0, { day: "numeric", month: "short" });
}
function bi(o) {
  if (o <= 0) return { top: 4, step: 1 };
  const a = o / 4, t = 10 ** Math.floor(Math.log10(a)), e = [1, 2, 5, 10].map((i) => i * t).find((i) => i >= a);
  return { top: Math.ceil(o / e) * e, step: e };
}
function _i(o, a) {
  return a >= 1e4 && o > 0 ? `${Math.round(o / 1e3)}K` : o.toLocaleString();
}
var $t, A, Ds, Os, js;
const Ot = class Ot extends L {
  constructor() {
    super();
    g(this, A);
    g(this, $t, new ResizeObserver(([t]) => this._width = Math.round(t.contentRect.width)));
    this.series = null, this.loading = !1, this._width = 0, this._active = null;
  }
  connectedCallback() {
    super.connectedCallback(), u(this, $t).observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), u(this, $t).disconnect();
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
    const i = Math.max(this._width, 280), r = i - _.left - _.right, h = Et - _.top - _.bottom, { top: c, step: m } = bi(Math.max(...e.map((d) => Math.max(d.visits, d.pageViews)))), v = (d) => _.top + h - d / c * h, f = (d) => l(this, A, Ds).call(this, d, e.length, r), U = Array.from({ length: Math.round(c / m) + 1 }, (d, k) => k * m), w = Math.max(1, Math.ceil(e.length / Math.max(2, Math.floor(r / 64)))), T = e.map((d, k) => ({ i: k, text: pt(d.start, t.interval) })).filter(({ i: d }) => d % w === 0), z = e[e.length - 1], Y = D.map((d) => ({ ...d, value: z[d.key], y: v(z[d.key]) })), St = Math.abs(Y[0].y - Y[1].y) >= vi, y = this._active, Me = t.interval === "hour" ? "hour" : "day", Pe = (d) => e.reduce((k, Jt) => k + Jt[d], 0).toLocaleString(), Zs = `Visits and page views per ${Me}, ${pt(e[0].start, t.interval)} to ${pt(z.start, t.interval)}: ${Pe("visits")} visits and ${Pe("pageViews")} page views in total. Use the arrow keys to read each ${Me}.`, ti = y === null ? 0 : Math.min(Math.max(f(y) + 12, 0), i - 150);
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <div class="legend">
          ${D.map((d) => s`<span><span class="key" style="background:${d.color}"></span>${d.label}</span>`)}
        </div>
        <svg width=${i} height=${Et} role="img" tabindex="0" aria-label=${Zs}
          @pointermove=${(d) => l(this, A, Os).call(this, d, e.length, r)}
          @pointerleave=${() => this._active = null}
          @keydown=${(d) => l(this, A, js).call(this, d, e.length)}
          @blur=${() => this._active = null}>
          ${U.map((d) => X`
            <line class="grid" x1=${_.left} x2=${_.left + r} y1=${v(d)} y2=${v(d)}></line>
            <text class="axis-text" x=${_.left - 8} y=${v(d)} text-anchor="end" dominant-baseline="middle">${_i(d, c)}</text>
          `)}
          ${T.map(({ i: d, text: k }) => X`
            <text class="axis-text x-label" x=${f(d)} y=${Et - 8} text-anchor="middle">${k}</text>
          `)}
          ${[...D].reverse().map((d) => X`
            <polyline class="line line-${d.key}" fill="none" stroke=${d.color} stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round"
              points=${e.map((k, Jt) => `${f(Jt)},${v(k[d.key])}`).join(" ")}></polyline>
          `)}
          ${St ? Y.map((d) => X`
            <text class="end-label" x=${f(e.length - 1) + 8} y=${d.y} dominant-baseline="middle">${d.value.toLocaleString()}</text>
          `) : ""}
          ${y === null ? "" : X`
            <line class="crosshair" x1=${f(y)} x2=${f(y)} y1=${_.top} y2=${_.top + h}></line>
            ${D.map((d) => X`<circle class="dot" cx=${f(y)} cy=${v(e[y][d.key])} r="4" fill=${d.color}></circle>`)}
          `}
          <rect x=${_.left - 8} y="0" width=${r + 16} height=${Et} fill="transparent"></rect>
        </svg>
        ${y === null ? "" : s`
          <div class="tooltip" style="left:${ti}px; top:${_.top + 24}px" role="status">
            <div>${pt(e[y].start, t.interval)}</div>
            ${D.map((d) => s`
              <div><span class="key" style="background:${d.color}"></span><strong>${e[y][d.key].toLocaleString()}</strong> ${d.label}</div>
            `)}
          </div>
        `}
      </div>
      <details>
        <summary>Show figures</summary>
        <table>
          <thead><tr><th>${t.interval === "hour" ? "Hour" : "Day"}</th>${D.map((d) => s`<th>${d.label}</th>`)}</tr></thead>
          <tbody>
            ${e.map((d) => s`<tr><td>${pt(d.start, t.interval)}</td>${D.map((k) => s`<td>${d[k.key].toLocaleString()}</td>`)}</tr>`)}
          </tbody>
        </table>
      </details>
    `;
  }
};
$t = new WeakMap(), A = new WeakSet(), Ds = function(t, e, i) {
  return _.left + (e === 1 ? i / 2 : t / (e - 1) * i);
}, Os = function(t, e, i) {
  const r = t.currentTarget.getBoundingClientRect().left, h = e === 1 ? 0 : (t.clientX - r - _.left) / i;
  this._active = Math.max(0, Math.min(e - 1, Math.round(h * (e - 1))));
}, js = function(t, e) {
  const i = { ArrowRight: 1, ArrowLeft: -1 };
  if (t.key === "Home") this._active = 0;
  else if (t.key === "End") this._active = e - 1;
  else if (t.key in i) this._active = Math.max(0, Math.min(e - 1, (this._active ?? -i[t.key]) + i[t.key]));
  else if (t.key === "Escape") this._active = null;
  else return;
  t.preventDefault();
}, Ot.properties = {
  series: { attribute: !1 },
  loading: { type: Boolean },
  _width: { state: !0 },
  _active: { state: !0 }
}, Ot.styles = x`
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
let ge = Ot;
const Bs = {
  search: "Search engines",
  direct: "Direct",
  websites: "Websites",
  social: "Social networks",
  aiassistants: "AI assistants",
  campaigns: "Campaigns",
  other: "Other"
};
var ct, Rt;
const jt = class jt extends L {
  constructor() {
    super();
    g(this, ct);
    this.sources = null, this.loading = !1, this.entryPage = !1;
  }
  render() {
    const t = this.sources;
    if (!t) return s``;
    if (t.totalVisits === 0)
      return s`<p class="muted no-sources">${this.entryPage ? "No visits started on this page in this period." : "No visits in this period."}</p>`;
    const e = [...t.channels].sort((h, c) => c.visits - h.visits), i = Math.max(...e.map((h) => h.visits)), r = (h) => `${h.toLocaleString()} ${h === 1 ? "visit" : "visits"}`;
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">${this.entryPage ? `${r(t.totalVisits)} started on this page.` : `${r(t.totalVisits)} in total.`}</p>
        <ul class="channels" aria-label="Visits by channel">
          ${e.map(
      (h) => s`
              <li class="channel" data-channel=${h.channel}>
                <span class="name">${Bs[h.channel]}</span>
                <span class="track" aria-hidden="true">
                  <span class="bar ${h.visits === 0 ? "zero" : ""}" style="display:block; width:${h.visits / i * 100}%"></span>
                </span>
                <span class="figure"><strong>${h.share.toFixed(1)}%</strong> <span class="count">(${h.visits.toLocaleString()})</span></span>
              </li>
            `
    )}
        </ul>
        <div class="lists">
          ${l(this, ct, Rt).call(this, "Top websites", "websites", t.websites, "No visits from other websites in this period.")}
          ${l(this, ct, Rt).call(this, "Campaigns", "campaigns", t.campaigns, "No campaign visits in this period.")}
          ${t.aiAssistantsAvailable === !1 ? s`<section class="ai-assistants"><h4>AI assistants</h4>
                <p class="muted empty ai-unavailable">Not reported by this Matomo (AI assistants need Matomo 5.5 or later).</p></section>` : t.aiAssistants ? l(this, ct, Rt).call(this, "AI assistants", "ai-assistants", t.aiAssistants, "No visits from AI assistants in this period.") : ""}
        </div>
      </div>
    `;
  }
};
ct = new WeakSet(), Rt = function(t, e, i, r) {
  return s`
      <section class=${e}>
        <h4>${t}</h4>
        ${i.length === 0 ? s`<p class="muted empty">${r}</p>` : s`<ol>
              ${i.map((h) => s`<li><span class="name">${h.name}</span><span class="visits">${h.visits.toLocaleString()}</span></li>`)}
            </ol>`}
      </section>
    `;
}, jt.properties = {
  sources: { attribute: !1 },
  loading: { type: Boolean },
  entryPage: { type: Boolean, attribute: "entry-page" }
}, jt.styles = x`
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
let fe = jt;
const Ae = "Set them up in Matomo under Goals → Manage goals to see their conversions here.", ze = (o) => o.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), Bt = class Bt extends L {
  constructor() {
    super(), this.goals = null, this.loading = !1, this.page = !1;
  }
  render() {
    var i;
    const a = this.goals;
    if (!a) return s``;
    if (!a.configured && a.goals.length === 0)
      return s`<p class="muted no-goals">No goals are set up in Matomo for this site. ${Ae}</p>`;
    const t = a.goals.some((r) => r.revenue > 0), e = C({ value: a.conversions, previous: (i = a.previous) == null ? void 0 : i.conversions, kind: "count" });
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        ${this.page ? s`<p class="muted attribution">Conversions in visits that viewed this page: a conversion counts for every page its visit viewed.</p>` : ""}
        ${this.page && a.conversions === 0 ? s`<p class="muted no-conversions">No conversions in visits that viewed this page in this period.</p>` : s`
              <p class="summary">
                <strong>${a.conversions.toLocaleString()}</strong> ${a.conversions === 1 ? "conversion" : "conversions"}${e}
                <span class="muted">&middot; ${a.conversionRate.toFixed(2)}% conversion rate${a.revenue > 0 ? s` &middot; ${ze(a.revenue)} revenue` : ""}</span>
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
      (r) => s`
                      <tr data-goal=${r.id}>
                        <td class="name">${r.name}</td>
                        <td class="numeric">${r.conversions.toLocaleString()}${C({ value: r.conversions, previous: r.previousConversions, kind: "count" })}</td>
                        <td class="numeric">${r.conversionRate.toFixed(2)}%</td>
                        ${t ? s`<td class="numeric">${ze(r.revenue)}</td>` : ""}
                      </tr>
                    `
    )}
                </tbody>
              </table>
            `}
        ${a.configured ? "" : s`<p class="muted no-goals-hint">No other goals are set up in Matomo for this site. ${Ae}</p>`}
      </div>
    `;
  }
};
Bt.properties = {
  goals: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Bt.styles = x`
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
let me = Bt;
const xi = "Events come from Matomo event tracking, for example a form's submit sent as category Form, action Submit.", Gt = class Gt extends L {
  constructor() {
    super(), this.events = null, this.loading = !1, this.page = !1;
  }
  render() {
    var r, h;
    const a = this.events;
    if (!a) return s``;
    const t = (c) => s`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${c}</div>`;
    if (a.total === 0)
      return t(
        this.page ? s`<p class="muted no-events">No events were sent from this page in this period.</p>` : s`<p class="muted no-events">No events were recorded in this period. ${xi}</p>`
      );
    const e = a.events.some((c) => c.value > 0), i = a.highlightCategories;
    return t(s`
      ${this.page ? s`<p class="muted attribution">Events sent from this page.</p>` : ""}
      <p class="summary">
        <strong>${a.total.toLocaleString()}</strong> ${a.total === 1 ? "event" : "events"}${C({ value: a.total, previous: (r = a.previous) == null ? void 0 : r.total, kind: "count" })}
        ${i.length > 0 ? s`<span class="highlighted-total"
              >&middot; <strong>${a.highlightedEvents.toLocaleString()}</strong> ${i.join(", ")}${C({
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
                <td class="numeric">${c.events.toLocaleString()}${C({ value: c.events, previous: c.previousEvents, kind: "count" })}</td>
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
Gt.properties = {
  events: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Gt.styles = x`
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
let ve = Gt;
const yi = "Turn it on in Matomo under Administration → Websites → Manage: edit the site and enable Site search, with the query parameter your search page uses (for example q).";
var bt, be;
const Vt = class Vt extends L {
  constructor() {
    super();
    g(this, bt);
    this.search = null, this.loading = !1;
  }
  render() {
    var i, r;
    const t = this.search;
    if (!t) return s``;
    const e = (h) => s`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${h}</div>`;
    return t.enabled ? t.searches === 0 ? e(s`<p class="muted no-searches">No searches on the site in this period.</p>`) : e(s`
      <p class="summary">
        <strong>${t.searches.toLocaleString()}</strong> ${t.searches === 1 ? "search" : "searches"}${C({ value: t.searches, previous: (i = t.previous) == null ? void 0 : i.searches, kind: "count" })}
        <span class="muted no-result-total"
          >&middot; ${t.noResultSearches.toLocaleString()} found nothing${C({
      value: t.noResultSearches,
      previous: (r = t.previous) == null ? void 0 : r.noResultSearches,
      kind: "count",
      lowerIsBetter: !0
    })}</span
        >
      </p>
      <div class="lists">
        <section>
          <h4>Top keywords</h4>
          <p class="muted">What visitors searched for most.</p>
          ${l(this, bt, be).call(this, "keywords", t.keywords)}
        </section>
        <section>
          <h4>Searches that found nothing</h4>
          <p class="muted">Possible content gaps: visitors looked for these and got no results.</p>
          ${t.noResultKeywords.length > 0 ? l(this, bt, be).call(this, "no-results", t.noResultKeywords) : s`<p class="muted none-without-results">Every search found something in this period.</p>`}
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
    `) : e(s`<p class="muted search-off">Site search tracking is off in Matomo for this site. ${yi}</p>`);
  }
};
bt = new WeakSet(), be = function(t, e) {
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
}, Vt.properties = {
  search: { attribute: !1 },
  loading: { type: Boolean }
}, Vt.styles = x`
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
let $e = Vt;
var _t, xe;
const Ht = class Ht extends L {
  constructor() {
    super();
    g(this, _t);
    this.flow = null, this.loading = !1;
  }
  render() {
    const t = this.flow;
    if (!t) return s``;
    if (!t.hasData) return s`<p class="muted no-flow">No views of this page in this period, so there is no flow to show.</p>`;
    const e = (c) => ({ kind: "Page", label: c.label === "Others" ? "Other pages" : c.label, count: c.count }), i = (c) => ({ kind: "Site search", label: c.label === "Others" ? "Other searches" : c.label, count: c.count }), r = [
      ...t.previousPages.map(e),
      ...t.entrySources.map((c) => ({ kind: "From outside", label: Bs[c.channel] ?? c.channel, count: c.visits })),
      ...t.previousSiteSearches.map(i)
    ].sort((c, m) => m.count - c.count), h = [
      ...t.followingPages.map(e),
      ...t.followingSiteSearches.map(i),
      ...t.outlinks.map((c) => ({ kind: "Link", label: c.label === "Others" ? "Other links" : c.label, count: c.count })),
      ...t.downloads.map((c) => ({ kind: "Download", label: c.label === "Others" ? "Other downloads" : c.label, count: c.count })),
      ...t.exits > 0 ? [{ kind: "Left", label: "Left the site", count: t.exits }] : []
    ].sort((c, m) => m.count - c.count);
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="summary">
          <strong>${t.pageViews.toLocaleString()}</strong> ${t.pageViews === 1 ? "view" : "views"}:
          ${t.entries.toLocaleString()} started the visit here, ${t.exits.toLocaleString()} ended it here${t.loops > 0 ? s`, ${t.loops.toLocaleString()} ${t.loops === 1 ? "reload" : "reloads"}` : ""}.
        </p>
        <div class="columns">
          <section>
            <h4>Came from</h4>
            ${l(this, _t, xe).call(this, "came-from", r, "Nothing recorded.")}
          </section>
          <section>
            <h4>Went next</h4>
            ${l(this, _t, xe).call(this, "went-next", h, "Nothing recorded.")}
          </section>
        </div>
      </div>
    `;
  }
};
_t = new WeakSet(), xe = function(t, e, i) {
  return e.length === 0 ? s`<p class="muted">${i}</p>` : s`
      <table class=${t}>
        <tbody>
          ${e.map(
    (r) => s`<tr>
              <td class="kind">${r.kind}</td>
              <td class="label">${r.label}</td>
              <td class="numeric">${r.count.toLocaleString()}</td>
            </tr>`
  )}
        </tbody>
      </table>
    `;
}, Ht.properties = {
  flow: { attribute: !1 },
  loading: { type: Boolean }
}, Ht.styles = x`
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
let _e = Ht;
var q, Q;
const Ft = class Ft extends L {
  constructor() {
    super();
    g(this, q);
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
            ${l(this, q, Q).call(this, "Device type", "device-types", t.deviceTypes)}
            ${l(this, q, Q).call(this, "Browser", "browsers", t.browsers)}
            ${l(this, q, Q).call(this, "Operating system", "operating-systems", t.operatingSystems)}
          </div>
          <div class="locations">
            ${l(this, q, Q).call(this, "Country", "countries", t.countries.map((e) => ({ label: e.name, visits: e.visits, share: e.share })))}
            ${l(this, q, Q).call(this, "Region", "regions", t.regions)}
          </div>
        </div>
      </div>
    ` : s``;
  }
};
q = new WeakSet(), Q = function(t, e, i) {
  if (i.length === 0) return "";
  const r = Math.max(...i.map((h) => h.visits));
  return s`
      <section class=${e}>
        <h4>${t}</h4>
        <ul aria-label=${t}>
          ${i.map(
    (h) => s`
              <li title="${h.visits.toLocaleString()} ${h.visits === 1 ? "visit" : "visits"}">
                <span class="name">${h.label}</span>
                <span class="track" aria-hidden="true"><span class="bar" style="width:${h.visits / r * 100}%"></span></span>
                <span class="figure">${h.share.toFixed(1)}%</span>
              </li>
            `
  )}
        </ul>
      </section>
    `;
}, Ft.properties = {
  audience: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Ft.styles = x`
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
let ye = Ft;
const wi = [
  { id: "visitors", name: "Visitors" },
  { id: "behaviour", name: "Behaviour" },
  { id: "acquisition", name: "Acquisition" },
  { id: "goals", name: "Goals" },
  { id: "ecommerce", name: "Ecommerce" },
  { id: "funnels", name: "Funnels" },
  { id: "forms", name: "Forms" },
  { id: "media", name: "Media" },
  { id: "ab-tests", name: "A/B Tests" },
  { id: "custom-reports", name: "Custom Reports" },
  { id: "crashes", name: "Crashes" },
  { id: "ai-assistants", name: "AI Assistants" }
];
function At(o, a, t) {
  if (a == null || Number.isNaN(a)) return "–";
  switch (o) {
    case "percent":
      return `${(a * 100).toLocaleString(void 0, { maximumFractionDigits: 1 })}%`;
    case "duration":
      return Ke(Math.round(a));
    case "money":
      try {
        return t ? a.toLocaleString(void 0, { style: "currency", currency: t, maximumFractionDigits: 0 }) : a.toLocaleString(void 0, { maximumFractionDigits: 2 });
      } catch {
        return a.toLocaleString(void 0, { maximumFractionDigits: 2 });
      }
    default:
      return a.toLocaleString(void 0, { maximumFractionDigits: a < 10 ? 1 : 0 });
  }
}
const ki = 0.1;
function De(o) {
  return o.length > 1 && o[1] === o[1].toLowerCase() ? o[0].toLowerCase() + o.slice(1) : o;
}
function Si(o) {
  var r;
  const a = o.report.metrics;
  if (a.length === 0) return null;
  if (o.report.single) {
    const h = a[0];
    if (o.totals[h.id] === 0 && !((r = o.previousTotals) != null && r[h.id])) return `No ${De(h.name)} in this period.`;
    const m = [];
    return a.forEach((v, f) => {
      var St;
      if (m.length >= 2) return;
      const U = o.totals[v.id], w = (St = o.previousTotals) == null ? void 0 : St[v.id];
      if (U == null) return;
      const T = At(v.kind, U, o.currency);
      if (w == null) {
        f === 0 && m.push(`${v.name}: ${T}.`);
        return;
      }
      if (v.kind === "percent") {
        const y = (U - w) * 100;
        if (Math.abs(y) < 1) {
          f === 0 && m.push(`${v.name} held steady at ${T}.`);
          return;
        }
        m.push(`${v.name} ${y > 0 ? "rose" : "fell"} from ${At(v.kind, w)} to ${T}.`);
        return;
      }
      if (w === 0) {
        f === 0 && m.push(`${v.name}: ${T}, from none in the previous period.`);
        return;
      }
      const z = (U - w) / w;
      if (Math.abs(z) < ki && f > 0) return;
      const Y = Math.round(Math.abs(z) * 100);
      m.push(Y === 0 ? `${v.name} held steady at ${T}.` : `${v.name} ${z > 0 ? "rose" : "fell"} ${Y}% to ${T} compared with the previous period.`);
    }), m.length ? m.join(" ") : null;
  }
  const t = o.rows[0];
  if (!t) return null;
  const e = a[0], i = t.share !== null && t.share !== void 0 ? ` with ${Math.round(t.share * 100)}% of ${De(e.name)}` : "";
  return `${t.label} leads${i}.`;
}
function Ei(o) {
  return o.reports.find((a) => a.single) ?? o.reports[0];
}
const Gs = x`
  .report {
    margin: 0 0 28px;
    max-width: 900px;
  }

  .report h4 {
    margin: 0 0 2px;
    font-size: 1rem;
  }

  .report .about {
    margin: 0 0 8px;
    font-size: 0.9rem;
  }

  .report .original {
    font-size: 0.75rem;
  }

  .report table {
    border-collapse: collapse;
    width: 100%;
    background: var(--uui-color-surface, #fff);
  }

  .report th,
  .report td {
    text-align: left;
    padding: 6px 10px;
    border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
  }

  .report th {
    font-size: 0.75rem;
    color: var(--uui-color-text-alt, #6f6f72);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .report .numeric {
    text-align: right;
    white-space: nowrap;
  }

  .report .item {
    word-break: break-word;
  }

  .report .share {
    display: inline-block;
    height: 6px;
    margin-left: 8px;
    vertical-align: middle;
    border-radius: 3px;
    background: var(--uui-color-interactive, #3544b1);
    opacity: 0.5;
  }

  .report .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .report .tile {
    min-width: 9rem;
    padding: 10px 14px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    border-radius: 6px;
    background: var(--uui-color-surface, #fff);
  }

  .report .tile .value {
    display: block;
    font-size: 1.3rem;
  }

  .report .tile .change {
    font-size: 0.8rem;
  }

  .report button.more {
    margin-top: 6px;
  }
`;
var W, ut, ht, E, ft, Vs, Hs;
const It = class It extends L {
  constructor() {
    super();
    g(this, E);
    g(this, W, !1);
    g(this, ut);
    g(this, ht, 0);
    this.query = "", this._data = null, this._state = "idle", this._error = "", this._expanded = !1;
  }
  connectedCallback() {
    if (super.connectedCallback(), typeof IntersectionObserver > "u") {
      M(this, W, !0), l(this, E, ft).call(this);
      return;
    }
    M(this, ut, new IntersectionObserver((t) => {
      t.some((e) => e.isIntersecting) && !u(this, W) && (M(this, W, !0), l(this, E, ft).call(this));
    }, { rootMargin: "200px" })), u(this, ut).observe(this);
  }
  disconnectedCallback() {
    var t;
    super.disconnectedCallback(), (t = u(this, ut)) == null || t.disconnect();
  }
  updated(t) {
    const e = t.has("report") && t.get("report") !== void 0;
    (t.has("query") && t.get("query") !== void 0 || e) && (this._expanded = !1, e && (this._data = null), u(this, W) && l(this, E, ft).call(this));
  }
  render() {
    if (!this.report) return "";
    const t = this.report;
    return s`<section class="report" aria-label=${t.name}>
      <h4>${t.name}</h4>
      <p class="about muted">
        ${t.description ?? ""}
        ${t.name !== t.originalName ? s` <span class="original">(In Matomo: ${t.originalName})</span>` : ""}
      </p>
      ${l(this, E, Hs).call(this)}
    </section>`;
  }
};
W = new WeakMap(), ut = new WeakMap(), ht = new WeakMap(), E = new WeakSet(), ft = async function() {
  if (!this.report || !this.load) return;
  const t = ++$(this, ht)._;
  this._state = "loading";
  const e = this._expanded ? 100 : 10, i = this.report.single ? "&compare=true" : "";
  try {
    const r = await this.load(`/reports/report?id=${encodeURIComponent(this.report.id)}&limit=${e}${i}&${this.query}`);
    if (!r.ok) throw new Error(r.status === 503 ? "Matomo didn't answer in time" : `HTTP ${r.status}`);
    const h = await r.json();
    if (t !== u(this, ht)) return;
    this._data = h, this._state = "loaded";
  } catch (r) {
    if (t !== u(this, ht)) return;
    this._error = r instanceof Error ? r.message : "Unknown error", this._state = "error";
  }
}, Vs = function() {
  this._expanded = !0, l(this, E, ft).call(this);
}, Hs = function() {
  if (this._state === "error") return s`<p class="error">Could not load this report: ${this._error}</p>`;
  if (!this._data) return s`<p class="muted">Loading&hellip;</p>`;
  const t = this._data, e = t.report.metrics;
  return t.report.single ? e.some((r) => t.totals[r.id] !== null && t.totals[r.id] !== void 0) ? s`<div class="tiles" aria-busy=${this._state === "loading"}>
        ${e.map((r) => {
    var v;
    const h = t.totals[r.id], c = (v = t.previousTotals) == null ? void 0 : v[r.id];
    let m = "";
    if (h != null && c !== null && c !== void 0) {
      if (r.kind === "percent") {
        const f = Math.round((h - c) * 1e3) / 10;
        m = f === 0 ? "no change" : `${f > 0 ? "+" : ""}${f} pts`;
      } else if (c !== 0) {
        const f = Math.round((h - c) / c * 100);
        m = f === 0 ? "no change" : `${f > 0 ? "+" : ""}${f}%`;
      }
    }
    return s`<div class="tile" title=${r.description ?? ""}>
            <span class="label muted">${r.name}</span>
            <span class="value">${At(r.kind, h, t.currency)}</span>
            ${m ? s`<span class="change muted">${m} vs previous period</span>` : ""}
          </div>`;
  })}
      </div>` : s`<p class="muted">No data for this period.</p>` : t.rows.length === 0 ? s`<p class="muted">No data for this period.</p>` : s`
      <table aria-busy=${this._state === "loading"}>
        <thead>
          <tr>
            <th scope="col">${t.report.dimension ?? "Item"}</th>
            ${e.map((i, r) => s`<th scope="col" class="numeric" title=${i.description ?? ""}>${i.name}${r === 0 ? " (share)" : ""}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${t.rows.map(
    (i) => s`<tr>
              <td class="item">${i.editUrl ? s`<a href=${i.editUrl}>${i.label}</a>` : i.label}</td>
              ${e.map((r, h) => s`<td class="numeric">
                ${At(r.kind, i.values[r.id], t.currency)}${h === 0 && i.share !== null ? s` <span class="muted">(${Math.round(i.share * 100)}%)</span><span class="share" style="width:${Math.max(2, Math.round(i.share * 60))}px" aria-hidden="true"></span>` : ""}
              </td>`)}
            </tr>`
  )}
        </tbody>
      </table>
      ${t.hasMore && !this._expanded ? s`<button class="more" @click=${l(this, E, Vs)} ?disabled=${this._state === "loading"}>Show more</button>` : ""}
    `;
}, It.properties = {
  report: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _data: { state: !0 },
  _state: { state: !0 },
  _error: { state: !0 },
  _expanded: { state: !0 }
}, It.styles = [kt, Gs];
let we = It;
var xt, Wt, Fs;
const Kt = class Kt extends L {
  constructor() {
    super();
    g(this, Wt);
    g(this, xt, 0);
    this.query = "", this._summary = null;
  }
  updated(t) {
    (t.has("query") || t.has("section")) && l(this, Wt, Fs).call(this);
  }
  render() {
    if (!this.section) return "";
    const t = /* @__PURE__ */ new Map();
    for (const e of this.section.reports) {
      const i = e.group ?? "";
      t.has(i) || t.set(i, []), t.get(i).push(e);
    }
    return s`
      ${this._summary ? s`<p class="summary" role="status">${this._summary}</p>` : ""}
      <slot></slot>
      ${[...t.entries()].map(
      ([e, i]) => s`
          ${e && !(i.length === 1 && i[0].name === e) ? s`<h3>${e}</h3>` : ""}
          ${i.map((r) => s`<content-intelligence-report-block .report=${r} .query=${this.query} .load=${this.load}></content-intelligence-report-block>`)}
        `
    )}
    `;
  }
};
xt = new WeakMap(), Wt = new WeakSet(), Fs = async function() {
  const t = this.section ? Ei(this.section) : void 0;
  if (!t || !this.load) return;
  const e = ++$(this, xt)._;
  this._summary = null;
  try {
    const i = await this.load(`/reports/report?id=${encodeURIComponent(t.id)}&limit=10&compare=true&${this.query}`);
    if (!i.ok) return;
    const r = await i.json();
    e === u(this, xt) && (this._summary = Si(r));
  } catch {
  }
}, Kt.properties = {
  section: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _summary: { state: !0 }
}, Kt.styles = [
  kt,
  Gs,
  x`
      .summary {
        max-width: 900px;
        margin: 0 0 20px;
        padding: 12px 16px;
        border-left: 4px solid var(--uui-color-interactive, #3544b1);
        background: var(--uui-color-surface, #fff);
        font-size: 1.05rem;
      }

      h3 {
        margin: 28px 0 12px;
      }
    `
];
let ke = Kt;
const Oe = {
  default: "Default",
  config: "appsettings.json",
  siteConfig: "appsettings.json (this site)",
  settings: "Set here"
};
var b, qt, Is, Ws, Ks, Ys, Ee, Le, Xs;
const Yt = class Yt extends L {
  constructor() {
    super();
    g(this, b);
    this.site = "", this._settings = null, this._changes = {}, this._state = "loading", this._message = "";
  }
  updated(t) {
    (t.has("site") || t.has("load") && !this._settings) && l(this, b, Is).call(this);
  }
  render() {
    if (this._state === "error") return s`<p class="error">Could not load the settings: ${this._message}</p>`;
    if (!this._settings) return s`<p class="muted">Loading settings&hellip;</p>`;
    const t = this._settings, e = new Set(t.sections.map((c) => c.id)), i = wi.filter((c) => !e.has(c.id)), r = Object.keys(this._changes).length > 0, h = this._state === "saving";
    return s`
      <p class="intro">
        Choose which sections and reports editors see for this site. The settings apply to everyone.
        ${t.canEdit ? "" : s`<strong>Only administrators can change them.</strong>`}
        Defaults come from the site's appsettings.json (<code>ContentIntelligence:Reports</code>) and the built-in choice;
        what you set here overrides them.
      </p>
      ${i.length ? s`<p class="muted missing">Not available in this site's Matomo: ${i.map((c) => c.name).join(", ")}. They appear when the Matomo plugin is active.</p>` : ""}
      <div class="actions">
        <button @click=${l(this, b, Ks)} ?disabled=${!t.canEdit || !r || h}>Save</button>
        <button @click=${l(this, b, Ys)} ?disabled=${!t.canEdit || h}>Reset to defaults</button>
        <span role="status" class="muted">${this._message}</span>
      </div>
      ${t.sections.map((c) => {
      const m = l(this, b, Le).call(this, c.id, c.visible);
      let v;
      return s`<fieldset>
          <legend>${c.name}</legend>
          <label class="row section-row">
            <input type="checkbox" .checked=${m} ?disabled=${!t.canEdit || h}
              @change=${(f) => l(this, b, Ee).call(this, c.id, f.target.checked)} />
            <span class=${c.id in this._changes ? "changed" : ""}>Show the ${c.name} tab</span>
            <span class="source muted">${Oe[c.source]}</span>
          </label>
          ${c.reports.map((f) => {
        const U = f.group !== v ? s`<div class="group">${f.group ?? ""}</div>` : "";
        v = f.group;
        const w = l(this, b, Xs).call(this, f.hiddenReason);
        return s`${U}<label class="row">
              <input type="checkbox" .checked=${l(this, b, Le).call(this, f.id, f.visible)} ?disabled=${!t.canEdit || h || !m}
                @change=${(T) => l(this, b, Ee).call(this, f.id, T.target.checked)} />
              <span class=${f.id in this._changes ? "changed" : ""} title=${`Id for configuration: ${f.id}`}>${f.name}${f.name !== f.originalName ? s` <span class="muted">(${f.originalName})</span>` : ""}</span>
              <span class="source muted">${Oe[f.source]}</span>
              ${w ? s`<span class="note muted">${w}</span>` : ""}
            </label>`;
      })}
        </fieldset>`;
    })}
    `;
  }
};
b = new WeakSet(), qt = function() {
  return this.site ? `?site=${encodeURIComponent(this.site)}` : "";
}, Is = async function() {
  if (this.load) {
    this._state = "loading", this._changes = {};
    try {
      const t = await this.load(`/reports/settings${u(this, b, qt)}`);
      if (!t.ok) throw new Error(`HTTP ${t.status}`);
      this._settings = await t.json(), this._state = "loaded";
    } catch (t) {
      this._message = t instanceof Error ? t.message : "Unknown error", this._state = "error";
    }
  }
}, /** The overrides to save: every item already set here, plus the changes, minus changes back to the item's own default. */
Ws = function() {
  var e;
  const t = {};
  for (const i of ((e = this._settings) == null ? void 0 : e.sections) ?? []) {
    i.source === "settings" && (t[i.id] = i.visible);
    for (const r of i.reports) r.source === "settings" && (t[r.id] = r.visible);
  }
  return { ...t, ...this._changes };
}, Ks = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${u(this, b, qt)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overrides: l(this, b, Ws).call(this) })
    });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Saved. The tabs show the new settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Ys = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${u(this, b, qt)}`, { method: "DELETE" });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Back to the defaults from appsettings.json and the built-in settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Ee = function(t, e) {
  this._changes = { ...this._changes, [t]: e }, this._message = "";
}, Le = function(t, e) {
  return t in this._changes ? this._changes[t] : e;
}, Xs = function(t) {
  return t === "technical" ? "Starts hidden: technical detail most editors don't need." : t === "summarised" ? "Starts hidden: the tab already shows a summary of it." : "";
}, Yt.properties = {
  site: { type: String },
  load: { attribute: !1 },
  _settings: { state: !0 },
  _changes: { state: !0 },
  _state: { state: !0 },
  _message: { state: !0 }
}, Yt.styles = [
  kt,
  x`
      .intro {
        max-width: 900px;
      }

      fieldset {
        max-width: 900px;
        margin: 0 0 20px;
        padding: 12px 16px;
        border: 1px solid var(--uui-color-border, #e0e0e0);
        border-radius: 6px;
        background: var(--uui-color-surface, #fff);
      }

      legend {
        font-weight: bold;
        padding: 0 6px;
      }

      .row {
        display: grid;
        grid-template-columns: 1.5rem 1fr auto;
        gap: 4px 10px;
        align-items: baseline;
        padding: 4px 0;
      }

      .row.section-row {
        border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
        padding-bottom: 8px;
        margin-bottom: 6px;
      }

      .group {
        margin: 10px 0 2px;
        font-size: 0.8rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--uui-color-text-alt, #6f6f72);
      }

      .source {
        font-size: 0.75rem;
        white-space: nowrap;
      }

      .note {
        grid-column: 2 / 4;
        font-size: 0.8rem;
      }

      .actions {
        display: flex;
        gap: 12px;
        align-items: center;
        margin: 0 0 20px;
      }

      .changed {
        font-weight: bold;
      }
    `
];
let Se = Yt;
const Li = "/umbraco/api/content-intelligence";
function Qs(o) {
  var t;
  class a extends ri(o) {
    constructor(...r) {
      super(...r);
      g(this, t, this.getContext(si));
      this.apiBase = Li;
    }
    async requestInit() {
      var c;
      const r = (c = await u(this, t)) == null ? void 0 : c.getOpenApiConfiguration(), h = await (r == null ? void 0 : r.token());
      return { credentials: "include", headers: h ? { Authorization: `Bearer ${h}` } : {} };
    }
  }
  return t = new WeakMap(), a;
}
class Ti extends Qs(se) {
}
var Xt, K, yt, N, Ct, wt, Js;
class Ui extends Qs(ue) {
  constructor() {
    super();
    g(this, N);
    g(this, Xt, new ii(this));
    g(this, K);
    g(this, yt, null);
    g(this, wt);
    this.consumeContext(ni, (t) => {
      M(this, yt, (t == null ? void 0 : t.getVariantId().culture) ?? null), l(this, N, Ct).call(this);
    }), this.consumeContext(ai, (t) => {
      this.observe(t == null ? void 0 : t.unique, (e) => {
        M(this, K, e ?? void 0), l(this, N, Ct).call(this);
      }, "observeUnique");
    }), this.consumeContext(ei, (t) => {
      t == null || t.addEventListener(oi.TYPE, (e) => {
        e.getUnique() === u(this, K) && l(this, N, Ct).call(this);
      });
    });
  }
}
Xt = new WeakMap(), K = new WeakMap(), yt = new WeakMap(), N = new WeakSet(), Ct = async function() {
  var h, c;
  const t = u(this, K);
  if (!t) return;
  const [{ data: e }, i] = await Promise.all([u(this, Xt).requestItems([t]), l(this, N, Js).call(this, t)]);
  if (t !== u(this, K)) return;
  const r = (((h = e == null ? void 0 : e[0]) == null ? void 0 : h.urls) ?? []).filter((m) => m.url);
  this.site = i == null ? void 0 : i.site, this.siteName = i == null ? void 0 : i.name, this.pageUrl = ((c = r.find((m) => m.culture === u(this, yt)) ?? r[0]) == null ? void 0 : c.url) ?? "";
}, wt = new WeakMap(), Js = async function(t) {
  if (u(this, wt) ?? M(this, wt, this.apiGet("/sites").then((i) => i.ok ? i.json() : [], () => [])), (await u(this, wt)).length < 2) return;
  const e = await this.apiGet(`/document-site?key=${encodeURIComponent(t)}`).catch(() => {
  });
  return e != null && e.ok ? await e.json() : void 0;
};
customElements.define("content-intelligence-visits-chart", ge);
customElements.define("content-intelligence-sources", fe);
customElements.define("content-intelligence-goals", me);
customElements.define("content-intelligence-events", ve);
customElements.define("content-intelligence-site-search", $e);
customElements.define("content-intelligence-page-flow", _e);
customElements.define("content-intelligence-audience", ye);
customElements.define("content-intelligence-report-block", we);
customElements.define("content-intelligence-report-section", ke);
customElements.define("content-intelligence-report-settings", Se);
customElements.define("content-intelligence-dashboard", Ti);
customElements.define("content-intelligence-page-insights", Ui);
export {
  Ti as UmbracoContentIntelligenceDashboardElement,
  Ui as UmbracoContentIntelligencePageInsightsElement
};
