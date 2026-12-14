var Ne = (o) => {
  throw TypeError(o);
};
var se = (o, a, t) => a.has(o) || Ne("Cannot " + t);
var c = (o, a, t) => (se(o, a, "read from private field"), t ? t.call(o) : a.get(o)), g = (o, a, t) => a.has(o) ? Ne("Cannot add the same private member more than once") : a instanceof WeakSet ? a.add(o) : a.set(o, t), U = (o, a, t, e) => (se(o, a, "write to private field"), e ? e.call(o, t) : a.set(o, t), t), l = (o, a, t) => (se(o, a, "access private method"), t);
var $ = (o, a, t, e) => ({
  set _(i) {
    U(o, a, i, t);
  },
  get _() {
    return c(o, a, e);
  }
});
import { UMB_ACTION_EVENT_CONTEXT as ri } from "@umbraco-cms/backoffice/action";
import { UMB_AUTH_CONTEXT as oi } from "@umbraco-cms/backoffice/auth";
import { UmbDocumentUrlRepository as ni, UMB_DOCUMENT_WORKSPACE_CONTEXT as li } from "@umbraco-cms/backoffice/document";
import { UmbElementMixin as ci } from "@umbraco-cms/backoffice/element-api";
import { UmbRequestReloadStructureForEntityEvent as hi } from "@umbraco-cms/backoffice/entity-action";
import { UMB_PROPERTY_DATASET_CONTEXT as ui } from "@umbraco-cms/backoffice/property";
import { LitElement as L, css as x, html as s, svg as X } from "@umbraco-cms/backoffice/external/lit";
const di = [
  { value: "Today", label: "Today" },
  { value: "Yesterday", label: "Yesterday" },
  { value: "Last7Days", label: "Last 7 days" },
  { value: "Last30Days", label: "Last 30 days" },
  { value: "ThisMonth", label: "This month" },
  { value: "Custom", label: "Custom range" }
], ze = 366;
function te(o) {
  const a = (t) => String(t).padStart(2, "0");
  return `${o.getFullYear()}-${a(o.getMonth() + 1)}-${a(o.getDate())}`;
}
function De(o, a) {
  const t = /* @__PURE__ */ new Date(`${o}T12:00:00`);
  return t.setDate(t.getDate() + a), te(t);
}
function He(o = te(/* @__PURE__ */ new Date())) {
  return { from: De(o, -30), to: De(o, -1) };
}
function Re(o) {
  return Math.round((Date.parse(`${o.to}T12:00:00Z`) - Date.parse(`${o.from}T12:00:00Z`)) / 864e5) + 1;
}
function $t(o, a = te(/* @__PURE__ */ new Date())) {
  return !o.from || !o.to ? "Choose a start and an end date." : o.from > o.to ? "The start date is after the end date." : o.to > a ? "The end date is in the future." : Re(o) > ze ? `A custom range covers at most ${ze} days.` : "";
}
function Fe(o, a) {
  return o === "Custom" ? `from=${a.from}&to=${a.to}` : `period=${o}`;
}
function Ie(o, a, t, e) {
  const i = te(/* @__PURE__ */ new Date()), n = o === "Custom" ? $t(a, i) : "", u = gi(o);
  return s`
    <div class="toolbar">
      <select aria-label="Period" .value=${o} @change=${(h) => t(h.target.value)}>
        ${di.map((h) => s`<option value=${h.value} ?selected=${h.value === o}>${h.label}</option>`)}
      </select>
      ${o === "Custom" ? s`<span class="range">
            <input type="date" aria-label="From" class="range-from" .value=${a.from} max=${i}
              @change=${(h) => e({ ...a, from: h.target.value })} />
            <span aria-hidden="true">–</span>
            <input type="date" aria-label="To" class="range-to" .value=${a.to} max=${i}
              @change=${(h) => e({ ...a, to: h.target.value })} />
          </span>` : ""}
      ${n ? s`<span class="error range-error" role="alert">${n}</span>` : u ? s`<span class="muted period-note">${u}</span>` : ""}
    </div>
  `;
}
const We = "Last30Days", pi = "Matomo processes today's figures periodically, so they can lag behind the live count.";
function gi(o) {
  switch (o) {
    case "Custom":
      return "Days in the analytics site's time zone.";
    case "Today":
      return pi;
    case "Last7Days":
    case "Last30Days":
      return "Up to and including yesterday.";
    default:
      return "";
  }
}
function Ke(o, a) {
  switch (o) {
    case "Custom": {
      const t = a ? Re(a) : 0;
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
const Oe = "Matomo doesn't calculate unique visitors for this period.";
function Ye(o) {
  return s`<span class="na" title=${o}>n/a</span>`;
}
function Xe(o, a) {
  return a === "rate" ? `${o.toFixed(1)}%` : a === "duration" ? Je(o) : o.toLocaleString();
}
function N(o) {
  const { value: a, previous: t, kind: e } = o;
  if (a === null || t === void 0 || t === null) return "";
  const i = `Before: ${Xe(t, e)}`;
  if (e !== "rate" && t === 0)
    return s`<span class="trend flat" title=${i}>\u2013</span>`;
  const n = e === "rate" ? a - t : (a - t) / t * 100, u = Math.abs(n) < 10 ? Math.round(Math.abs(n) * 10) / 10 : Math.round(Math.abs(n));
  if (u === 0) return s`<span class="trend flat" title=${i}>\u00b10${e === "rate" ? " pp" : "%"}</span>`;
  const h = n > 0, m = e === "rate" || o.lowerIsBetter ? !h : h, v = `${u}${e === "rate" ? " pp" : "%"}`;
  return s`<span class="trend ${m ? "good" : "bad"}" title=${i}
    aria-label="${h ? "up" : "down"} ${v}">${h ? "▲" : "▼"} ${v}</span>`;
}
function Qe(o) {
  return s`
    <div class="stats">
      ${o.map(
    (a) => s`
          <div class="stat">
            <span class="value">${a.value === null ? Ye(a.missing ?? "No figure for this period.") : Xe(a.value, a.kind)}</span>
            <span class="label">${a.label}</span>
            ${N(a)}
          </div>
        `
  )}
    </div>
  `;
}
function Je(o) {
  const a = Math.floor(o / 60), t = o % 60;
  return a > 0 ? `${a}m ${t}s` : `${t}s`;
}
var M, J;
const qe = class qe extends L {
  constructor() {
    super();
    /** Requests still under way, by key; a settled request is removed. */
    g(this, M, /* @__PURE__ */ new Map());
    /** A disconnect cut requests off, so they are fetched again on reconnect (US-1357). */
    g(this, J, !1);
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
   * A cancelled request never settles (US-1357): it was replaced, or the element was removed, so
   * its AbortError must not reach a section as "Could not load".
   */
  async apiGetLatest(t, e, i = {}) {
    var v;
    (v = c(this, M).get(t)) == null || v.abort();
    const n = new AbortController();
    c(this, M).set(t, n);
    const u = () => new Promise(() => {
    });
    let h;
    try {
      h = await this.apiGet(e, { ...i, signal: n.signal });
    } catch (f) {
      if (n.signal.aborted) return u();
      throw f;
    } finally {
      c(this, M).get(t) === n && c(this, M).delete(t);
    }
    const m = h.json.bind(h);
    return h.json = () => m().catch((f) => n.signal.aborted ? u() : Promise.reject(f)), h;
  }
  /**
   * Called on reconnect when the last disconnect cancelled requests (US-1357): their sections are
   * still waiting, so fetch them again. Nothing by default.
   */
  refetchAfterReconnect() {
  }
  connectedCallback() {
    super.connectedCallback(), c(this, J) && (U(this, J, !1), this.refetchAfterReconnect());
  }
  disconnectedCallback() {
    super.disconnectedCallback(), U(this, J, c(this, M).size > 0);
    for (const t of c(this, M).values()) t.abort();
    c(this, M).clear();
  }
};
M = new WeakMap(), J = new WeakMap(), qe.properties = {
  apiBase: { type: String, attribute: "api-base" },
  _setupProblems: { state: !0 },
  _setupWarnings: { state: !0 }
};
let pt = qe;
function Ze(o) {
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
function fi(o) {
  return o.length ? s`
    <section class="setup-warning" role="status">
      ${o.map((a) => s`<p>${a}</p>`)}
      <p class="muted">A developer can create a token for a Matomo user with view access and replace it in the site's settings.</p>
    </section>
  ` : "";
}
const Lt = x`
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
`, mi = {
  healthy: { icon: "✓", label: "Healthy" },
  watch: { icon: "●", label: "Watch" },
  needsAttention: { icon: "!", label: "Needs attention" },
  notEnoughData: { icon: "–", label: "Not enough data" }
};
function ts(o) {
  const { icon: a, label: t } = mi[o];
  return s`<span class="status-badge ${o}" data-level=${o}><span class="status-icon" aria-hidden="true">${a}</span>${t}</span>`;
}
const es = x`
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
`, ie = {
  overview: ["analytics", "attention", "visits"],
  visitors: ["audience"],
  behaviour: ["topPages", "events", "search"],
  acquisition: ["sources"],
  goals: ["goals"]
}, vi = Object.values(ie).flat(), ae = "ci-tab";
var bt, _t, Z, r, Mt, Pt, oe, ft, q, mt, ss, ne, is, as, rs, os, ns, ls, cs, hs, S, Rt, tt, us, ds, et, ps, st, gs, it, fs, at, ms, rt, vs, ot, $s, nt, bs, B, qt, lt, _s, xs, ys, ws, ks, le, ce, he, ue, de, pe, Ss, Ct, Es, Ls;
const jt = class jt extends pt {
  constructor() {
    super();
    g(this, r);
    g(this, bt, () => {
      l(this, r, Mt).call(this);
    });
    /** Lets report blocks fetch with the CMS's authentication. */
    g(this, _t, (t, e) => this.apiGet(t, e));
    g(this, Z, 0);
    /** The parts fetched for the current period and site. */
    g(this, q, /* @__PURE__ */ new Set());
    g(this, tt, 0);
    /** Guards against a slow response for an earlier period overwriting a newer one. */
    g(this, et, 0);
    g(this, st, 0);
    g(this, it, 0);
    g(this, at, 0);
    g(this, rt, 0);
    g(this, ot, 0);
    g(this, nt, 0);
    g(this, B, 0);
    g(this, lt, 0);
    this._loadState = "loading", this._summary = null, this._errorMessage = "", this._period = We, this._range = He(), this._sites = [], this._site = "", this._topPagesState = "loading", this._topPages = [], this._topPagesError = "", this._live = null, this._visitsState = "loading", this._visits = null, this._visitsError = "", this._sourcesState = "loading", this._sources = null, this._goalsState = "loading", this._goals = null, this._goalsError = "", this._eventsState = "loading", this._events = null, this._eventsError = "", this._searchState = "loading", this._search = null, this._searchError = "", this._audienceState = "loading", this._audience = null, this._audienceError = "", this._sourcesError = "", this._liveLoading = !0, this._liveError = "", this._attentionState = "loading", this._attention = null, this._attentionError = "", this._catalog = null, this._catalogState = "loading", this._tab = $i();
  }
  connectedCallback() {
    super.connectedCallback(), this.checkSetup(), l(this, r, qt).call(this), l(this, r, as).call(this), l(this, r, Mt).call(this), l(this, r, mt).call(this), this.addEventListener("content-intelligence-settings-saved", c(this, bt));
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this.removeEventListener("content-intelligence-settings-saved", c(this, bt));
  }
  /** Runs before connectedCallback's own fetches, which then fetch the active tab's parts again (US-1357). */
  refetchAfterReconnect() {
    c(this, q).clear();
  }
  render() {
    return this._setupProblems.length ? s`<h1>Content Intelligence</h1>${Ze(this._setupProblems)}` : s`
      <h1>Content Intelligence</h1>
      ${fi(this._setupWarnings)}
      ${l(this, r, ns).call(this)}
      ${c(this, r, ft) === "settings" ? "" : Ie(this._period, this._range, (t) => l(this, r, cs).call(this, t), (t) => l(this, r, hs).call(this, t))}
      ${this._catalogState === "loading" ? l(this, r, Ct).call(this) : c(this, r, Pt) ? l(this, r, Es).call(this) : l(this, r, Ls).call(this)}
    `;
  }
};
bt = new WeakMap(), _t = new WeakMap(), Z = new WeakMap(), r = new WeakSet(), Mt = async function() {
  const t = ++$(this, Z)._;
  try {
    const e = await this.apiGetLatest("catalog", `/reports/catalog${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, Z)) return;
    this._catalog = i, this._catalogState = "loaded";
  } catch {
    if (t !== c(this, Z)) return;
    this._catalog = null, this._catalogState = "error";
  }
  l(this, r, mt).call(this);
}, Pt = function() {
  return !!this._catalog && this._catalog.sections.length > 0;
}, oe = function() {
  const t = this._catalog;
  return t ? [
    { id: "overview", name: "Overview" },
    ...t.sections.map((e) => ({ id: e.id, name: e.name })),
    ...t.canEditSettings ? [{ id: "settings", name: "Settings" }] : []
  ] : [{ id: "overview", name: "Overview" }];
}, ft = function() {
  return c(this, r, Pt) && c(this, r, oe).some((t) => t.id === this._tab) ? this._tab : "overview";
}, q = new WeakMap(), /**
 * Fetches the dashboard's own parts that the open tab shows (US-1313: Matomo is queried only for the
 * open tab), or all of them on the one-page layout. Each part once per period and site.
 */
mt = function() {
  if (this._period === "Custom" && $t(this._range)) return;
  const t = this._catalogState === "loading" ? ie.overview : c(this, r, Pt) ? ie[c(this, r, ft)] ?? [] : vi;
  for (const e of t)
    c(this, q).has(e) || (c(this, q).add(e), l(this, r, ss).call(this, e));
}, ss = function(t) {
  switch (t) {
    case "analytics":
      return l(this, r, bs).call(this);
    case "attention":
      return l(this, r, us).call(this);
    case "visits":
      return l(this, r, ps).call(this);
    case "audience":
      return l(this, r, $s).call(this);
    case "topPages":
      return l(this, r, _s).call(this);
    case "events":
      return l(this, r, ms).call(this);
    case "search":
      return l(this, r, vs).call(this);
    case "sources":
      return l(this, r, gs).call(this);
    case "goals":
      return l(this, r, fs).call(this);
  }
}, ne = function(t) {
  t !== this._tab && (this._tab = t, bi(t), l(this, r, mt).call(this));
}, is = function(t, e) {
  const i = e.indexOf(c(this, r, ft)), n = t.key === "ArrowRight" ? e[(i + 1) % e.length] : t.key === "ArrowLeft" ? e[(i - 1 + e.length) % e.length] : t.key === "Home" ? e[0] : t.key === "End" ? e[e.length - 1] : void 0;
  n && (t.preventDefault(), l(this, r, ne).call(this, n), this.updateComplete.then(() => {
    var u;
    return (u = this.renderRoot.querySelector(`[data-tab="${n}"]`)) == null ? void 0 : u.focus();
  }));
}, as = async function() {
  try {
    const t = await this.apiGet("/sites");
    t.ok && (this._sites = await t.json());
  } catch {
  }
}, rs = function(t) {
  this._site = t.target.value, l(this, r, qt).call(this), c(this, q).clear(), this._catalogState = "loading", l(this, r, Mt).call(this), l(this, r, Rt).call(this);
}, os = function() {
  return this._site ? `&site=${encodeURIComponent(this._site)}` : "";
}, ns = function() {
  return this._sites.length < 2 ? "" : s`
      <div class="toolbar">
        <select aria-label="Site" class="site-select" .value=${this._site} @change=${l(this, r, rs)}>
          ${this._sites.map((t) => s`<option value=${t.isDefault ? "" : t.key} ?selected=${(t.isDefault ? "" : t.key) === this._site}>${t.name}</option>`)}
        </select>
      </div>
    `;
}, ls = function() {
  l(this, r, qt).call(this);
}, cs = function(t) {
  this._period = t, l(this, r, Rt).call(this);
}, hs = function(t) {
  this._range = t, l(this, r, Rt).call(this);
}, S = function() {
  return Fe(this._period, this._range) + c(this, r, os);
}, /**
 * Refetches what depends on the period for the open tab; other tabs fetch when opened. Nothing while
 * a custom range is invalid (the picker says why). Report blocks refetch themselves when the query changes.
 */
Rt = function() {
  this._period === "Custom" && $t(this._range) || (this._loadState = "loading", this._topPagesState = "loading", c(this, q).clear(), l(this, r, mt).call(this));
}, tt = new WeakMap(), us = async function() {
  const t = ++$(this, tt)._;
  this._attentionState = "loading";
  try {
    const e = await this.apiGetLatest("attention", `/attention?${c(this, r, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, tt)) return;
    this._attention = i, this._attentionState = "loaded";
  } catch (e) {
    if (t !== c(this, tt)) return;
    this._attentionError = e instanceof Error ? e.message : "Unknown error", this._attentionState = "error";
  }
}, ds = function() {
  if (this._attentionState === "error") return s`<p class="error">Could not load pages that need attention: ${this._attentionError}</p>`;
  if (this._attention === null) return s`<p class="muted">Judging pages&hellip;</p>`;
  const { covered: t, pages: e } = this._attention, i = t === 1 ? "page" : "pages";
  return t === 0 ? s`<p class="muted attention-empty">No page traffic to judge in this period.</p>` : s`
      <p class="muted attention-note">
        ${e.length === 0 ? `None of the ${t.toLocaleString()} most visited ${i} in this period and the one before needs attention.` : `Based on the ${t.toLocaleString()} most visited ${i} in this period and the one before.`}
      </p>
      ${e.length === 0 ? "" : s`<ul class="attention" aria-busy=${this._attentionState === "loading"}>
            ${e.map(
    (n) => {
      var u;
      return s`
                <li data-level=${n.status.level}>
                  ${ts(n.status.level)}
                  <span class="page">${n.editUrl ? s`<a href=${n.editUrl}>${n.url}</a>` : n.url}</span>
                  <span class="muted reason">${((u = n.status.reasons[0]) == null ? void 0 : u.text) ?? ""}</span>
                </li>
              `;
    }
  )}
          </ul>`}
    `;
}, et = new WeakMap(), ps = async function() {
  const t = ++$(this, et)._;
  this._visitsState = "loading";
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?${c(this, r, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, et)) return;
    this._visits = i, this._visitsState = "loaded";
  } catch (e) {
    if (t !== c(this, et)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error", this._visitsState = "error";
  }
}, st = new WeakMap(), gs = async function() {
  const t = ++$(this, st)._;
  this._sourcesState = "loading";
  try {
    const e = await this.apiGetLatest("sources", `/sources?${c(this, r, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, st)) return;
    this._sources = i, this._sourcesState = "loaded";
  } catch (e) {
    if (t !== c(this, st)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error", this._sourcesState = "error";
  }
}, it = new WeakMap(), fs = async function() {
  const t = ++$(this, it)._;
  this._goalsState = "loading";
  try {
    const e = await this.apiGetLatest("goals", `/goals?${c(this, r, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, it)) return;
    this._goals = i, this._goalsState = "loaded";
  } catch (e) {
    if (t !== c(this, it)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error", this._goalsState = "error";
  }
}, at = new WeakMap(), ms = async function() {
  const t = ++$(this, at)._;
  this._eventsState = "loading";
  try {
    const e = await this.apiGetLatest("events", `/events?${c(this, r, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, at)) return;
    this._events = i, this._eventsState = "loaded";
  } catch (e) {
    if (t !== c(this, at)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error", this._eventsState = "error";
  }
}, rt = new WeakMap(), vs = async function() {
  const t = ++$(this, rt)._;
  this._searchState = "loading";
  try {
    const e = await this.apiGetLatest("site-search", `/site-search?${c(this, r, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, rt)) return;
    this._search = i, this._searchState = "loaded";
  } catch (e) {
    if (t !== c(this, rt)) return;
    this._searchError = e instanceof Error ? e.message : "Unknown error", this._searchState = "error";
  }
}, ot = new WeakMap(), $s = async function() {
  const t = ++$(this, ot)._;
  this._audienceState = "loading";
  try {
    const e = await this.apiGetLatest("audience", `/audience?${c(this, r, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, ot)) return;
    this._audience = i, this._audienceState = "loaded";
  } catch (e) {
    if (t !== c(this, ot)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error", this._audienceState = "error";
  }
}, nt = new WeakMap(), bs = async function() {
  const t = ++$(this, nt)._;
  try {
    const e = await this.apiGetLatest("analytics", `/analytics?${c(this, r, S)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, nt)) return;
    this._summary = i, this._loadState = "loaded";
  } catch (e) {
    if (t !== c(this, nt)) return;
    this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
  }
}, B = new WeakMap(), qt = async function() {
  const t = ++$(this, B)._;
  this._liveLoading = !0, this._liveError = "";
  try {
    const e = await this.apiGet(`/live${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`, { cache: "no-store" });
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, B)) return;
    this._live = i;
  } catch (e) {
    if (t !== c(this, B)) return;
    this._liveError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, B) && (this._liveLoading = !1);
  }
}, lt = new WeakMap(), _s = async function() {
  const t = ++$(this, lt)._;
  try {
    const e = await this.apiGetLatest("top-pages", `/top-pages?${c(this, r, S)}&count=10`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, lt)) return;
    this._topPages = i, this._topPagesState = "loaded";
  } catch (e) {
    if (t !== c(this, lt)) return;
    this._topPagesError = e instanceof Error ? e.message : "Unknown error", this._topPagesState = "error";
  }
}, xs = function() {
  var t;
  return s`
      <div class="live ${this._liveLoading ? "is-loading" : ""}" aria-live="polite" aria-busy=${this._liveLoading}>
        <span class="live-dot" aria-hidden="true"></span>
        <div class="live-body">
          ${this._liveError ? s`<span class="error">Live count unavailable: ${this._liveError}</span>` : s`<span class="value">${this._live ? this._live.visitors.toLocaleString() : "–"}</span>`}
          <span class="label">Visitors right now &middot; last ${((t = this._live) == null ? void 0 : t.lastMinutes) ?? 30} min</span>
        </div>
        <button @click=${l(this, r, ls)} ?disabled=${this._liveLoading}>
          ${this._liveLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    `;
}, ys = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Unique visitors", value: t.uniqueVisitors, previous: e == null ? void 0 : e.uniqueVisitors, kind: "count", missing: Oe },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on site", value: t.avgTimeOnSiteSeconds, previous: e == null ? void 0 : e.avgTimeOnSiteSeconds, kind: "duration" },
    { label: "Goals converted", value: t.goalsConverted, previous: e == null ? void 0 : e.goalsConverted, kind: "count" }
  ];
}, ws = function() {
  return this._loadState === "loading" ? s`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? s`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : s`
          ${this._summary.previous ? s`<p class="muted compare-note">${Ke(this._period, this._range)}</p>` : ""}
          ${Qe(l(this, r, ys).call(this, this._summary))}
        `;
}, ks = function() {
  return this._visitsState === "error" ? s`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits === null ? s`<p class="muted">Loading visits over time&hellip;</p>` : s`<content-intelligence-visits-chart .series=${this._visits}
          ?loading=${this._visitsState === "loading"}></content-intelligence-visits-chart>`;
}, le = function() {
  return this._sourcesState === "error" ? s`<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources === null ? s`<p class="muted">Loading traffic sources&hellip;</p>` : s`<content-intelligence-sources .sources=${this._sources}
          ?loading=${this._sourcesState === "loading"}></content-intelligence-sources>`;
}, ce = function() {
  return this._goalsState === "error" ? s`<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals === null ? s`<p class="muted">Loading goals&hellip;</p>` : s`<content-intelligence-goals .goals=${this._goals} ?loading=${this._goalsState === "loading"}></content-intelligence-goals>`;
}, he = function() {
  return this._eventsState === "error" ? s`<p class="error">Could not load events: ${this._eventsError}</p>` : this._events === null ? s`<p class="muted">Loading events&hellip;</p>` : s`<content-intelligence-events .events=${this._events} ?loading=${this._eventsState === "loading"}></content-intelligence-events>`;
}, ue = function() {
  return this._searchState === "error" ? s`<p class="error">Could not load site search: ${this._searchError}</p>` : this._search === null ? s`<p class="muted">Loading site search&hellip;</p>` : s`<content-intelligence-site-search .search=${this._search} ?loading=${this._searchState === "loading"}></content-intelligence-site-search>`;
}, de = function() {
  return this._audienceState === "error" ? s`<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience === null ? s`<p class="muted">Loading devices and locations&hellip;</p>` : s`<content-intelligence-audience .audience=${this._audience} ?loading=${this._audienceState === "loading"}></content-intelligence-audience>`;
}, pe = function() {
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
                    <td class="numeric">${t.uniqueVisitors === null ? Ye(Oe) : t.uniqueVisitors.toLocaleString()}</td>
                    <td class="numeric">${t.bounceRate.toFixed(1)}%</td>
                  </tr>
                `
  )}
            </tbody>
          </table>
        `;
}, /** The dashboard's own parts a section's tab shows above Matomo's reports (US-1313). */
Ss = function(t) {
  switch (t) {
    case "visitors":
      return s`<h2>Devices and locations</h2>${l(this, r, de).call(this)}`;
    case "behaviour":
      return s`<h2>Top pages</h2>${l(this, r, pe).call(this)}
          <h2>Events</h2>${l(this, r, he).call(this)}
          <h2>Site search</h2>${l(this, r, ue).call(this)}`;
    case "acquisition":
      return s`<h2>Traffic sources</h2>${l(this, r, le).call(this)}`;
    case "goals":
      return s`<h2>Goals</h2>${l(this, r, ce).call(this)}`;
    default:
      return "";
  }
}, Ct = function() {
  return s`
      ${l(this, r, xs).call(this)}
      ${l(this, r, ws).call(this)}
      <h2>Needs attention</h2>
      ${l(this, r, ds).call(this)}
      <h2>Visits over time</h2>
      ${l(this, r, ks).call(this)}
    `;
}, Es = function() {
  const t = c(this, r, oe), e = t.map((u) => u.id), i = c(this, r, ft), n = this._catalog.sections.find((u) => u.id === i);
  return s`
      <div class="tabs" role="tablist" aria-label="Report sections">
        ${t.map((u) => s`<button role="tab" id="tab-${u.id}" data-tab=${u.id} class=${u.id === "settings" ? "settings-tab" : ""}
          aria-selected=${u.id === i} aria-controls="panel" tabindex=${u.id === i ? 0 : -1}
          @click=${() => l(this, r, ne).call(this, u.id)} @keydown=${(h) => l(this, r, is).call(this, h, e)}>${u.name}</button>`)}
      </div>
      <div role="tabpanel" id="panel" aria-labelledby="tab-${i}">
        ${i === "overview" ? l(this, r, Ct).call(this) : i === "settings" ? s`<content-intelligence-report-settings .site=${this._site} .load=${c(this, _t)}></content-intelligence-report-settings>` : n ? s`<content-intelligence-report-section .section=${n} .query=${c(this, r, S)} .load=${c(this, _t)}>
              ${l(this, r, Ss).call(this, i)}
            </content-intelligence-report-section>` : ""}
      </div>
    `;
}, /** The one-page layout, when the site has no report sections (or they couldn't be loaded). */
Ls = function() {
  return s`
      ${l(this, r, Ct).call(this)}
      <h2>Traffic sources</h2>
      ${l(this, r, le).call(this)}
      <h2>Goals</h2>
      ${l(this, r, ce).call(this)}
      <h2>Events</h2>
      ${l(this, r, he).call(this)}
      <h2>Site search</h2>
      ${l(this, r, ue).call(this)}
      <h2>Devices and locations</h2>
      ${l(this, r, de).call(this)}
      <h2>Top pages</h2>
      ${l(this, r, pe).call(this)}
    `;
}, jt.properties = {
  ...pt.properties,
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
}, jt.styles = [
  Lt,
  es,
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
let re = jt;
function $i() {
  try {
    return new URL(window.location.href).searchParams.get(ae) || "overview";
  } catch {
    return "overview";
  }
}
function bi(o) {
  try {
    const a = new URL(window.location.href);
    o === "overview" ? a.searchParams.delete(ae) : a.searchParams.set(ae, o), window.history.replaceState(window.history.state, "", a);
  } catch {
  }
}
const _i = ["Last7Days", "Last30Days", "ThisMonth"];
var ct, G, V, p, fe, R, me, Ts, Us, Ms, H, Ps, Rs, F, qs, Cs, I, As, Ns, C, At, zs, Ds, Os, ve, js, Bs;
const Bt = class Bt extends pt {
  constructor() {
    super();
    g(this, p);
    /** Guards against a slow response for an earlier page or period overwriting a newer one. */
    g(this, ct, 0);
    g(this, G, 0);
    g(this, V, 0);
    g(this, H, 0);
    g(this, F, 0);
    g(this, I, 0);
    g(this, C, 0);
    this.pageUrl = void 0, this.site = void 0, this.siteName = void 0, this._period = We, this._range = He(), this._loadState = "loading", this._page = null, this._errorMessage = "", this._visits = null, this._visitsLoading = !1, this._visitsError = "", this._sources = null, this._sourcesLoading = !1, this._sourcesError = "", this._goals = null, this._goalsLoading = !1, this._goalsError = "", this._events = null, this._eventsLoading = !1, this._eventsError = "", this._audience = null, this._audienceLoading = !1, this._audienceError = "", this._flowRequested = !1, this._flow = null, this._flowLoading = !1, this._flowError = "";
  }
  updated(t) {
    if (t.has("apiBase") && this.checkSetup(), t.has("pageUrl") || t.has("site") || t.has("_period") || t.has("_range") || t.has("apiBase")) {
      if (this._period === "Custom" && $t(this._range)) return;
      l(this, p, fe).call(this), t.has("pageUrl") ? ($(this, C)._++, this._flowRequested = !1, this._flow = null, this._flowError = "", this._flowLoading = !1) : this._flowRequested && l(this, p, At).call(this);
    }
  }
  /** The figures (and the page flow, if asked for) again after a disconnect cancelled them (US-1357). */
  refetchAfterReconnect() {
    this._period === "Custom" && $t(this._range) || (l(this, p, fe).call(this), this._flowRequested && l(this, p, At).call(this));
  }
  /** Performance only: the SEO, Accessibility and AI tabs return if and when those features are built (US-1177). */
  render() {
    return this._setupProblems.length ? Ze(this._setupProblems) : l(this, p, Bs).call(this);
  }
};
ct = new WeakMap(), G = new WeakMap(), V = new WeakMap(), p = new WeakSet(), fe = function() {
  l(this, p, Ts).call(this), l(this, p, Us).call(this), l(this, p, Ms).call(this), l(this, p, Ps).call(this), l(this, p, qs).call(this), l(this, p, As).call(this);
}, R = function() {
  return Fe(this._period, this._range) + (this.site ? `&site=${encodeURIComponent(this.site)}` : "");
}, me = function() {
  return this._period === "Custom" ? Re(this._range) > 1 : _i.includes(this._period);
}, Ts = async function() {
  const t = ++$(this, ct)._;
  if (this.pageUrl) {
    this._loadState = "loading";
    try {
      const e = await this.apiGetLatest("page", `/page?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, R)}`);
      if (!e.ok) throw new Error(`HTTP ${e.status}`);
      const i = await e.json();
      if (t !== c(this, ct)) return;
      this._page = i, this._loadState = "loaded";
    } catch (e) {
      if (t !== c(this, ct)) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
    }
  }
}, Us = async function() {
  const t = ++$(this, G)._;
  if (this._visitsError = "", !this.pageUrl || !c(this, p, me)) {
    this._visits = null;
    return;
  }
  this._visitsLoading = !0;
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, R)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, G)) return;
    this._visits = i;
  } catch (e) {
    if (t !== c(this, G)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, G) && (this._visitsLoading = !1);
  }
}, Ms = async function() {
  const t = ++$(this, V)._;
  if (this._sourcesError = "", !this.pageUrl) {
    this._sources = null;
    return;
  }
  this._sourcesLoading = !0;
  try {
    const e = await this.apiGetLatest("sources", `/sources?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, R)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, V)) return;
    this._sources = i;
  } catch (e) {
    if (t !== c(this, V)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, V) && (this._sourcesLoading = !1);
  }
}, H = new WeakMap(), Ps = async function() {
  const t = ++$(this, H)._;
  if (this._goalsError = "", !this.pageUrl) {
    this._goals = null;
    return;
  }
  this._goalsLoading = !0;
  try {
    const e = await this.apiGetLatest("goals", `/goals?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, R)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, H)) return;
    this._goals = i;
  } catch (e) {
    if (t !== c(this, H)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, H) && (this._goalsLoading = !1);
  }
}, Rs = function() {
  const t = s`<h3>Goals</h3>`;
  return this._goalsError ? s`${t}<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals ? s`${t}<content-intelligence-goals page .goals=${this._goals} ?loading=${this._goalsLoading}></content-intelligence-goals>` : s`${t}<p class="muted goals-loading">Loading goals&hellip; the first time for a page can take up to a minute while Matomo processes it.</p>`;
}, F = new WeakMap(), qs = async function() {
  const t = ++$(this, F)._;
  if (this._eventsError = "", !this.pageUrl) {
    this._events = null;
    return;
  }
  this._eventsLoading = !0;
  try {
    const e = await this.apiGetLatest("events", `/events?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, R)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, F)) return;
    this._events = i;
  } catch (e) {
    if (t !== c(this, F)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, F) && (this._eventsLoading = !1);
  }
}, Cs = function() {
  const t = s`<h3>Events</h3>`;
  return this._eventsError ? s`${t}<p class="error">Could not load events: ${this._eventsError}</p>` : this._events ? s`${t}<content-intelligence-events page .events=${this._events} ?loading=${this._eventsLoading}></content-intelligence-events>` : s`${t}<p class="muted events-loading">Loading events&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, I = new WeakMap(), As = async function() {
  const t = ++$(this, I)._;
  if (this._audienceError = "", !this.pageUrl) {
    this._audience = null;
    return;
  }
  this._audienceLoading = !0;
  try {
    const e = await this.apiGetLatest("audience", `/audience?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, R)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, I)) return;
    this._audience = i;
  } catch (e) {
    if (t !== c(this, I)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, I) && (this._audienceLoading = !1);
  }
}, Ns = function() {
  const t = s`<h3>Devices and locations</h3>`;
  return this._audienceError ? s`${t}<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience ? s`${t}<content-intelligence-audience page .audience=${this._audience} ?loading=${this._audienceLoading}></content-intelligence-audience>` : s`${t}<p class="muted audience-loading">Loading devices and locations&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, C = new WeakMap(), At = async function() {
  const t = ++$(this, C)._;
  if (this._flowRequested = !0, this._flowError = "", !!this.pageUrl) {
    this._flowLoading = !0;
    try {
      const e = await this.apiGetLatest("page-flow", `/page-flow?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, R)}`);
      if (!e.ok) {
        const n = await e.json().catch(() => null);
        throw new Error((n == null ? void 0 : n.detail) ?? `HTTP ${e.status}`);
      }
      const i = await e.json();
      if (t !== c(this, C)) return;
      this._flow = i;
    } catch (e) {
      if (t !== c(this, C)) return;
      this._flowError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      t === c(this, C) && (this._flowLoading = !1);
    }
  }
}, zs = function() {
  const t = s`<h3>Page flow</h3>`;
  return this._flowRequested ? this._flowError ? s`${t}<p class="error flow-error">Could not load the page flow: ${this._flowError}</p>` : this._flow ? s`${t}<content-intelligence-page-flow .flow=${this._flow} ?loading=${this._flowLoading}></content-intelligence-page-flow>` : s`${t}<p class="muted flow-loading">Loading the page flow&hellip; this can take up to half a minute.</p>` : s`${t}
        <p class="muted flow-intro">Where visitors came from and went next. Matomo works this out from raw visit data, which can take up to half a minute for a long period.</p>
        <button class="show-flow" @click=${() => l(this, p, At).call(this)}>Show page flow</button>`;
}, Ds = function() {
  const t = s`<h3>Where visitors came from</h3>`;
  return this._sourcesError ? s`${t}<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources ? s`${t}
      <content-intelligence-sources entry-page .sources=${this._sources} ?loading=${this._sourcesLoading}></content-intelligence-sources>` : s`${t}<p class="muted sources-loading">Loading traffic sources&hellip; the first time for a page can take a few seconds.</p>`;
}, Os = function() {
  return c(this, p, me) ? this._visitsError ? s`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits ? s`<h3>Visits per day</h3>
      <content-intelligence-visits-chart .series=${this._visits} ?loading=${this._visitsLoading}></content-intelligence-visits-chart>` : s`<p class="muted">Loading visits over time&hellip;</p>` : "";
}, /** The badge with every reason visible, no click needed; NotEnoughData is shown as such, never as healthy. */
ve = function(t) {
  return t ? s`
      <div class="page-status">
        ${ts(t.level)}
        <ul class="status-reasons">
          ${t.reasons.map((e) => s`<li data-code=${e.code}>${e.text}</li>`)}
        </ul>
      </div>
    ` : "";
}, js = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on page", value: t.avgTimeOnPageSeconds, previous: e == null ? void 0 : e.avgTimeOnPageSeconds, kind: "duration" },
    { label: "Exit rate", value: t.exitRate, previous: e == null ? void 0 : e.exitRate, kind: "rate" }
  ];
}, Bs = function() {
  return this.pageUrl === void 0 ? s`<p class="muted">Loading page&hellip;</p>` : this.pageUrl === "" ? s`<p class="muted no-url">Publish this page to see its analytics.</p>` : s`
      <p class="muted page-url">${this.pageUrl}</p>
      ${this.siteName ? s`<p class="muted site-name">Site: ${this.siteName}</p>` : ""}
      ${Ie(this._period, this._range, (t) => this._period = t, (t) => this._range = t)}
      ${this._loadState === "loading" ? s`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? s`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : this._page.hasData ? s`
            ${l(this, p, ve).call(this, this._page.status)}
            ${this._page.previous ? s`<p class="muted compare-note">${Ke(this._period, this._range)}</p>` : ""}
            ${Qe(l(this, p, js).call(this, this._page))}
            ${l(this, p, Os).call(this)}
            ${l(this, p, Ds).call(this)}
            ${l(this, p, Rs).call(this)}
            ${l(this, p, Cs).call(this)}
            ${l(this, p, Ns).call(this)}
            ${l(this, p, zs).call(this)}
          ` : s`${l(this, p, ve).call(this, this._page.status)}<p class="muted no-data">No analytics for this page in this period.</p>`}
    `;
}, Bt.properties = {
  ...pt.properties,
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
}, Bt.styles = [
  Lt,
  es,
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
let ge = Bt;
const j = [
  { key: "visits", label: "Visits", color: "var(--ci-series-1, #2a78d6)" },
  { key: "pageViews", label: "Page views", color: "var(--ci-series-2, #eb6834)" }
], Ut = 220, _ = { top: 12, right: 56, bottom: 28, left: 48 }, xi = 14;
function yi(o) {
  const [a, t, e, i, n] = o.split(/[-T:]/).map(Number);
  return new Date(a, t - 1, e, i, n);
}
function gt(o, a) {
  const t = yi(o);
  return a === "hour" ? `${String(t.getHours()).padStart(2, "0")}:00` : t.toLocaleDateString(void 0, { day: "numeric", month: "short" });
}
function wi(o) {
  if (o <= 0) return { top: 4, step: 1 };
  const a = o / 4, t = 10 ** Math.floor(Math.log10(a)), e = Math.max(1, [1, 2, 5, 10].map((i) => i * t).find((i) => i >= a));
  return { top: Math.ceil(o / e) * e, step: e };
}
function ki(o, a) {
  return a >= 1e4 && o > 0 ? `${Math.round(o / 1e3)}K` : o.toLocaleString();
}
var xt, D, Gs, Vs, Hs;
const Gt = class Gt extends L {
  constructor() {
    super();
    g(this, D);
    g(this, xt, new ResizeObserver(([t]) => this._width = Math.round(t.contentRect.width)));
    this.series = null, this.loading = !1, this._width = 0, this._active = null;
  }
  connectedCallback() {
    super.connectedCallback(), c(this, xt).observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), c(this, xt).disconnect();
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
    const i = Math.max(this._width, 280), n = i - _.left - _.right, u = Ut - _.top - _.bottom, { top: h, step: m } = wi(Math.max(...e.map((d) => Math.max(d.visits, d.pageViews)))), v = (d) => _.top + u - d / h * u, f = (d) => l(this, D, Gs).call(this, d, e.length, n), P = Array.from({ length: Math.round(h / m) + 1 }, (d, k) => k * m), w = Math.max(1, Math.ceil(e.length / Math.max(2, Math.floor(n / 64)))), T = e.map((d, k) => ({ i: k, text: gt(d.start, t.interval) })).filter(({ i: d }) => d % w === 0), O = e[e.length - 1], Y = j.map((d) => ({ ...d, value: O[d.key], y: v(O[d.key]) })), Tt = Math.abs(Y[0].y - Y[1].y) >= xi, y = this._active, Ce = t.interval === "hour" ? "hour" : "day", Ae = (d) => e.reduce((k, ee) => k + ee[d], 0).toLocaleString(), ii = `Visits and page views per ${Ce}, ${gt(e[0].start, t.interval)} to ${gt(O.start, t.interval)}: ${Ae("visits")} visits and ${Ae("pageViews")} page views in total. Use the arrow keys to read each ${Ce}.`, ai = y === null ? 0 : Math.min(Math.max(f(y) + 12, 0), i - 150);
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <div class="legend">
          ${j.map((d) => s`<span><span class="key" style="background:${d.color}"></span>${d.label}</span>`)}
        </div>
        <svg width=${i} height=${Ut} role="img" tabindex="0" aria-label=${ii}
          @pointermove=${(d) => l(this, D, Vs).call(this, d, e.length, n)}
          @pointerleave=${() => this._active = null}
          @keydown=${(d) => l(this, D, Hs).call(this, d, e.length)}
          @blur=${() => this._active = null}>
          ${P.map((d) => X`
            <line class="grid" x1=${_.left} x2=${_.left + n} y1=${v(d)} y2=${v(d)}></line>
            <text class="axis-text" x=${_.left - 8} y=${v(d)} text-anchor="end" dominant-baseline="middle">${ki(d, h)}</text>
          `)}
          ${T.map(({ i: d, text: k }) => X`
            <text class="axis-text x-label" x=${f(d)} y=${Ut - 8} text-anchor="middle">${k}</text>
          `)}
          ${[...j].reverse().map((d) => X`
            <polyline class="line line-${d.key}" fill="none" stroke=${d.color} stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round"
              points=${e.map((k, ee) => `${f(ee)},${v(k[d.key])}`).join(" ")}></polyline>
          `)}
          ${Tt ? Y.map((d) => X`
            <text class="end-label" x=${f(e.length - 1) + 8} y=${d.y} dominant-baseline="middle">${d.value.toLocaleString()}</text>
          `) : ""}
          ${y === null ? "" : X`
            <line class="crosshair" x1=${f(y)} x2=${f(y)} y1=${_.top} y2=${_.top + u}></line>
            ${j.map((d) => X`<circle class="dot" cx=${f(y)} cy=${v(e[y][d.key])} r="4" fill=${d.color}></circle>`)}
          `}
          <rect x=${_.left - 8} y="0" width=${n + 16} height=${Ut} fill="transparent"></rect>
        </svg>
        ${y === null ? "" : s`
          <div class="tooltip" style="left:${ai}px; top:${_.top + 24}px" role="status">
            <div>${gt(e[y].start, t.interval)}</div>
            ${j.map((d) => s`
              <div><span class="key" style="background:${d.color}"></span><strong>${e[y][d.key].toLocaleString()}</strong> ${d.label}</div>
            `)}
          </div>
        `}
      </div>
      <details>
        <summary>Show figures</summary>
        <table>
          <thead><tr><th>${t.interval === "hour" ? "Hour" : "Day"}</th>${j.map((d) => s`<th>${d.label}</th>`)}</tr></thead>
          <tbody>
            ${e.map((d) => s`<tr><td>${gt(d.start, t.interval)}</td>${j.map((k) => s`<td>${d[k.key].toLocaleString()}</td>`)}</tr>`)}
          </tbody>
        </table>
      </details>
    `;
  }
};
xt = new WeakMap(), D = new WeakSet(), Gs = function(t, e, i) {
  return _.left + (e === 1 ? i / 2 : t / (e - 1) * i);
}, Vs = function(t, e, i) {
  const n = t.currentTarget.getBoundingClientRect().left, u = e === 1 ? 0 : (t.clientX - n - _.left) / i;
  this._active = Math.max(0, Math.min(e - 1, Math.round(u * (e - 1))));
}, Hs = function(t, e) {
  const i = { ArrowRight: 1, ArrowLeft: -1 };
  if (t.key === "Home") this._active = 0;
  else if (t.key === "End") this._active = e - 1;
  else if (t.key in i) this._active = Math.max(0, Math.min(e - 1, (this._active ?? -i[t.key]) + i[t.key]));
  else if (t.key === "Escape") this._active = null;
  else return;
  t.preventDefault();
}, Gt.properties = {
  series: { attribute: !1 },
  loading: { type: Boolean },
  _width: { state: !0 },
  _active: { state: !0 }
}, Gt.styles = x`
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
let $e = Gt;
const Fs = {
  search: "Search engines",
  direct: "Direct",
  websites: "Websites",
  social: "Social networks",
  aiassistants: "AI assistants",
  campaigns: "Campaigns",
  other: "Other"
};
var ht, Nt;
const Vt = class Vt extends L {
  constructor() {
    super();
    g(this, ht);
    this.sources = null, this.loading = !1, this.entryPage = !1;
  }
  render() {
    const t = this.sources;
    if (!t) return s``;
    if (t.totalVisits === 0)
      return s`<p class="muted no-sources">${this.entryPage ? "No visits started on this page in this period." : "No visits in this period."}</p>`;
    const e = [...t.channels].sort((u, h) => h.visits - u.visits), i = Math.max(...e.map((u) => u.visits)), n = (u) => `${u.toLocaleString()} ${u === 1 ? "visit" : "visits"}`;
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">${this.entryPage ? `${n(t.totalVisits)} started on this page.` : `${n(t.totalVisits)} in total.`}</p>
        <ul class="channels" aria-label="Visits by channel">
          ${e.map(
      (u) => s`
              <li class="channel" data-channel=${u.channel}>
                <span class="name">${Fs[u.channel]}</span>
                <span class="track" aria-hidden="true">
                  <span class="bar ${u.visits === 0 ? "zero" : ""}" style="display:block; width:${u.visits / i * 100}%"></span>
                </span>
                <span class="figure"><strong>${u.share.toFixed(1)}%</strong> <span class="count">(${u.visits.toLocaleString()})</span></span>
              </li>
            `
    )}
        </ul>
        <div class="lists">
          ${l(this, ht, Nt).call(this, "Top websites", "websites", t.websites, "No visits from other websites in this period.")}
          ${l(this, ht, Nt).call(this, "Campaigns", "campaigns", t.campaigns, "No campaign visits in this period.")}
          ${t.aiAssistantsAvailable === !1 ? s`<section class="ai-assistants"><h4>AI assistants</h4>
                <p class="muted empty ai-unavailable">Not reported by this Matomo (AI assistants need Matomo 5.5 or later).</p></section>` : t.aiAssistants ? l(this, ht, Nt).call(this, "AI assistants", "ai-assistants", t.aiAssistants, "No visits from AI assistants in this period.") : ""}
        </div>
      </div>
    `;
  }
};
ht = new WeakSet(), Nt = function(t, e, i, n) {
  return s`
      <section class=${e}>
        <h4>${t}</h4>
        ${i.length === 0 ? s`<p class="muted empty">${n}</p>` : s`<ol>
              ${i.map((u) => s`<li><span class="name">${u.name}</span><span class="visits">${u.visits.toLocaleString()}</span></li>`)}
            </ol>`}
      </section>
    `;
}, Vt.properties = {
  sources: { attribute: !1 },
  loading: { type: Boolean },
  entryPage: { type: Boolean, attribute: "entry-page" }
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
let be = Vt;
const je = "Set them up in Matomo under Goals → Manage goals to see their conversions here.", Be = (o) => o.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), Ht = class Ht extends L {
  constructor() {
    super(), this.goals = null, this.loading = !1, this.page = !1;
  }
  render() {
    var i;
    const a = this.goals;
    if (!a) return s``;
    if (!a.configured && a.goals.length === 0)
      return s`<p class="muted no-goals">No goals are set up in Matomo for this site. ${je}</p>`;
    const t = a.goals.some((n) => n.revenue > 0), e = N({ value: a.conversions, previous: (i = a.previous) == null ? void 0 : i.conversions, kind: "count" });
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        ${this.page ? s`<p class="muted attribution">Conversions in visits that viewed this page: a conversion counts for every page its visit viewed.</p>` : ""}
        ${this.page && a.conversions === 0 ? s`<p class="muted no-conversions">No conversions in visits that viewed this page in this period.</p>` : s`
              <p class="summary">
                <strong>${a.conversions.toLocaleString()}</strong> ${a.conversions === 1 ? "conversion" : "conversions"}${e}
                <span class="muted">&middot; ${a.conversionRate.toFixed(2)}% conversion rate${a.revenue > 0 ? s` &middot; ${Be(a.revenue)} revenue` : ""}</span>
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
      (n) => s`
                      <tr data-goal=${n.id}>
                        <td class="name">${n.name}</td>
                        <td class="numeric">${n.conversions.toLocaleString()}${N({ value: n.conversions, previous: n.previousConversions, kind: "count" })}</td>
                        <td class="numeric">${n.conversionRate.toFixed(2)}%</td>
                        ${t ? s`<td class="numeric">${Be(n.revenue)}</td>` : ""}
                      </tr>
                    `
    )}
                </tbody>
              </table>
            `}
        ${a.configured ? "" : s`<p class="muted no-goals-hint">No other goals are set up in Matomo for this site. ${je}</p>`}
      </div>
    `;
  }
};
Ht.properties = {
  goals: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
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
let _e = Ht;
const Si = "Events come from Matomo event tracking, for example a form's submit sent as category Form, action Submit.", Ft = class Ft extends L {
  constructor() {
    super(), this.events = null, this.loading = !1, this.page = !1;
  }
  render() {
    var n, u;
    const a = this.events;
    if (!a) return s``;
    const t = (h) => s`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${h}</div>`;
    if (a.total === 0)
      return t(
        this.page ? s`<p class="muted no-events">No events were sent from this page in this period.</p>` : s`<p class="muted no-events">No events were recorded in this period. ${Si}</p>`
      );
    const e = a.events.some((h) => h.value > 0), i = a.highlightCategories;
    return t(s`
      ${this.page ? s`<p class="muted attribution">Events sent from this page.</p>` : ""}
      <p class="summary">
        <strong>${a.total.toLocaleString()}</strong> ${a.total === 1 ? "event" : "events"}${N({ value: a.total, previous: (n = a.previous) == null ? void 0 : n.total, kind: "count" })}
        ${i.length > 0 ? s`<span class="highlighted-total"
              >&middot; <strong>${a.highlightedEvents.toLocaleString()}</strong> ${i.join(", ")}${N({
      value: a.highlightedEvents,
      previous: (u = a.previous) == null ? void 0 : u.highlightedEvents,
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
      (h) => s`
              <tr class=${h.highlighted ? "highlighted" : ""} data-event=${`${h.category}/${h.action}`}>
                <td class="category">${h.category}${h.highlighted ? s`<span class="tag">conversion-like</span>` : ""}</td>
                <td class="action">${h.action}</td>
                <td class="numeric">${h.events.toLocaleString()}${N({ value: h.events, previous: h.previousEvents, kind: "count" })}</td>
                <td class="numeric">${h.visits.toLocaleString()}</td>
                ${e ? s`<td class="numeric">${h.value.toLocaleString()}</td>` : ""}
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
                ${a.names.map((h) => s`<tr><td>${h.name}</td><td class="numeric">${h.events.toLocaleString()}</td></tr>`)}
              </tbody>
            </table>
          ` : ""}
    `);
  }
};
Ft.properties = {
  events: { attribute: !1 },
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
let xe = Ft;
const Ei = "Turn it on in Matomo under Administration → Websites → Manage: edit the site and enable Site search, with the query parameter your search page uses (for example q).";
var yt, we;
const It = class It extends L {
  constructor() {
    super();
    g(this, yt);
    this.search = null, this.loading = !1;
  }
  render() {
    var i, n;
    const t = this.search;
    if (!t) return s``;
    const e = (u) => s`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${u}</div>`;
    return t.enabled ? t.searches === 0 ? e(s`<p class="muted no-searches">No searches on the site in this period.</p>`) : e(s`
      <p class="summary">
        <strong>${t.searches.toLocaleString()}</strong> ${t.searches === 1 ? "search" : "searches"}${N({ value: t.searches, previous: (i = t.previous) == null ? void 0 : i.searches, kind: "count" })}
        <span class="muted no-result-total"
          >&middot; ${t.noResultSearches.toLocaleString()} found nothing${N({
      value: t.noResultSearches,
      previous: (n = t.previous) == null ? void 0 : n.noResultSearches,
      kind: "count",
      lowerIsBetter: !0
    })}</span
        >
      </p>
      <div class="lists">
        <section>
          <h4>Top keywords</h4>
          <p class="muted">What visitors searched for most.</p>
          ${l(this, yt, we).call(this, "keywords", t.keywords)}
        </section>
        <section>
          <h4>Searches that found nothing</h4>
          <p class="muted">Possible content gaps: visitors looked for these and got no results.</p>
          ${t.noResultKeywords.length > 0 ? l(this, yt, we).call(this, "no-results", t.noResultKeywords) : s`<p class="muted none-without-results">Every search found something in this period.</p>`}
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
      (u) => s`<tr><td class="title">${u.title}</td><td class="numeric">${u.visits.toLocaleString()}</td></tr>`
    )}
                  </tbody>
                </table>
              `}
        </section>
      </div>
    `) : e(s`<p class="muted search-off">Site search tracking is off in Matomo for this site. ${Ei}</p>`);
  }
};
yt = new WeakSet(), we = function(t, e) {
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
}, It.properties = {
  search: { attribute: !1 },
  loading: { type: Boolean }
}, It.styles = x`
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
let ye = It;
var wt, Se;
const Wt = class Wt extends L {
  constructor() {
    super();
    g(this, wt);
    this.flow = null, this.loading = !1;
  }
  render() {
    const t = this.flow;
    if (!t) return s``;
    if (!t.hasData) return s`<p class="muted no-flow">No views of this page in this period, so there is no flow to show.</p>`;
    const e = (h) => ({ kind: "Page", label: h.label === "Others" ? "Other pages" : h.label, count: h.count }), i = (h) => ({ kind: "Site search", label: h.label === "Others" ? "Other searches" : h.label, count: h.count }), n = [
      ...t.previousPages.map(e),
      ...t.entrySources.map((h) => ({ kind: "From outside", label: Fs[h.channel] ?? h.channel, count: h.visits })),
      ...t.previousSiteSearches.map(i)
    ].sort((h, m) => m.count - h.count), u = [
      ...t.followingPages.map(e),
      ...t.followingSiteSearches.map(i),
      ...t.outlinks.map((h) => ({ kind: "Link", label: h.label === "Others" ? "Other links" : h.label, count: h.count })),
      ...t.downloads.map((h) => ({ kind: "Download", label: h.label === "Others" ? "Other downloads" : h.label, count: h.count })),
      ...t.exits > 0 ? [{ kind: "Left", label: "Left the site", count: t.exits }] : []
    ].sort((h, m) => m.count - h.count);
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="summary">
          <strong>${t.pageViews.toLocaleString()}</strong> ${t.pageViews === 1 ? "view" : "views"}:
          ${t.entries.toLocaleString()} started the visit here, ${t.exits.toLocaleString()} ended it here${t.loops > 0 ? s`, ${t.loops.toLocaleString()} ${t.loops === 1 ? "reload" : "reloads"}` : ""}.
        </p>
        <div class="columns">
          <section>
            <h4>Came from</h4>
            ${l(this, wt, Se).call(this, "came-from", n, "Nothing recorded.")}
          </section>
          <section>
            <h4>Went next</h4>
            ${l(this, wt, Se).call(this, "went-next", u, "Nothing recorded.")}
          </section>
        </div>
      </div>
    `;
  }
};
wt = new WeakSet(), Se = function(t, e, i) {
  return e.length === 0 ? s`<p class="muted">${i}</p>` : s`
      <table class=${t}>
        <tbody>
          ${e.map(
    (n) => s`<tr>
              <td class="kind">${n.kind}</td>
              <td class="label">${n.label}</td>
              <td class="numeric">${n.count.toLocaleString()}</td>
            </tr>`
  )}
        </tbody>
      </table>
    `;
}, Wt.properties = {
  flow: { attribute: !1 },
  loading: { type: Boolean }
}, Wt.styles = x`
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
let ke = Wt;
var A, Q;
const Kt = class Kt extends L {
  constructor() {
    super();
    g(this, A);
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
            ${l(this, A, Q).call(this, "Device type", "device-types", t.deviceTypes)}
            ${l(this, A, Q).call(this, "Browser", "browsers", t.browsers)}
            ${l(this, A, Q).call(this, "Operating system", "operating-systems", t.operatingSystems)}
          </div>
          <div class="locations">
            ${l(this, A, Q).call(this, "Country", "countries", t.countries.map((e) => ({ label: e.name, visits: e.visits, share: e.share })))}
            ${l(this, A, Q).call(this, "Region", "regions", t.regions)}
          </div>
        </div>
      </div>
    ` : s``;
  }
};
A = new WeakSet(), Q = function(t, e, i) {
  if (i.length === 0) return "";
  const n = Math.max(...i.map((u) => u.visits));
  return s`
      <section class=${e}>
        <h4>${t}</h4>
        <ul aria-label=${t}>
          ${i.map(
    (u) => s`
              <li title="${u.visits.toLocaleString()} ${u.visits === 1 ? "visit" : "visits"}">
                <span class="name">${u.label}</span>
                <span class="track" aria-hidden="true"><span class="bar" style="width:${u.visits / n * 100}%"></span></span>
                <span class="figure">${u.share.toFixed(1)}%</span>
              </li>
            `
  )}
        </ul>
      </section>
    `;
}, Kt.properties = {
  audience: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Kt.styles = x`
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
let Ee = Kt;
const Li = [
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
function Ot(o, a, t) {
  if (a == null || Number.isNaN(a)) return "–";
  switch (o) {
    case "percent":
      return `${(a * 100).toLocaleString(void 0, { maximumFractionDigits: 1 })}%`;
    case "duration":
      return Je(Math.round(a));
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
const Ti = 0.1;
function Ge(o) {
  return o.length > 1 && o[1] === o[1].toLowerCase() ? o[0].toLowerCase() + o.slice(1) : o;
}
function Ui(o) {
  var n;
  const a = o.report.metrics;
  if (a.length === 0) return null;
  if (o.report.single) {
    const u = a[0];
    if (o.totals[u.id] === 0 && !((n = o.previousTotals) != null && n[u.id])) return `No ${Ge(u.name)} in this period.`;
    const m = [];
    return a.forEach((v, f) => {
      var Tt;
      if (m.length >= 2) return;
      const P = o.totals[v.id], w = (Tt = o.previousTotals) == null ? void 0 : Tt[v.id];
      if (P == null) return;
      const T = Ot(v.kind, P, o.currency);
      if (w == null) {
        f === 0 && m.push(`${v.name}: ${T}.`);
        return;
      }
      if (v.kind === "percent") {
        const y = (P - w) * 100;
        if (Math.abs(y) < 1) {
          f === 0 && m.push(`${v.name} held steady at ${T}.`);
          return;
        }
        m.push(`${v.name} ${y > 0 ? "rose" : "fell"} from ${Ot(v.kind, w)} to ${T}.`);
        return;
      }
      if (w === 0) {
        f === 0 && m.push(`${v.name}: ${T}, from none in the previous period.`);
        return;
      }
      const O = (P - w) / w;
      if (Math.abs(O) < Ti && f > 0) return;
      const Y = Math.round(Math.abs(O) * 100);
      m.push(Y === 0 ? `${v.name} held steady at ${T}.` : `${v.name} ${O > 0 ? "rose" : "fell"} ${Y}% to ${T} compared with the previous period.`);
    }), m.length ? m.join(" ") : null;
  }
  const t = o.rows[0];
  if (!t) return null;
  const e = a[0], i = t.share !== null && t.share !== void 0 ? ` with ${Math.round(t.share * 100)}% of ${Ge(e.name)}` : "";
  return `${t.label} leads${i}.`;
}
function Mi(o) {
  return o.reports.find((a) => a.single) ?? o.reports[0];
}
const Is = x`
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
var W, ut, dt, E, vt, Ws, Ks;
const Yt = class Yt extends L {
  constructor() {
    super();
    g(this, E);
    g(this, W, !1);
    g(this, ut);
    g(this, dt, 0);
    this.query = "", this._data = null, this._state = "idle", this._error = "", this._expanded = !1;
  }
  connectedCallback() {
    if (super.connectedCallback(), typeof IntersectionObserver > "u") {
      U(this, W, !0), l(this, E, vt).call(this);
      return;
    }
    U(this, ut, new IntersectionObserver((t) => {
      t.some((e) => e.isIntersecting) && !c(this, W) && (U(this, W, !0), l(this, E, vt).call(this));
    }, { rootMargin: "200px" })), c(this, ut).observe(this);
  }
  disconnectedCallback() {
    var t;
    super.disconnectedCallback(), (t = c(this, ut)) == null || t.disconnect();
  }
  updated(t) {
    const e = t.has("report") && t.get("report") !== void 0;
    (t.has("query") && t.get("query") !== void 0 || e) && (this._expanded = !1, e && (this._data = null), c(this, W) && l(this, E, vt).call(this));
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
      ${l(this, E, Ks).call(this)}
    </section>`;
  }
};
W = new WeakMap(), ut = new WeakMap(), dt = new WeakMap(), E = new WeakSet(), vt = async function() {
  if (!this.report || !this.load) return;
  const t = ++$(this, dt)._;
  this._state = "loading";
  const e = this._expanded ? 100 : 10, i = this.report.single ? "&compare=true" : "";
  try {
    const n = await this.load(`/reports/report?id=${encodeURIComponent(this.report.id)}&limit=${e}${i}&${this.query}`);
    if (!n.ok) throw new Error(n.status === 503 ? "Matomo didn't answer in time" : `HTTP ${n.status}`);
    const u = await n.json();
    if (t !== c(this, dt)) return;
    this._data = u, this._state = "loaded";
  } catch (n) {
    if (t !== c(this, dt)) return;
    this._error = n instanceof Error ? n.message : "Unknown error", this._state = "error";
  }
}, Ws = function() {
  this._expanded = !0, l(this, E, vt).call(this);
}, Ks = function() {
  if (this._state === "error") return s`<p class="error">Could not load this report: ${this._error}</p>`;
  if (!this._data) return s`<p class="muted">Loading&hellip;</p>`;
  const t = this._data, e = t.report.metrics;
  return t.report.single ? e.some((n) => t.totals[n.id] !== null && t.totals[n.id] !== void 0) ? s`<div class="tiles" aria-busy=${this._state === "loading"}>
        ${e.map((n) => {
    var v;
    const u = t.totals[n.id], h = (v = t.previousTotals) == null ? void 0 : v[n.id];
    let m = "";
    if (u != null && h !== null && h !== void 0) {
      if (n.kind === "percent") {
        const f = Math.round((u - h) * 1e3) / 10;
        m = f === 0 ? "no change" : `${f > 0 ? "+" : ""}${f} pts`;
      } else if (h !== 0) {
        const f = Math.round((u - h) / h * 100);
        m = f === 0 ? "no change" : `${f > 0 ? "+" : ""}${f}%`;
      }
    }
    return s`<div class="tile" title=${n.description ?? ""}>
            <span class="label muted">${n.name}</span>
            <span class="value">${Ot(n.kind, u, t.currency)}</span>
            ${m ? s`<span class="change muted">${m} vs previous period</span>` : ""}
          </div>`;
  })}
      </div>` : s`<p class="muted">No data for this period.</p>` : t.rows.length === 0 ? s`<p class="muted">No data for this period.</p>` : s`
      <table aria-busy=${this._state === "loading"}>
        <thead>
          <tr>
            <th scope="col">${t.report.dimension ?? "Item"}</th>
            ${e.map((i, n) => s`<th scope="col" class="numeric" title=${i.description ?? ""}>${i.name}${n === 0 ? " (share)" : ""}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${t.rows.map(
    (i) => s`<tr>
              <td class="item">${i.editUrl ? s`<a href=${i.editUrl}>${i.label}</a>` : i.label}</td>
              ${e.map((n, u) => s`<td class="numeric">
                ${Ot(n.kind, i.values[n.id], t.currency)}${u === 0 && i.share !== null ? s` <span class="muted">(${Math.round(i.share * 100)}%)</span><span class="share" style="width:${Math.max(2, Math.round(i.share * 60))}px" aria-hidden="true"></span>` : ""}
              </td>`)}
            </tr>`
  )}
        </tbody>
      </table>
      ${t.hasMore && !this._expanded ? s`<button class="more" @click=${l(this, E, Ws)} ?disabled=${this._state === "loading"}>Show more</button>` : ""}
    `;
}, Yt.properties = {
  report: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _data: { state: !0 },
  _state: { state: !0 },
  _error: { state: !0 },
  _expanded: { state: !0 }
}, Yt.styles = [Lt, Is];
let Le = Yt;
var kt, Xt, Ys;
const Qt = class Qt extends L {
  constructor() {
    super();
    g(this, Xt);
    g(this, kt, 0);
    this.query = "", this._summary = null;
  }
  updated(t) {
    (t.has("query") || t.has("section")) && l(this, Xt, Ys).call(this);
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
          ${i.map((n) => s`<content-intelligence-report-block .report=${n} .query=${this.query} .load=${this.load}></content-intelligence-report-block>`)}
        `
    )}
    `;
  }
};
kt = new WeakMap(), Xt = new WeakSet(), Ys = async function() {
  const t = this.section ? Mi(this.section) : void 0;
  if (!t || !this.load) return;
  const e = ++$(this, kt)._;
  this._summary = null;
  try {
    const i = await this.load(`/reports/report?id=${encodeURIComponent(t.id)}&limit=10&compare=true&${this.query}`);
    if (!i.ok) return;
    const n = await i.json();
    e === c(this, kt) && (this._summary = Ui(n));
  } catch {
  }
}, Qt.properties = {
  section: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _summary: { state: !0 }
}, Qt.styles = [
  Lt,
  Is,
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
let Te = Qt;
const Ve = {
  default: "Default",
  config: "appsettings.json",
  siteConfig: "appsettings.json (this site)",
  settings: "Set here"
};
var b, zt, Xs, Qs, Js, Zs, Me, Pe, ti;
const Jt = class Jt extends L {
  constructor() {
    super();
    g(this, b);
    this.site = "", this._settings = null, this._changes = {}, this._state = "loading", this._message = "";
  }
  updated(t) {
    (t.has("site") || t.has("load") && !this._settings) && l(this, b, Xs).call(this);
  }
  render() {
    if (this._state === "error") return s`<p class="error">Could not load the settings: ${this._message}</p>`;
    if (!this._settings) return s`<p class="muted">Loading settings&hellip;</p>`;
    const t = this._settings, e = new Set(t.sections.map((h) => h.id)), i = Li.filter((h) => !e.has(h.id)), n = Object.keys(this._changes).length > 0, u = this._state === "saving";
    return s`
      <p class="intro">
        Choose which sections and reports editors see for this site. The settings apply to everyone.
        ${t.canEdit ? "" : s`<strong>Only administrators can change them.</strong>`}
        Defaults come from the site's appsettings.json (<code>ContentIntelligence:Reports</code>) and the built-in choice;
        what you set here overrides them.
      </p>
      ${i.length ? s`<p class="muted missing">Not available in this site's Matomo: ${i.map((h) => h.name).join(", ")}. They appear when the Matomo plugin is active.</p>` : ""}
      <div class="actions">
        <button @click=${l(this, b, Js)} ?disabled=${!t.canEdit || !n || u}>Save</button>
        <button @click=${l(this, b, Zs)} ?disabled=${!t.canEdit || u}>Reset to defaults</button>
        <span role="status" class="muted">${this._message}</span>
      </div>
      ${t.sections.map((h) => {
      const m = l(this, b, Pe).call(this, h.id, h.visible);
      let v;
      return s`<fieldset>
          <legend>${h.name}</legend>
          <label class="row section-row">
            <input type="checkbox" .checked=${m} ?disabled=${!t.canEdit || u}
              @change=${(f) => l(this, b, Me).call(this, h.id, f.target.checked)} />
            <span class=${h.id in this._changes ? "changed" : ""}>Show the ${h.name} tab</span>
            <span class="source muted">${Ve[h.source]}</span>
          </label>
          ${h.reports.map((f) => {
        const P = f.group !== v ? s`<div class="group">${f.group ?? ""}</div>` : "";
        v = f.group;
        const w = l(this, b, ti).call(this, f.hiddenReason);
        return s`${P}<label class="row">
              <input type="checkbox" .checked=${l(this, b, Pe).call(this, f.id, f.visible)} ?disabled=${!t.canEdit || u || !m}
                @change=${(T) => l(this, b, Me).call(this, f.id, T.target.checked)} />
              <span class=${f.id in this._changes ? "changed" : ""} title=${`Id for configuration: ${f.id}`}>${f.name}${f.name !== f.originalName ? s` <span class="muted">(${f.originalName})</span>` : ""}</span>
              <span class="source muted">${Ve[f.source]}</span>
              ${w ? s`<span class="note muted">${w}</span>` : ""}
            </label>`;
      })}
        </fieldset>`;
    })}
    `;
  }
};
b = new WeakSet(), zt = function() {
  return this.site ? `?site=${encodeURIComponent(this.site)}` : "";
}, Xs = async function() {
  if (this.load) {
    this._state = "loading", this._changes = {};
    try {
      const t = await this.load(`/reports/settings${c(this, b, zt)}`);
      if (!t.ok) throw new Error(`HTTP ${t.status}`);
      this._settings = await t.json(), this._state = "loaded";
    } catch (t) {
      this._message = t instanceof Error ? t.message : "Unknown error", this._state = "error";
    }
  }
}, /** The overrides to save: every item already set here, plus the changes, minus changes back to the item's own default. */
Qs = function() {
  var e;
  const t = {};
  for (const i of ((e = this._settings) == null ? void 0 : e.sections) ?? []) {
    i.source === "settings" && (t[i.id] = i.visible);
    for (const n of i.reports) n.source === "settings" && (t[n.id] = n.visible);
  }
  return { ...t, ...this._changes };
}, Js = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${c(this, b, zt)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overrides: l(this, b, Qs).call(this) })
    });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Saved. The tabs show the new settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Zs = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${c(this, b, zt)}`, { method: "DELETE" });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Back to the defaults from appsettings.json and the built-in settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Me = function(t, e) {
  this._changes = { ...this._changes, [t]: e }, this._message = "";
}, Pe = function(t, e) {
  return t in this._changes ? this._changes[t] : e;
}, ti = function(t) {
  return t === "technical" ? "Starts hidden: technical detail most editors don't need." : t === "summarised" ? "Starts hidden: the tab already shows a summary of it." : "";
}, Jt.properties = {
  site: { type: String },
  load: { attribute: !1 },
  _settings: { state: !0 },
  _changes: { state: !0 },
  _state: { state: !0 },
  _message: { state: !0 }
}, Jt.styles = [
  Lt,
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
let Ue = Jt;
const Pi = "/umbraco/api/content-intelligence";
function ei(o) {
  var t;
  class a extends ci(o) {
    constructor(...n) {
      super(...n);
      g(this, t, this.getContext(oi));
      this.apiBase = Pi;
    }
    async requestInit() {
      var h;
      const n = (h = await c(this, t)) == null ? void 0 : h.getOpenApiConfiguration(), u = await (n == null ? void 0 : n.token());
      return { credentials: "include", headers: u ? { Authorization: `Bearer ${u}` } : {} };
    }
  }
  return t = new WeakMap(), a;
}
class Ri extends ei(re) {
}
var Zt, K, St, z, Dt, Et, si;
class qi extends ei(ge) {
  constructor() {
    super();
    g(this, z);
    g(this, Zt, new ni(this));
    g(this, K);
    g(this, St, null);
    g(this, Et);
    this.consumeContext(ui, (t) => {
      U(this, St, (t == null ? void 0 : t.getVariantId().culture) ?? null), l(this, z, Dt).call(this);
    }), this.consumeContext(li, (t) => {
      this.observe(t == null ? void 0 : t.unique, (e) => {
        U(this, K, e ?? void 0), l(this, z, Dt).call(this);
      }, "observeUnique");
    }), this.consumeContext(ri, (t) => {
      t == null || t.addEventListener(hi.TYPE, (e) => {
        e.getUnique() === c(this, K) && l(this, z, Dt).call(this);
      });
    });
  }
}
Zt = new WeakMap(), K = new WeakMap(), St = new WeakMap(), z = new WeakSet(), Dt = async function() {
  var u, h;
  const t = c(this, K);
  if (!t) return;
  const [{ data: e }, i] = await Promise.all([c(this, Zt).requestItems([t]), l(this, z, si).call(this, t)]);
  if (t !== c(this, K)) return;
  const n = (((u = e == null ? void 0 : e[0]) == null ? void 0 : u.urls) ?? []).filter((m) => m.url);
  this.site = i == null ? void 0 : i.site, this.siteName = i == null ? void 0 : i.name, this.pageUrl = ((h = n.find((m) => m.culture === c(this, St)) ?? n[0]) == null ? void 0 : h.url) ?? "";
}, Et = new WeakMap(), si = async function(t) {
  if (c(this, Et) ?? U(this, Et, this.apiGet("/sites").then((i) => i.ok ? i.json() : [], () => [])), (await c(this, Et)).length < 2) return;
  const e = await this.apiGet(`/document-site?key=${encodeURIComponent(t)}`).catch(() => {
  });
  return e != null && e.ok ? await e.json() : void 0;
};
customElements.define("content-intelligence-visits-chart", $e);
customElements.define("content-intelligence-sources", be);
customElements.define("content-intelligence-goals", _e);
customElements.define("content-intelligence-events", xe);
customElements.define("content-intelligence-site-search", ye);
customElements.define("content-intelligence-page-flow", ke);
customElements.define("content-intelligence-audience", Ee);
customElements.define("content-intelligence-report-block", Le);
customElements.define("content-intelligence-report-section", Te);
customElements.define("content-intelligence-report-settings", Ue);
customElements.define("content-intelligence-dashboard", Ri);
customElements.define("content-intelligence-page-insights", qi);
export {
  Ri as UmbracoContentIntelligenceDashboardElement,
  qi as UmbracoContentIntelligencePageInsightsElement
};
