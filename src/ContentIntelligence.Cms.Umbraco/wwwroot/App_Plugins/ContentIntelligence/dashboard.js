var ze = (r) => {
  throw TypeError(r);
};
var ie = (r, a, t) => a.has(r) || ze("Cannot " + t);
var c = (r, a, t) => (ie(r, a, "read from private field"), t ? t.call(r) : a.get(r)), g = (r, a, t) => a.has(r) ? ze("Cannot add the same private member more than once") : a instanceof WeakSet ? a.add(r) : a.set(r, t), U = (r, a, t, e) => (ie(r, a, "write to private field"), e ? e.call(r, t) : a.set(r, t), t), n = (r, a, t) => (ie(r, a, "access private method"), t);
var $ = (r, a, t, e) => ({
  set _(i) {
    U(r, a, i, t);
  },
  get _() {
    return c(r, a, e);
  }
});
import { UMB_ACTION_EVENT_CONTEXT as ni } from "@umbraco-cms/backoffice/action";
import { UMB_AUTH_CONTEXT as li } from "@umbraco-cms/backoffice/auth";
import { UmbDocumentUrlRepository as ci, UMB_DOCUMENT_WORKSPACE_CONTEXT as hi } from "@umbraco-cms/backoffice/document";
import { UmbElementMixin as ui } from "@umbraco-cms/backoffice/element-api";
import { UmbRequestReloadStructureForEntityEvent as di } from "@umbraco-cms/backoffice/entity-action";
import { UMB_PROPERTY_DATASET_CONTEXT as pi } from "@umbraco-cms/backoffice/property";
import { LitElement as T, css as w, html as s, nothing as Oe, svg as Q } from "@umbraco-cms/backoffice/external/lit";
const gi = [
  { value: "Today", label: "Today" },
  { value: "Yesterday", label: "Yesterday" },
  { value: "Last7Days", label: "Last 7 days" },
  { value: "Last30Days", label: "Last 30 days" },
  { value: "LastWeek", label: "Last week" },
  { value: "ThisMonth", label: "This month" },
  { value: "LastMonth", label: "Last month" },
  { value: "Custom", label: "Custom range" }
], De = 366;
function ee(r) {
  const a = (t) => String(t).padStart(2, "0");
  return `${r.getFullYear()}-${a(r.getMonth() + 1)}-${a(r.getDate())}`;
}
function je(r, a) {
  const t = /* @__PURE__ */ new Date(`${r}T12:00:00`);
  return t.setDate(t.getDate() + a), ee(t);
}
function We(r = ee(/* @__PURE__ */ new Date())) {
  return { from: je(r, -30), to: je(r, -1) };
}
function Pe(r) {
  return Math.round((Date.parse(`${r.to}T12:00:00Z`) - Date.parse(`${r.from}T12:00:00Z`)) / 864e5) + 1;
}
function bt(r, a = ee(/* @__PURE__ */ new Date())) {
  return !r.from || !r.to ? "Choose a start and an end date." : r.from > r.to ? "The start date is after the end date." : r.to > a ? "The end date is in the future." : Pe(r) > De ? `A custom range covers at most ${De} days.` : "";
}
function Ie(r, a) {
  return r === "Custom" ? `from=${a.from}&to=${a.to}` : `period=${r}`;
}
function He(r, a, t, e) {
  const i = ee(/* @__PURE__ */ new Date()), l = r === "Custom" ? bt(a, i) : "", u = mi(r);
  return s`
    <div class="toolbar">
      <select aria-label="Period" .value=${r} @change=${(h) => t(h.target.value)}>
        ${gi.map((h) => s`<option value=${h.value} ?selected=${h.value === r}>${h.label}</option>`)}
      </select>
      ${r === "Custom" ? s`<span class="range">
            <input type="date" aria-label="From" class="range-from" .value=${a.from} max=${i}
              @change=${(h) => e({ ...a, from: h.target.value })} />
            <span aria-hidden="true">–</span>
            <input type="date" aria-label="To" class="range-to" .value=${a.to} max=${i}
              @change=${(h) => e({ ...a, to: h.target.value })} />
          </span>` : ""}
      ${l ? s`<span class="error range-error" role="alert">${l}</span>` : u ? s`<span class="muted period-note">${u}</span>` : ""}
    </div>
  `;
}
const Ke = "LastMonth", fi = "Matomo processes today's figures periodically, so they can lag behind the live count.";
function mi(r) {
  switch (r) {
    case "Custom":
      return "Days in the analytics site's time zone.";
    case "Today":
      return fi;
    case "Last7Days":
    case "Last30Days":
      return "Up to and including yesterday.";
    case "LastWeek":
      return "Monday to Sunday.";
    default:
      return "";
  }
}
function Ye(r, a) {
  switch (r) {
    case "Custom": {
      const t = a ? Pe(a) : 0;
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
    case "LastWeek":
      return "Trends compare with the week before.";
    case "LastMonth":
      return "Trends compare with the month before.";
  }
}
const vi = "Matomo doesn't calculate unique visitors for this period.";
function Xe(r) {
  return s`<span class="na" title=${r}>n/a</span>`;
}
function Qe(r, a) {
  return a === "rate" ? `${r.toFixed(1)}%` : a === "duration" ? Ze(r) : r.toLocaleString();
}
function z(r) {
  const { value: a, previous: t, kind: e } = r;
  if (a === null || t === void 0 || t === null) return "";
  const i = `Before: ${Qe(t, e)}`;
  if (e !== "rate" && t === 0)
    return s`<span class="trend flat" title=${i}>\u2013</span>`;
  const l = e === "rate" ? a - t : (a - t) / t * 100, u = Math.abs(l) < 10 ? Math.round(Math.abs(l) * 10) / 10 : Math.round(Math.abs(l));
  if (u === 0) return s`<span class="trend flat" title=${i}>\u00b10${e === "rate" ? " pp" : "%"}</span>`;
  const h = l > 0, m = e === "rate" || r.lowerIsBetter ? !h : h, v = `${u}${e === "rate" ? " pp" : "%"}`;
  return s`<span class="trend ${m ? "good" : "bad"}" title=${i}
    aria-label="${h ? "up" : "down"} ${v}">${h ? "▲" : "▼"} ${v}</span>`;
}
function Je(r) {
  return s`
    <div class="stats">
      ${r.map(
    (a) => s`
          <div class="stat">
            <span class="value">${a.value === null ? Xe(a.missing ?? "No figure for this period.") : Qe(a.value, a.kind)}</span>
            <span class="label">${a.label}</span>
            ${z(a)}
          </div>
        `
  )}
    </div>
  `;
}
function Ze(r) {
  const a = Math.floor(r / 60), t = r % 60;
  return a > 0 ? `${a}m ${t}s` : `${t}s`;
}
var R, Z;
const Ce = class Ce extends T {
  constructor() {
    super();
    /** Requests still under way, by key; a settled request is removed. */
    g(this, R, /* @__PURE__ */ new Map());
    /** A disconnect cut requests off, so they are fetched again on reconnect (US-1357). */
    g(this, Z, !1);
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
    (v = c(this, R).get(t)) == null || v.abort();
    const l = new AbortController();
    c(this, R).set(t, l);
    const u = () => new Promise(() => {
    });
    let h;
    try {
      h = await this.apiGet(e, { ...i, signal: l.signal });
    } catch (f) {
      if (l.signal.aborted) return u();
      throw f;
    } finally {
      c(this, R).get(t) === l && c(this, R).delete(t);
    }
    const m = h.json.bind(h);
    return h.json = () => m().catch((f) => l.signal.aborted ? u() : Promise.reject(f)), h;
  }
  /**
   * Called on reconnect when the last disconnect cancelled requests (US-1357): their sections are
   * still waiting, so fetch them again. Nothing by default.
   */
  refetchAfterReconnect() {
  }
  connectedCallback() {
    super.connectedCallback(), c(this, Z) && (U(this, Z, !1), this.refetchAfterReconnect());
  }
  disconnectedCallback() {
    super.disconnectedCallback(), U(this, Z, c(this, R).size > 0);
    for (const t of c(this, R).values()) t.abort();
    c(this, R).clear();
  }
};
R = new WeakMap(), Z = new WeakMap(), Ce.properties = {
  apiBase: { type: String, attribute: "api-base" },
  _setupProblems: { state: !0 },
  _setupWarnings: { state: !0 }
};
let gt = Ce;
function ts(r) {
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
function $i(r) {
  return r.length ? s`
    <section class="setup-warning" role="status">
      ${r.map((a) => s`<p>${a}</p>`)}
      <p class="muted">A developer can create a token for a Matomo user with view access and replace it in the site's settings.</p>
    </section>
  ` : "";
}
const Tt = w`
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
async function _(r, a = `HTTP ${r.status}`) {
  if (r.status === 503)
    try {
      const t = await r.json();
      if ((t == null ? void 0 : t.code) === "matomoTimeLimit" && t.detail) return new Error(t.detail);
    } catch {
    }
  return new Error(a);
}
const bi = {
  healthy: { icon: "✓", label: "Healthy" },
  watch: { icon: "●", label: "Watch" },
  needsAttention: { icon: "!", label: "Needs attention" },
  notEnoughData: { icon: "–", label: "Not enough data" }
};
function es(r) {
  const { icon: a, label: t } = bi[r];
  return s`<span class="status-badge ${r}" data-level=${r}><span class="status-icon" aria-hidden="true">${a}</span>${t}</span>`;
}
const ss = w`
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
`, ae = {
  overview: ["analytics", "attention", "visits"],
  visitors: ["audience"],
  behaviour: ["topPages", "events", "search"],
  acquisition: ["sources"],
  goals: ["goals"]
}, _i = Object.values(ae).flat(), re = "ci-tab";
var _t, yt, tt, o, Rt, qt, ne, mt, C, vt, is, le, as, rs, os, ns, ls, cs, hs, us, L, Pt, et, ds, ps, st, gs, it, fs, at, ms, rt, vs, ot, $s, nt, bs, lt, _s, G, Ct, ct, ys, ws, xs, ks, Ss, ce, he, ue, de, pe, ge, Ls, Es, At, Ts, Ms;
const Bt = class Bt extends gt {
  constructor() {
    super();
    g(this, o);
    g(this, _t, () => {
      n(this, o, Rt).call(this);
    });
    /** Lets report blocks fetch with the CMS's authentication. */
    g(this, yt, (t, e) => this.apiGet(t, e));
    g(this, tt, 0);
    /** The parts fetched for the current period and site. */
    g(this, C, /* @__PURE__ */ new Set());
    g(this, et, 0);
    /** Guards against a slow response for an earlier period overwriting a newer one. */
    g(this, st, 0);
    g(this, it, 0);
    g(this, at, 0);
    g(this, rt, 0);
    g(this, ot, 0);
    g(this, nt, 0);
    g(this, lt, 0);
    g(this, G, 0);
    g(this, ct, 0);
    this._loadState = "loading", this._summary = null, this._errorMessage = "", this._period = Ke, this._range = We(), this._sites = [], this._site = "", this._topPagesState = "loading", this._topPages = [], this._topPagesError = "", this._live = null, this._visitsState = "loading", this._visits = null, this._visitsError = "", this._sourcesState = "loading", this._sources = null, this._goalsState = "loading", this._goals = null, this._goalsError = "", this._eventsState = "loading", this._events = null, this._eventsError = "", this._searchState = "loading", this._search = null, this._searchError = "", this._audienceState = "loading", this._audience = null, this._audienceError = "", this._sourcesError = "", this._liveLoading = !0, this._liveError = "", this._attentionState = "loading", this._attention = null, this._attentionError = "", this._catalog = null, this._catalogState = "loading", this._tab = yi();
  }
  connectedCallback() {
    super.connectedCallback(), this.checkSetup(), n(this, o, Ct).call(this), n(this, o, rs).call(this), n(this, o, Rt).call(this), n(this, o, vt).call(this), this.addEventListener("content-intelligence-settings-saved", c(this, _t));
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this.removeEventListener("content-intelligence-settings-saved", c(this, _t));
  }
  /** Runs before connectedCallback's own fetches, which then fetch the active tab's parts again (US-1357). */
  refetchAfterReconnect() {
    c(this, C).clear();
  }
  render() {
    return this._setupProblems.length ? s`<h1>Content Intelligence</h1>${ts(this._setupProblems)}` : s`
      <h1>Content Intelligence</h1>
      ${$i(this._setupWarnings)}
      ${n(this, o, ls).call(this)}
      ${c(this, o, mt) === "settings" ? "" : He(this._period, this._range, (t) => n(this, o, hs).call(this, t), (t) => n(this, o, us).call(this, t))}
      ${this._catalogState === "loading" ? n(this, o, At).call(this) : c(this, o, qt) ? n(this, o, Ts).call(this) : n(this, o, Ms).call(this)}
    `;
  }
};
_t = new WeakMap(), yt = new WeakMap(), tt = new WeakMap(), o = new WeakSet(), Rt = async function() {
  const t = ++$(this, tt)._;
  try {
    const e = await this.apiGetLatest("catalog", `/reports/catalog${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, tt)) return;
    this._catalog = i, this._catalogState = "loaded";
  } catch {
    if (t !== c(this, tt)) return;
    this._catalog = null, this._catalogState = "error";
  }
  n(this, o, vt).call(this);
}, qt = function() {
  return !!this._catalog && this._catalog.sections.length > 0;
}, ne = function() {
  const t = this._catalog;
  return t ? [
    { id: "overview", name: "Overview" },
    ...t.sections.map((e) => ({ id: e.id, name: e.name })),
    ...t.canEditSettings ? [{ id: "settings", name: "Settings" }] : []
  ] : [{ id: "overview", name: "Overview" }];
}, mt = function() {
  return c(this, o, qt) && c(this, o, ne).some((t) => t.id === this._tab) ? this._tab : "overview";
}, C = new WeakMap(), /**
 * Fetches the dashboard's own parts that the open tab shows (US-1313: Matomo is queried only for the
 * open tab), or all of them on the one-page layout. Each part once per period and site.
 */
vt = function() {
  if (this._period === "Custom" && bt(this._range)) return;
  const t = this._catalogState === "loading" ? ae.overview : c(this, o, qt) ? ae[c(this, o, mt)] ?? [] : _i;
  for (const e of t)
    c(this, C).has(e) || (c(this, C).add(e), n(this, o, is).call(this, e));
}, is = function(t) {
  switch (t) {
    case "analytics":
      return n(this, o, _s).call(this);
    case "attention":
      return n(this, o, ds).call(this);
    case "visits":
      return n(this, o, gs).call(this);
    case "audience":
      return n(this, o, bs).call(this);
    case "topPages":
      return n(this, o, ys).call(this);
    case "events":
      return n(this, o, vs).call(this);
    case "search":
      return n(this, o, $s).call(this);
    case "sources":
      return n(this, o, fs).call(this);
    case "goals":
      return n(this, o, ms).call(this);
  }
}, le = function(t) {
  t !== this._tab && (this._tab = t, wi(t), n(this, o, vt).call(this));
}, as = function(t, e) {
  const i = e.indexOf(c(this, o, mt)), l = t.key === "ArrowRight" ? e[(i + 1) % e.length] : t.key === "ArrowLeft" ? e[(i - 1 + e.length) % e.length] : t.key === "Home" ? e[0] : t.key === "End" ? e[e.length - 1] : void 0;
  l && (t.preventDefault(), n(this, o, le).call(this, l), this.updateComplete.then(() => {
    var u;
    return (u = this.renderRoot.querySelector(`[data-tab="${l}"]`)) == null ? void 0 : u.focus();
  }));
}, rs = async function() {
  try {
    const t = await this.apiGet("/sites");
    t.ok && (this._sites = await t.json());
  } catch {
  }
}, os = function(t) {
  this._site = t.target.value, n(this, o, Ct).call(this), c(this, C).clear(), this._catalogState = "loading", n(this, o, Rt).call(this), n(this, o, Pt).call(this);
}, ns = function() {
  return this._site ? `&site=${encodeURIComponent(this._site)}` : "";
}, ls = function() {
  return this._sites.length < 2 ? "" : s`
      <div class="toolbar">
        <select aria-label="Site" class="site-select" .value=${this._site} @change=${n(this, o, os)}>
          ${this._sites.map((t) => s`<option value=${t.isDefault ? "" : t.key} ?selected=${(t.isDefault ? "" : t.key) === this._site}>${t.name}</option>`)}
        </select>
      </div>
    `;
}, cs = function() {
  n(this, o, Ct).call(this);
}, hs = function(t) {
  this._period = t, n(this, o, Pt).call(this);
}, us = function(t) {
  this._range = t, n(this, o, Pt).call(this);
}, L = function() {
  return Ie(this._period, this._range) + c(this, o, ns);
}, /**
 * Refetches what depends on the period for the open tab; other tabs fetch when opened. Nothing while
 * a custom range is invalid (the picker says why). Report blocks refetch themselves when the query changes.
 */
Pt = function() {
  this._period === "Custom" && bt(this._range) || (this._loadState = "loading", this._topPagesState = "loading", c(this, C).clear(), n(this, o, vt).call(this));
}, et = new WeakMap(), ds = async function() {
  const t = ++$(this, et)._;
  this._attentionState = "loading";
  try {
    const e = await this.apiGetLatest("attention", `/attention?${c(this, o, L)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, et)) return;
    this._attention = i, this._attentionState = "loaded";
  } catch (e) {
    if (t !== c(this, et)) return;
    this._attentionError = e instanceof Error ? e.message : "Unknown error", this._attentionState = "error";
  }
}, ps = function() {
  if (this._attentionState === "error") return s`<p class="error">Could not load pages that need attention: ${this._attentionError}</p>`;
  if (this._attention === null) return s`<p class="muted">Judging pages&hellip;</p>`;
  const { covered: t, pages: e, leftOut: i = 0 } = this._attention, l = t === 1 ? "page" : "pages";
  return t === 0 ? s`<p class="muted attention-empty">No page traffic to judge in this period.</p>` : s`
      <p class="muted attention-note">
        ${e.length === 0 ? `None of the ${t.toLocaleString()} most visited ${l} in this period and the one before needs attention.` : `Based on the ${t.toLocaleString()} most visited ${l} in this period and the one before.`}
        ${i > 0 ? s`<span class="attention-left-out">
              ${i.toLocaleString()} of them ${i === 1 ? "wasn't" : "weren't"} judged: the analytics tool took too long for
              their day-by-day visits. Reload later to include more.
            </span>` : ""}
      </p>
      ${e.length === 0 ? "" : s`<ul class="attention" aria-busy=${this._attentionState === "loading"}>
            ${e.map(
    (u) => {
      var h;
      return s`
                <li data-level=${u.status.level}>
                  ${es(u.status.level)}
                  <span class="page">${u.editUrl ? s`<a href=${u.editUrl}>${u.url}</a>` : u.url}</span>
                  <span class="muted reason">${((h = u.status.reasons[0]) == null ? void 0 : h.text) ?? ""}</span>
                </li>
              `;
    }
  )}
          </ul>`}
    `;
}, st = new WeakMap(), gs = async function() {
  const t = ++$(this, st)._;
  this._visitsState = "loading";
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?${c(this, o, L)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, st)) return;
    this._visits = i, this._visitsState = "loaded";
  } catch (e) {
    if (t !== c(this, st)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error", this._visitsState = "error";
  }
}, it = new WeakMap(), fs = async function() {
  const t = ++$(this, it)._;
  this._sourcesState = "loading";
  try {
    const e = await this.apiGetLatest("sources", `/sources?${c(this, o, L)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, it)) return;
    this._sources = i, this._sourcesState = "loaded";
  } catch (e) {
    if (t !== c(this, it)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error", this._sourcesState = "error";
  }
}, at = new WeakMap(), ms = async function() {
  const t = ++$(this, at)._;
  this._goalsState = "loading";
  try {
    const e = await this.apiGetLatest("goals", `/goals?${c(this, o, L)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, at)) return;
    this._goals = i, this._goalsState = "loaded";
  } catch (e) {
    if (t !== c(this, at)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error", this._goalsState = "error";
  }
}, rt = new WeakMap(), vs = async function() {
  const t = ++$(this, rt)._;
  this._eventsState = "loading";
  try {
    const e = await this.apiGetLatest("events", `/events?${c(this, o, L)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, rt)) return;
    this._events = i, this._eventsState = "loaded";
  } catch (e) {
    if (t !== c(this, rt)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error", this._eventsState = "error";
  }
}, ot = new WeakMap(), $s = async function() {
  const t = ++$(this, ot)._;
  this._searchState = "loading";
  try {
    const e = await this.apiGetLatest("site-search", `/site-search?${c(this, o, L)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, ot)) return;
    this._search = i, this._searchState = "loaded";
  } catch (e) {
    if (t !== c(this, ot)) return;
    this._searchError = e instanceof Error ? e.message : "Unknown error", this._searchState = "error";
  }
}, nt = new WeakMap(), bs = async function() {
  const t = ++$(this, nt)._;
  this._audienceState = "loading";
  try {
    const e = await this.apiGetLatest("audience", `/audience?${c(this, o, L)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, nt)) return;
    this._audience = i, this._audienceState = "loaded";
  } catch (e) {
    if (t !== c(this, nt)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error", this._audienceState = "error";
  }
}, lt = new WeakMap(), _s = async function() {
  const t = ++$(this, lt)._;
  try {
    const e = await this.apiGetLatest("analytics", `/analytics?${c(this, o, L)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, lt)) return;
    this._summary = i, this._loadState = "loaded";
  } catch (e) {
    if (t !== c(this, lt)) return;
    this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
  }
}, G = new WeakMap(), Ct = async function() {
  const t = ++$(this, G)._;
  this._liveLoading = !0, this._liveError = "";
  try {
    const e = await this.apiGet(`/live${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`, { cache: "no-store" });
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, G)) return;
    this._live = i;
  } catch (e) {
    if (t !== c(this, G)) return;
    this._liveError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, G) && (this._liveLoading = !1);
  }
}, ct = new WeakMap(), ys = async function() {
  const t = ++$(this, ct)._;
  try {
    const e = await this.apiGetLatest("top-pages", `/top-pages?${c(this, o, L)}&count=10`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, ct)) return;
    this._topPages = i, this._topPagesState = "loaded";
  } catch (e) {
    if (t !== c(this, ct)) return;
    this._topPagesError = e instanceof Error ? e.message : "Unknown error", this._topPagesState = "error";
  }
}, ws = function() {
  var t;
  return s`
      <div class="live ${this._liveLoading ? "is-loading" : ""}" aria-live="polite" aria-busy=${this._liveLoading}>
        <span class="live-dot" aria-hidden="true"></span>
        <div class="live-body">
          ${this._liveError ? s`<span class="error">Live count unavailable: ${this._liveError}</span>` : s`<span class="value">${this._live ? this._live.visitors.toLocaleString() : "–"}</span>`}
          <span class="label">Visitors right now &middot; last ${((t = this._live) == null ? void 0 : t.lastMinutes) ?? 30} min</span>
        </div>
        <button @click=${n(this, o, cs)} ?disabled=${this._liveLoading}>
          ${this._liveLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    `;
}, xs = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    // Left out, as in Matomo's own reports, for periods Matomo doesn't calculate it for (US-1380).
    ...t.uniqueVisitors === null ? [] : [{ label: "Unique visitors", value: t.uniqueVisitors, previous: e == null ? void 0 : e.uniqueVisitors, kind: "count" }],
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on site", value: t.avgTimeOnSiteSeconds, previous: e == null ? void 0 : e.avgTimeOnSiteSeconds, kind: "duration" },
    { label: "Goals converted", value: t.goalsConverted, previous: e == null ? void 0 : e.goalsConverted, kind: "count" }
  ];
}, ks = function() {
  return this._loadState === "loading" ? s`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? s`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : s`
          ${this._summary.previous ? s`<p class="muted compare-note">${Ye(this._period, this._range)}</p>` : ""}
          ${Je(n(this, o, xs).call(this, this._summary))}
        `;
}, Ss = function() {
  return this._visitsState === "error" ? s`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits === null ? s`<p class="muted">Loading visits over time&hellip;</p>` : s`<content-intelligence-visits-chart .series=${this._visits}
          ?loading=${this._visitsState === "loading"}></content-intelligence-visits-chart>`;
}, ce = function() {
  return this._sourcesState === "error" ? s`<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources === null ? s`<p class="muted">Loading traffic sources&hellip;</p>` : s`<content-intelligence-sources .sources=${this._sources}
          ?loading=${this._sourcesState === "loading"}></content-intelligence-sources>`;
}, he = function() {
  return this._goalsState === "error" ? s`<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals === null ? s`<p class="muted">Loading goals&hellip;</p>` : s`<content-intelligence-goals .goals=${this._goals} ?loading=${this._goalsState === "loading"}></content-intelligence-goals>`;
}, ue = function() {
  return this._eventsState === "error" ? s`<p class="error">Could not load events: ${this._eventsError}</p>` : this._events === null ? s`<p class="muted">Loading events&hellip;</p>` : s`<content-intelligence-events .events=${this._events} ?loading=${this._eventsState === "loading"}></content-intelligence-events>`;
}, de = function() {
  return this._searchState === "error" ? s`<p class="error">Could not load site search: ${this._searchError}</p>` : this._search === null ? s`<p class="muted">Loading site search&hellip;</p>` : s`<content-intelligence-site-search .search=${this._search} ?loading=${this._searchState === "loading"}></content-intelligence-site-search>`;
}, pe = function() {
  return this._audienceState === "error" ? s`<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience === null ? s`<p class="muted">Loading devices and locations&hellip;</p>` : s`<content-intelligence-audience .audience=${this._audience} ?loading=${this._audienceState === "loading"}></content-intelligence-audience>`;
}, ge = function() {
  return this._topPagesState === "loading" ? s`<p class="muted">Loading top pages&hellip;</p>` : this._topPagesState === "error" ? s`<p class="error">Could not load top pages: ${this._topPagesError}</p>` : this._topPages.length === 0 ? s`<p class="muted">No page traffic for this period.</p>` : n(this, o, Ls).call(this);
}, /** The unique visitors column only when Matomo has the figure for the period, as in its own reports (US-1380). */
Ls = function() {
  const t = this._topPages.some((e) => e.uniqueVisitors !== null);
  return s`
      <table class="top-pages">
        <thead>
          <tr>
            <th>URL</th>
            <th class="numeric">Page views</th>
            ${t ? s`<th class="numeric">Unique visitors</th>` : Oe}
            <th class="numeric">Bounce rate</th>
          </tr>
        </thead>
        <tbody>
          ${this._topPages.map(
    (e) => s`
              <tr>
                <td>${e.url}</td>
                <td class="numeric">${e.pageViews.toLocaleString()}</td>
                ${t ? s`<td class="numeric">${e.uniqueVisitors === null ? Xe(vi) : e.uniqueVisitors.toLocaleString()}</td>` : Oe}
                <td class="numeric">${e.bounceRate.toFixed(1)}%</td>
              </tr>
            `
  )}
        </tbody>
      </table>
    `;
}, /** The dashboard's own parts a section's tab shows above Matomo's reports (US-1313). */
Es = function(t) {
  switch (t) {
    case "visitors":
      return s`<h2>Devices and locations</h2>${n(this, o, pe).call(this)}`;
    case "behaviour":
      return s`<h2>Top pages</h2>${n(this, o, ge).call(this)}
          <h2>Events</h2>${n(this, o, ue).call(this)}
          <h2>Site search</h2>${n(this, o, de).call(this)}`;
    case "acquisition":
      return s`<h2>Traffic sources</h2>${n(this, o, ce).call(this)}`;
    case "goals":
      return s`<h2>Goals</h2>${n(this, o, he).call(this)}`;
    default:
      return "";
  }
}, At = function() {
  return s`
      ${n(this, o, ws).call(this)}
      ${n(this, o, ks).call(this)}
      <h2>Needs attention</h2>
      ${n(this, o, ps).call(this)}
      <h2>Visits over time</h2>
      ${n(this, o, Ss).call(this)}
    `;
}, Ts = function() {
  const t = c(this, o, ne), e = t.map((u) => u.id), i = c(this, o, mt), l = this._catalog.sections.find((u) => u.id === i);
  return s`
      <div class="tabs" role="tablist" aria-label="Report sections">
        ${t.map((u) => s`<button role="tab" id="tab-${u.id}" data-tab=${u.id} class=${u.id === "settings" ? "settings-tab" : ""}
          aria-selected=${u.id === i} aria-controls="panel" tabindex=${u.id === i ? 0 : -1}
          @click=${() => n(this, o, le).call(this, u.id)} @keydown=${(h) => n(this, o, as).call(this, h, e)}>${u.name}</button>`)}
      </div>
      <div role="tabpanel" id="panel" aria-labelledby="tab-${i}">
        ${i === "overview" ? n(this, o, At).call(this) : i === "settings" ? s`<content-intelligence-report-settings .site=${this._site} .load=${c(this, yt)}></content-intelligence-report-settings>` : l ? s`<content-intelligence-report-section .section=${l} .query=${c(this, o, L)} .load=${c(this, yt)}>
              ${n(this, o, Es).call(this, i)}
            </content-intelligence-report-section>` : ""}
      </div>
    `;
}, /** The one-page layout, when the site has no report sections (or they couldn't be loaded). */
Ms = function() {
  return s`
      ${n(this, o, At).call(this)}
      <h2>Traffic sources</h2>
      ${n(this, o, ce).call(this)}
      <h2>Goals</h2>
      ${n(this, o, he).call(this)}
      <h2>Events</h2>
      ${n(this, o, ue).call(this)}
      <h2>Site search</h2>
      ${n(this, o, de).call(this)}
      <h2>Devices and locations</h2>
      ${n(this, o, pe).call(this)}
      <h2>Top pages</h2>
      ${n(this, o, ge).call(this)}
    `;
}, Bt.properties = {
  ...gt.properties,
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
}, Bt.styles = [
  Tt,
  ss,
  w`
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
let oe = Bt;
function yi() {
  try {
    return new URL(window.location.href).searchParams.get(re) || "overview";
  } catch {
    return "overview";
  }
}
function wi(r) {
  try {
    const a = new URL(window.location.href);
    r === "overview" ? a.searchParams.delete(re) : a.searchParams.set(re, r), window.history.replaceState(window.history.state, "", a);
  } catch {
  }
}
const xi = ["Last7Days", "Last30Days", "LastWeek", "ThisMonth", "LastMonth"];
var ht, V, F, p, me, P, ve, Us, Rs, qs, W, Ps, Cs, I, As, Ns, H, zs, Os, A, Nt, Ds, js, Bs, $e, Gs, Vs;
const Gt = class Gt extends gt {
  constructor() {
    super();
    g(this, p);
    /** Guards against a slow response for an earlier page or period overwriting a newer one. */
    g(this, ht, 0);
    g(this, V, 0);
    g(this, F, 0);
    g(this, W, 0);
    g(this, I, 0);
    g(this, H, 0);
    g(this, A, 0);
    this.pageUrl = void 0, this.site = void 0, this.siteName = void 0, this._period = Ke, this._range = We(), this._loadState = "loading", this._page = null, this._errorMessage = "", this._visits = null, this._visitsLoading = !1, this._visitsError = "", this._sources = null, this._sourcesLoading = !1, this._sourcesError = "", this._goals = null, this._goalsLoading = !1, this._goalsError = "", this._events = null, this._eventsLoading = !1, this._eventsError = "", this._audience = null, this._audienceLoading = !1, this._audienceError = "", this._flowRequested = !1, this._flow = null, this._flowLoading = !1, this._flowError = "";
  }
  updated(t) {
    if (t.has("apiBase") && this.checkSetup(), t.has("pageUrl") || t.has("site") || t.has("_period") || t.has("_range") || t.has("apiBase")) {
      if (this._period === "Custom" && bt(this._range)) return;
      n(this, p, me).call(this), t.has("pageUrl") ? ($(this, A)._++, this._flowRequested = !1, this._flow = null, this._flowError = "", this._flowLoading = !1) : this._flowRequested && n(this, p, Nt).call(this);
    }
  }
  /** The figures (and the page flow, if asked for) again after a disconnect cancelled them (US-1357). */
  refetchAfterReconnect() {
    this._period === "Custom" && bt(this._range) || (n(this, p, me).call(this), this._flowRequested && n(this, p, Nt).call(this));
  }
  /** Performance only: the SEO, Accessibility and AI tabs return if and when those features are built (US-1177). */
  render() {
    return this._setupProblems.length ? ts(this._setupProblems) : n(this, p, Vs).call(this);
  }
};
ht = new WeakMap(), V = new WeakMap(), F = new WeakMap(), p = new WeakSet(), me = function() {
  n(this, p, Us).call(this), n(this, p, Rs).call(this), n(this, p, qs).call(this), n(this, p, Ps).call(this), n(this, p, As).call(this), n(this, p, zs).call(this);
}, P = function() {
  return Ie(this._period, this._range) + (this.site ? `&site=${encodeURIComponent(this.site)}` : "");
}, ve = function() {
  return this._period === "Custom" ? Pe(this._range) > 1 : xi.includes(this._period);
}, Us = async function() {
  const t = ++$(this, ht)._;
  if (this.pageUrl) {
    this._loadState = "loading";
    try {
      const e = await this.apiGetLatest("page", `/page?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, P)}`);
      if (!e.ok) throw await _(e);
      const i = await e.json();
      if (t !== c(this, ht)) return;
      this._page = i, this._loadState = "loaded";
    } catch (e) {
      if (t !== c(this, ht)) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
    }
  }
}, Rs = async function() {
  const t = ++$(this, V)._;
  if (this._visitsError = "", !this.pageUrl || !c(this, p, ve)) {
    this._visits = null;
    return;
  }
  this._visitsLoading = !0;
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, P)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, V)) return;
    this._visits = i;
  } catch (e) {
    if (t !== c(this, V)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, V) && (this._visitsLoading = !1);
  }
}, qs = async function() {
  const t = ++$(this, F)._;
  if (this._sourcesError = "", !this.pageUrl) {
    this._sources = null;
    return;
  }
  this._sourcesLoading = !0;
  try {
    const e = await this.apiGetLatest("sources", `/sources?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, P)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, F)) return;
    this._sources = i;
  } catch (e) {
    if (t !== c(this, F)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, F) && (this._sourcesLoading = !1);
  }
}, W = new WeakMap(), Ps = async function() {
  const t = ++$(this, W)._;
  if (this._goalsError = "", !this.pageUrl) {
    this._goals = null;
    return;
  }
  this._goalsLoading = !0;
  try {
    const e = await this.apiGetLatest("goals", `/goals?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, P)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, W)) return;
    this._goals = i;
  } catch (e) {
    if (t !== c(this, W)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, W) && (this._goalsLoading = !1);
  }
}, Cs = function() {
  const t = s`<h3>Goals</h3>`;
  return this._goalsError ? s`${t}<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals ? s`${t}<content-intelligence-goals page .goals=${this._goals} ?loading=${this._goalsLoading}></content-intelligence-goals>` : s`${t}<p class="muted goals-loading">Loading goals&hellip; the first time for a page can take up to a minute while Matomo processes it.</p>`;
}, I = new WeakMap(), As = async function() {
  const t = ++$(this, I)._;
  if (this._eventsError = "", !this.pageUrl) {
    this._events = null;
    return;
  }
  this._eventsLoading = !0;
  try {
    const e = await this.apiGetLatest("events", `/events?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, P)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, I)) return;
    this._events = i;
  } catch (e) {
    if (t !== c(this, I)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, I) && (this._eventsLoading = !1);
  }
}, Ns = function() {
  const t = s`<h3>Events</h3>`;
  return this._eventsError ? s`${t}<p class="error">Could not load events: ${this._eventsError}</p>` : this._events ? s`${t}<content-intelligence-events page .events=${this._events} ?loading=${this._eventsLoading}></content-intelligence-events>` : s`${t}<p class="muted events-loading">Loading events&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, H = new WeakMap(), zs = async function() {
  const t = ++$(this, H)._;
  if (this._audienceError = "", !this.pageUrl) {
    this._audience = null;
    return;
  }
  this._audienceLoading = !0;
  try {
    const e = await this.apiGetLatest("audience", `/audience?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, P)}`);
    if (!e.ok) throw await _(e);
    const i = await e.json();
    if (t !== c(this, H)) return;
    this._audience = i;
  } catch (e) {
    if (t !== c(this, H)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, H) && (this._audienceLoading = !1);
  }
}, Os = function() {
  const t = s`<h3>Devices and locations</h3>`;
  return this._audienceError ? s`${t}<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience ? s`${t}<content-intelligence-audience page .audience=${this._audience} ?loading=${this._audienceLoading}></content-intelligence-audience>` : s`${t}<p class="muted audience-loading">Loading devices and locations&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, A = new WeakMap(), Nt = async function() {
  const t = ++$(this, A)._;
  if (this._flowRequested = !0, this._flowError = "", !!this.pageUrl) {
    this._flowLoading = !0;
    try {
      const e = await this.apiGetLatest("page-flow", `/page-flow?url=${encodeURIComponent(this.pageUrl)}&${c(this, p, P)}`);
      if (!e.ok) {
        const l = await e.json().catch(() => null);
        throw new Error((l == null ? void 0 : l.detail) ?? `HTTP ${e.status}`);
      }
      const i = await e.json();
      if (t !== c(this, A)) return;
      this._flow = i;
    } catch (e) {
      if (t !== c(this, A)) return;
      this._flowError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      t === c(this, A) && (this._flowLoading = !1);
    }
  }
}, Ds = function() {
  const t = s`<h3>Page flow</h3>`;
  return this._flowRequested ? this._flowError ? s`${t}<p class="error flow-error">Could not load the page flow: ${this._flowError}</p>` : this._flow ? s`${t}<content-intelligence-page-flow .flow=${this._flow} ?loading=${this._flowLoading}></content-intelligence-page-flow>` : s`${t}<p class="muted flow-loading">Loading the page flow&hellip; this can take up to half a minute.</p>` : s`${t}
        <p class="muted flow-intro">Where visitors came from and went next. Matomo works this out from raw visit data, which can take up to half a minute for a long period.</p>
        <button class="show-flow" @click=${() => n(this, p, Nt).call(this)}>Show page flow</button>`;
}, js = function() {
  const t = s`<h3>Where visitors came from</h3>`;
  return this._sourcesError ? s`${t}<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources ? s`${t}
      <content-intelligence-sources entry-page .sources=${this._sources} ?loading=${this._sourcesLoading}></content-intelligence-sources>` : s`${t}<p class="muted sources-loading">Loading traffic sources&hellip; the first time for a page can take a few seconds.</p>`;
}, Bs = function() {
  return c(this, p, ve) ? this._visitsError ? s`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits ? s`<h3>Visits per day</h3>
      <content-intelligence-visits-chart .series=${this._visits} ?loading=${this._visitsLoading}></content-intelligence-visits-chart>` : s`<p class="muted">Loading visits over time&hellip;</p>` : "";
}, /** The badge with every reason visible, no click needed; NotEnoughData is shown as such, never as healthy. */
$e = function(t) {
  return t ? s`
      <div class="page-status">
        ${es(t.level)}
        <ul class="status-reasons">
          ${t.reasons.map((e) => s`<li data-code=${e.code}>${e.text}</li>`)}
        </ul>
      </div>
    ` : "";
}, Gs = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on page", value: t.avgTimeOnPageSeconds, previous: e == null ? void 0 : e.avgTimeOnPageSeconds, kind: "duration" },
    { label: "Exit rate", value: t.exitRate, previous: e == null ? void 0 : e.exitRate, kind: "rate" }
  ];
}, Vs = function() {
  return this.pageUrl === void 0 ? s`<p class="muted">Loading page&hellip;</p>` : this.pageUrl === "" ? s`<p class="muted no-url">Publish this page to see its analytics.</p>` : s`
      <p class="muted page-url">${this.pageUrl}</p>
      ${this.siteName ? s`<p class="muted site-name">Site: ${this.siteName}</p>` : ""}
      ${He(this._period, this._range, (t) => this._period = t, (t) => this._range = t)}
      ${this._loadState === "loading" ? s`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? s`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : this._page.hasData ? s`
            ${n(this, p, $e).call(this, this._page.status)}
            ${this._page.previous ? s`<p class="muted compare-note">${Ye(this._period, this._range)}</p>` : ""}
            ${Je(n(this, p, Gs).call(this, this._page))}
            ${n(this, p, Bs).call(this)}
            ${n(this, p, js).call(this)}
            ${n(this, p, Cs).call(this)}
            ${n(this, p, Ns).call(this)}
            ${n(this, p, Os).call(this)}
            ${n(this, p, Ds).call(this)}
          ` : s`${n(this, p, $e).call(this, this._page.status)}<p class="muted no-data">No analytics for this page in this period.</p>`}
    `;
}, Gt.properties = {
  ...gt.properties,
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
}, Gt.styles = [
  Tt,
  ss,
  w`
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
let fe = Gt;
const B = [
  { key: "visits", label: "Visits", color: "var(--ci-series-1, #2a78d6)" },
  { key: "pageViews", label: "Page views", color: "var(--ci-series-2, #eb6834)" }
], Ut = 220, y = { top: 12, right: 56, bottom: 28, left: 48 }, ki = 14;
function Si(r) {
  const [a, t, e, i, l] = r.split(/[-T:]/).map(Number);
  return new Date(a, t - 1, e, i, l);
}
function ft(r, a) {
  const t = Si(r);
  return a === "hour" ? `${String(t.getHours()).padStart(2, "0")}:00` : t.toLocaleDateString(void 0, { day: "numeric", month: "short" });
}
function Li(r) {
  if (r <= 0) return { top: 4, step: 1 };
  const a = r / 4, t = 10 ** Math.floor(Math.log10(a)), e = Math.max(1, [1, 2, 5, 10].map((i) => i * t).find((i) => i >= a));
  return { top: Math.ceil(r / e) * e, step: e };
}
function Ei(r, a) {
  return a >= 1e4 && r > 0 ? `${Math.round(r / 1e3)}K` : r.toLocaleString();
}
var wt, D, Fs, Ws, Is;
const Vt = class Vt extends T {
  constructor() {
    super();
    g(this, D);
    g(this, wt, new ResizeObserver(([t]) => this._width = Math.round(t.contentRect.width)));
    this.series = null, this.loading = !1, this._width = 0, this._active = null;
  }
  connectedCallback() {
    super.connectedCallback(), c(this, wt).observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), c(this, wt).disconnect();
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
    const i = Math.max(this._width, 280), l = i - y.left - y.right, u = Ut - y.top - y.bottom, { top: h, step: m } = Li(Math.max(...e.map((d) => Math.max(d.visits, d.pageViews)))), v = (d) => y.top + u - d / h * u, f = (d) => n(this, D, Fs).call(this, d, e.length, l), q = Array.from({ length: Math.round(h / m) + 1 }, (d, S) => S * m), k = Math.max(1, Math.ceil(e.length / Math.max(2, Math.floor(l / 64)))), M = e.map((d, S) => ({ i: S, text: ft(d.start, t.interval) })).filter(({ i: d }) => d % k === 0), j = e[e.length - 1], X = B.map((d) => ({ ...d, value: j[d.key], y: v(j[d.key]) })), Mt = Math.abs(X[0].y - X[1].y) >= ki, x = this._active, Ae = t.interval === "hour" ? "hour" : "day", Ne = (d) => e.reduce((S, se) => S + se[d], 0).toLocaleString(), ri = `Visits and page views per ${Ae}, ${ft(e[0].start, t.interval)} to ${ft(j.start, t.interval)}: ${Ne("visits")} visits and ${Ne("pageViews")} page views in total. Use the arrow keys to read each ${Ae}.`, oi = x === null ? 0 : Math.min(Math.max(f(x) + 12, 0), i - 150);
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <div class="legend">
          ${B.map((d) => s`<span><span class="key" style="background:${d.color}"></span>${d.label}</span>`)}
        </div>
        <svg width=${i} height=${Ut} role="img" tabindex="0" aria-label=${ri}
          @pointermove=${(d) => n(this, D, Ws).call(this, d, e.length, l)}
          @pointerleave=${() => this._active = null}
          @keydown=${(d) => n(this, D, Is).call(this, d, e.length)}
          @blur=${() => this._active = null}>
          ${q.map((d) => Q`
            <line class="grid" x1=${y.left} x2=${y.left + l} y1=${v(d)} y2=${v(d)}></line>
            <text class="axis-text" x=${y.left - 8} y=${v(d)} text-anchor="end" dominant-baseline="middle">${Ei(d, h)}</text>
          `)}
          ${M.map(({ i: d, text: S }) => Q`
            <text class="axis-text x-label" x=${f(d)} y=${Ut - 8} text-anchor="middle">${S}</text>
          `)}
          ${[...B].reverse().map((d) => Q`
            <polyline class="line line-${d.key}" fill="none" stroke=${d.color} stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round"
              points=${e.map((S, se) => `${f(se)},${v(S[d.key])}`).join(" ")}></polyline>
          `)}
          ${Mt ? X.map((d) => Q`
            <text class="end-label" x=${f(e.length - 1) + 8} y=${d.y} dominant-baseline="middle">${d.value.toLocaleString()}</text>
          `) : ""}
          ${x === null ? "" : Q`
            <line class="crosshair" x1=${f(x)} x2=${f(x)} y1=${y.top} y2=${y.top + u}></line>
            ${B.map((d) => Q`<circle class="dot" cx=${f(x)} cy=${v(e[x][d.key])} r="4" fill=${d.color}></circle>`)}
          `}
          <rect x=${y.left - 8} y="0" width=${l + 16} height=${Ut} fill="transparent"></rect>
        </svg>
        ${x === null ? "" : s`
          <div class="tooltip" style="left:${oi}px; top:${y.top + 24}px" role="status">
            <div>${ft(e[x].start, t.interval)}</div>
            ${B.map((d) => s`
              <div><span class="key" style="background:${d.color}"></span><strong>${e[x][d.key].toLocaleString()}</strong> ${d.label}</div>
            `)}
          </div>
        `}
      </div>
      <details>
        <summary>Show figures</summary>
        <table>
          <thead><tr><th>${t.interval === "hour" ? "Hour" : "Day"}</th>${B.map((d) => s`<th>${d.label}</th>`)}</tr></thead>
          <tbody>
            ${e.map((d) => s`<tr><td>${ft(d.start, t.interval)}</td>${B.map((S) => s`<td>${d[S.key].toLocaleString()}</td>`)}</tr>`)}
          </tbody>
        </table>
      </details>
    `;
  }
};
wt = new WeakMap(), D = new WeakSet(), Fs = function(t, e, i) {
  return y.left + (e === 1 ? i / 2 : t / (e - 1) * i);
}, Ws = function(t, e, i) {
  const l = t.currentTarget.getBoundingClientRect().left, u = e === 1 ? 0 : (t.clientX - l - y.left) / i;
  this._active = Math.max(0, Math.min(e - 1, Math.round(u * (e - 1))));
}, Is = function(t, e) {
  const i = { ArrowRight: 1, ArrowLeft: -1 };
  if (t.key === "Home") this._active = 0;
  else if (t.key === "End") this._active = e - 1;
  else if (t.key in i) this._active = Math.max(0, Math.min(e - 1, (this._active ?? -i[t.key]) + i[t.key]));
  else if (t.key === "Escape") this._active = null;
  else return;
  t.preventDefault();
}, Vt.properties = {
  series: { attribute: !1 },
  loading: { type: Boolean },
  _width: { state: !0 },
  _active: { state: !0 }
}, Vt.styles = w`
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
let be = Vt;
const Hs = {
  search: "Search engines",
  direct: "Direct",
  websites: "Websites",
  social: "Social networks",
  aiassistants: "AI assistants",
  campaigns: "Campaigns",
  other: "Other"
};
var ut, zt;
const Ft = class Ft extends T {
  constructor() {
    super();
    g(this, ut);
    this.sources = null, this.loading = !1, this.entryPage = !1;
  }
  render() {
    const t = this.sources;
    if (!t) return s``;
    if (t.totalVisits === 0)
      return s`<p class="muted no-sources">${this.entryPage ? "No visits started on this page in this period." : "No visits in this period."}</p>`;
    const e = [...t.channels].sort((u, h) => h.visits - u.visits), i = Math.max(...e.map((u) => u.visits)), l = (u) => `${u.toLocaleString()} ${u === 1 ? "visit" : "visits"}`;
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">${this.entryPage ? `${l(t.totalVisits)} started on this page.` : `${l(t.totalVisits)} in total.`}</p>
        <ul class="channels" aria-label="Visits by channel">
          ${e.map(
      (u) => s`
              <li class="channel" data-channel=${u.channel}>
                <span class="name">${Hs[u.channel]}</span>
                <span class="track" aria-hidden="true">
                  <span class="bar ${u.visits === 0 ? "zero" : ""}" style="display:block; width:${u.visits / i * 100}%"></span>
                </span>
                <span class="figure"><strong>${u.share.toFixed(1)}%</strong> <span class="count">(${u.visits.toLocaleString()})</span></span>
              </li>
            `
    )}
        </ul>
        <div class="lists">
          ${n(this, ut, zt).call(this, "Top websites", "websites", t.websites, "No visits from other websites in this period.")}
          ${n(this, ut, zt).call(this, "Campaigns", "campaigns", t.campaigns, "No campaign visits in this period.")}
          ${t.aiAssistantsAvailable === !1 ? s`<section class="ai-assistants"><h4>AI assistants</h4>
                <p class="muted empty ai-unavailable">Not reported by this Matomo (AI assistants need Matomo 5.5 or later).</p></section>` : t.aiAssistants ? n(this, ut, zt).call(this, "AI assistants", "ai-assistants", t.aiAssistants, "No visits from AI assistants in this period.") : ""}
        </div>
      </div>
    `;
  }
};
ut = new WeakSet(), zt = function(t, e, i, l) {
  return s`
      <section class=${e}>
        <h4>${t}</h4>
        ${i.length === 0 ? s`<p class="muted empty">${l}</p>` : s`<ol>
              ${i.map((u) => s`<li><span class="name">${u.name}</span><span class="visits">${u.visits.toLocaleString()}</span></li>`)}
            </ol>`}
      </section>
    `;
}, Ft.properties = {
  sources: { attribute: !1 },
  loading: { type: Boolean },
  entryPage: { type: Boolean, attribute: "entry-page" }
}, Ft.styles = w`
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
let _e = Ft;
const Be = "Set them up in Matomo under Goals → Manage goals to see their conversions here.", Ge = (r) => r.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), Wt = class Wt extends T {
  constructor() {
    super(), this.goals = null, this.loading = !1, this.page = !1;
  }
  render() {
    var i;
    const a = this.goals;
    if (!a) return s``;
    if (!a.configured && a.goals.length === 0)
      return s`<p class="muted no-goals">No goals are set up in Matomo for this site. ${Be}</p>`;
    const t = a.goals.some((l) => l.revenue > 0), e = z({ value: a.conversions, previous: (i = a.previous) == null ? void 0 : i.conversions, kind: "count" });
    return s`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        ${this.page ? s`<p class="muted attribution">Conversions in visits that viewed this page: a conversion counts for every page its visit viewed.</p>` : ""}
        ${this.page && a.conversions === 0 ? s`<p class="muted no-conversions">No conversions in visits that viewed this page in this period.</p>` : s`
              <p class="summary">
                <strong>${a.conversions.toLocaleString()}</strong> ${a.conversions === 1 ? "conversion" : "conversions"}${e}
                <span class="muted">&middot; ${a.conversionRate.toFixed(2)}% conversion rate${a.revenue > 0 ? s` &middot; ${Ge(a.revenue)} revenue` : ""}</span>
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
                        <td class="numeric">${l.conversions.toLocaleString()}${z({ value: l.conversions, previous: l.previousConversions, kind: "count" })}</td>
                        <td class="numeric">${l.conversionRate.toFixed(2)}%</td>
                        ${t ? s`<td class="numeric">${Ge(l.revenue)}</td>` : ""}
                      </tr>
                    `
    )}
                </tbody>
              </table>
            `}
        ${a.configured ? "" : s`<p class="muted no-goals-hint">No other goals are set up in Matomo for this site. ${Be}</p>`}
      </div>
    `;
  }
};
Wt.properties = {
  goals: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Wt.styles = w`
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
let ye = Wt;
const Ti = "Events come from Matomo event tracking, for example a form's submit sent as category Form, action Submit.", It = class It extends T {
  constructor() {
    super(), this.events = null, this.loading = !1, this.page = !1;
  }
  render() {
    var l, u;
    const a = this.events;
    if (!a) return s``;
    const t = (h) => s`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${h}</div>`;
    if (a.total === 0)
      return t(
        this.page ? s`<p class="muted no-events">No events were sent from this page in this period.</p>` : s`<p class="muted no-events">No events were recorded in this period. ${Ti}</p>`
      );
    const e = a.events.some((h) => h.value > 0), i = a.highlightCategories;
    return t(s`
      ${this.page ? s`<p class="muted attribution">Events sent from this page.</p>` : ""}
      <p class="summary">
        <strong>${a.total.toLocaleString()}</strong> ${a.total === 1 ? "event" : "events"}${z({ value: a.total, previous: (l = a.previous) == null ? void 0 : l.total, kind: "count" })}
        ${i.length > 0 ? s`<span class="highlighted-total"
              >&middot; <strong>${a.highlightedEvents.toLocaleString()}</strong> ${i.join(", ")}${z({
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
                <td class="numeric">${h.events.toLocaleString()}${z({ value: h.events, previous: h.previousEvents, kind: "count" })}</td>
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
It.properties = {
  events: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, It.styles = w`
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
let we = It;
const Mi = "Turn it on in Matomo under Administration → Websites → Manage: edit the site and enable Site search, with the query parameter your search page uses (for example q).";
var xt, ke;
const Ht = class Ht extends T {
  constructor() {
    super();
    g(this, xt);
    this.search = null, this.loading = !1;
  }
  render() {
    var i, l;
    const t = this.search;
    if (!t) return s``;
    const e = (u) => s`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${u}</div>`;
    return t.enabled ? t.searches === 0 ? e(s`<p class="muted no-searches">No searches on the site in this period.</p>`) : e(s`
      <p class="summary">
        <strong>${t.searches.toLocaleString()}</strong> ${t.searches === 1 ? "search" : "searches"}${z({ value: t.searches, previous: (i = t.previous) == null ? void 0 : i.searches, kind: "count" })}
        <span class="muted no-result-total"
          >&middot; ${t.noResultSearches.toLocaleString()} found nothing${z({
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
          ${n(this, xt, ke).call(this, "keywords", t.keywords)}
        </section>
        <section>
          <h4>Searches that found nothing</h4>
          <p class="muted">Possible content gaps: visitors looked for these and got no results.</p>
          ${t.noResultKeywords.length > 0 ? n(this, xt, ke).call(this, "no-results", t.noResultKeywords) : s`<p class="muted none-without-results">Every search found something in this period.</p>`}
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
    `) : e(s`<p class="muted search-off">Site search tracking is off in Matomo for this site. ${Mi}</p>`);
  }
};
xt = new WeakSet(), ke = function(t, e) {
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
}, Ht.properties = {
  search: { attribute: !1 },
  loading: { type: Boolean }
}, Ht.styles = w`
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
let xe = Ht;
var kt, Le;
const Kt = class Kt extends T {
  constructor() {
    super();
    g(this, kt);
    this.flow = null, this.loading = !1;
  }
  render() {
    const t = this.flow;
    if (!t) return s``;
    if (!t.hasData) return s`<p class="muted no-flow">No views of this page in this period, so there is no flow to show.</p>`;
    const e = (h) => ({ kind: "Page", label: h.label === "Others" ? "Other pages" : h.label, count: h.count }), i = (h) => ({ kind: "Site search", label: h.label === "Others" ? "Other searches" : h.label, count: h.count }), l = [
      ...t.previousPages.map(e),
      ...t.entrySources.map((h) => ({ kind: "From outside", label: Hs[h.channel] ?? h.channel, count: h.visits })),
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
            ${n(this, kt, Le).call(this, "came-from", l, "Nothing recorded.")}
          </section>
          <section>
            <h4>Went next</h4>
            ${n(this, kt, Le).call(this, "went-next", u, "Nothing recorded.")}
          </section>
        </div>
      </div>
    `;
  }
};
kt = new WeakSet(), Le = function(t, e, i) {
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
}, Kt.properties = {
  flow: { attribute: !1 },
  loading: { type: Boolean }
}, Kt.styles = w`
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
let Se = Kt;
var N, J;
const Yt = class Yt extends T {
  constructor() {
    super();
    g(this, N);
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
            ${n(this, N, J).call(this, "Device type", "device-types", t.deviceTypes)}
            ${n(this, N, J).call(this, "Browser", "browsers", t.browsers)}
            ${n(this, N, J).call(this, "Operating system", "operating-systems", t.operatingSystems)}
          </div>
          <div class="locations">
            ${n(this, N, J).call(this, "Country", "countries", t.countries.map((e) => ({ label: e.name, visits: e.visits, share: e.share })))}
            ${n(this, N, J).call(this, "Region", "regions", t.regions)}
          </div>
        </div>
      </div>
    ` : s``;
  }
};
N = new WeakSet(), J = function(t, e, i) {
  if (i.length === 0) return "";
  const l = Math.max(...i.map((u) => u.visits));
  return s`
      <section class=${e}>
        <h4>${t}</h4>
        <ul aria-label=${t}>
          ${i.map(
    (u) => s`
              <li title="${u.visits.toLocaleString()} ${u.visits === 1 ? "visit" : "visits"}">
                <span class="name">${u.label}</span>
                <span class="track" aria-hidden="true"><span class="bar" style="width:${u.visits / l * 100}%"></span></span>
                <span class="figure">${u.share.toFixed(1)}%</span>
              </li>
            `
  )}
        </ul>
      </section>
    `;
}, Yt.properties = {
  audience: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Yt.styles = w`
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
let Ee = Yt;
const Ui = [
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
function jt(r, a, t) {
  if (a == null || Number.isNaN(a)) return "–";
  switch (r) {
    case "percent":
      return `${(a * 100).toLocaleString(void 0, { maximumFractionDigits: 1 })}%`;
    case "duration":
      return Ze(Math.round(a));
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
const Ri = 0.1;
function Ve(r) {
  return r.length > 1 && r[1] === r[1].toLowerCase() ? r[0].toLowerCase() + r.slice(1) : r;
}
function qi(r) {
  var l;
  const a = r.report.metrics;
  if (a.length === 0) return null;
  if (r.report.single) {
    const u = a[0];
    if (r.totals[u.id] === 0 && !((l = r.previousTotals) != null && l[u.id])) return `No ${Ve(u.name)} in this period.`;
    const m = [];
    return a.forEach((v, f) => {
      var Mt;
      if (m.length >= 2) return;
      const q = r.totals[v.id], k = (Mt = r.previousTotals) == null ? void 0 : Mt[v.id];
      if (q == null) return;
      const M = jt(v.kind, q, r.currency);
      if (k == null) {
        f === 0 && m.push(`${v.name}: ${M}.`);
        return;
      }
      if (v.kind === "percent") {
        const x = (q - k) * 100;
        if (Math.abs(x) < 1) {
          f === 0 && m.push(`${v.name} held steady at ${M}.`);
          return;
        }
        m.push(`${v.name} ${x > 0 ? "rose" : "fell"} from ${jt(v.kind, k)} to ${M}.`);
        return;
      }
      if (k === 0) {
        f === 0 && m.push(`${v.name}: ${M}, from none in the previous period.`);
        return;
      }
      const j = (q - k) / k;
      if (Math.abs(j) < Ri && f > 0) return;
      const X = Math.round(Math.abs(j) * 100);
      m.push(X === 0 ? `${v.name} held steady at ${M}.` : `${v.name} ${j > 0 ? "rose" : "fell"} ${X}% to ${M} compared with the previous period.`);
    }), m.length ? m.join(" ") : null;
  }
  const t = r.rows[0];
  if (!t) return null;
  const e = a[0], i = t.share !== null && t.share !== void 0 ? ` with ${Math.round(t.share * 100)}% of ${Ve(e.name)}` : "";
  return `${t.label} leads${i}.`;
}
function Pi(r) {
  return r.reports.find((a) => a.single) ?? r.reports[0];
}
const Ks = w`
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
var K, dt, pt, E, $t, Ys, Xs;
const Xt = class Xt extends T {
  constructor() {
    super();
    g(this, E);
    g(this, K, !1);
    g(this, dt);
    g(this, pt, 0);
    this.query = "", this._data = null, this._state = "idle", this._error = "", this._expanded = !1;
  }
  connectedCallback() {
    if (super.connectedCallback(), typeof IntersectionObserver > "u") {
      U(this, K, !0), n(this, E, $t).call(this);
      return;
    }
    U(this, dt, new IntersectionObserver((t) => {
      t.some((e) => e.isIntersecting) && !c(this, K) && (U(this, K, !0), n(this, E, $t).call(this));
    }, { rootMargin: "200px" })), c(this, dt).observe(this);
  }
  disconnectedCallback() {
    var t;
    super.disconnectedCallback(), (t = c(this, dt)) == null || t.disconnect();
  }
  updated(t) {
    const e = t.has("report") && t.get("report") !== void 0;
    (t.has("query") && t.get("query") !== void 0 || e) && (this._expanded = !1, e && (this._data = null), c(this, K) && n(this, E, $t).call(this));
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
      ${n(this, E, Xs).call(this)}
    </section>`;
  }
};
K = new WeakMap(), dt = new WeakMap(), pt = new WeakMap(), E = new WeakSet(), $t = async function() {
  if (!this.report || !this.load) return;
  const t = ++$(this, pt)._;
  this._state = "loading";
  const e = this._expanded ? 100 : 10, i = this.report.single ? "&compare=true" : "";
  try {
    const l = await this.load(`/reports/report?id=${encodeURIComponent(this.report.id)}&limit=${e}${i}&${this.query}`);
    if (!l.ok) throw await _(l, l.status === 503 ? "Matomo didn't answer in time" : `HTTP ${l.status}`);
    const u = await l.json();
    if (t !== c(this, pt)) return;
    this._data = u, this._state = "loaded";
  } catch (l) {
    if (t !== c(this, pt)) return;
    this._error = l instanceof Error ? l.message : "Unknown error", this._state = "error";
  }
}, Ys = function() {
  this._expanded = !0, n(this, E, $t).call(this);
}, Xs = function() {
  if (this._state === "error") return s`<p class="error">Could not load this report: ${this._error}</p>`;
  if (!this._data) return s`<p class="muted">Loading&hellip;</p>`;
  const t = this._data, e = t.report.metrics;
  return t.report.single ? e.some((l) => t.totals[l.id] !== null && t.totals[l.id] !== void 0) ? s`<div class="tiles" aria-busy=${this._state === "loading"}>
        ${e.map((l) => {
    var v;
    const u = t.totals[l.id], h = (v = t.previousTotals) == null ? void 0 : v[l.id];
    let m = "";
    if (u != null && h !== null && h !== void 0) {
      if (l.kind === "percent") {
        const f = Math.round((u - h) * 1e3) / 10;
        m = f === 0 ? "no change" : `${f > 0 ? "+" : ""}${f} pts`;
      } else if (h !== 0) {
        const f = Math.round((u - h) / h * 100);
        m = f === 0 ? "no change" : `${f > 0 ? "+" : ""}${f}%`;
      }
    }
    return s`<div class="tile" title=${l.description ?? ""}>
            <span class="label muted">${l.name}</span>
            <span class="value">${jt(l.kind, u, t.currency)}</span>
            ${m ? s`<span class="change muted">${m} vs previous period</span>` : ""}
          </div>`;
  })}
      </div>` : s`<p class="muted">No data for this period.</p>` : t.rows.length === 0 ? s`<p class="muted">No data for this period.</p>` : s`
      <table aria-busy=${this._state === "loading"}>
        <thead>
          <tr>
            <th scope="col">${t.report.dimension ?? "Item"}</th>
            ${e.map((i, l) => s`<th scope="col" class="numeric" title=${i.description ?? ""}>${i.name}${l === 0 ? " (share)" : ""}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${t.rows.map(
    (i) => s`<tr>
              <td class="item">${i.editUrl ? s`<a href=${i.editUrl}>${i.label}</a>` : i.label}</td>
              ${e.map((l, u) => s`<td class="numeric">
                ${jt(l.kind, i.values[l.id], t.currency)}${u === 0 && i.share !== null ? s` <span class="muted">(${Math.round(i.share * 100)}%)</span><span class="share" style="width:${Math.max(2, Math.round(i.share * 60))}px" aria-hidden="true"></span>` : ""}
              </td>`)}
            </tr>`
  )}
        </tbody>
      </table>
      ${t.hasMore && !this._expanded ? s`<button class="more" @click=${n(this, E, Ys)} ?disabled=${this._state === "loading"}>Show more</button>` : ""}
    `;
}, Xt.properties = {
  report: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _data: { state: !0 },
  _state: { state: !0 },
  _error: { state: !0 },
  _expanded: { state: !0 }
}, Xt.styles = [Tt, Ks];
let Te = Xt;
var St, Qt, Qs;
const Jt = class Jt extends T {
  constructor() {
    super();
    g(this, Qt);
    g(this, St, 0);
    this.query = "", this._summary = null;
  }
  updated(t) {
    (t.has("query") || t.has("section")) && n(this, Qt, Qs).call(this);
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
          ${i.map((l) => s`<content-intelligence-report-block .report=${l} .query=${this.query} .load=${this.load}></content-intelligence-report-block>`)}
        `
    )}
    `;
  }
};
St = new WeakMap(), Qt = new WeakSet(), Qs = async function() {
  const t = this.section ? Pi(this.section) : void 0;
  if (!t || !this.load) return;
  const e = ++$(this, St)._;
  this._summary = null;
  try {
    const i = await this.load(`/reports/report?id=${encodeURIComponent(t.id)}&limit=10&compare=true&${this.query}`);
    if (!i.ok) return;
    const l = await i.json();
    e === c(this, St) && (this._summary = qi(l));
  } catch {
  }
}, Jt.properties = {
  section: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _summary: { state: !0 }
}, Jt.styles = [
  Tt,
  Ks,
  w`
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
let Me = Jt;
const Fe = {
  default: "Default",
  config: "appsettings.json",
  siteConfig: "appsettings.json (this site)",
  settings: "Set here"
};
var b, Ot, Js, Zs, ti, ei, Re, qe, si;
const Zt = class Zt extends T {
  constructor() {
    super();
    g(this, b);
    this.site = "", this._settings = null, this._changes = {}, this._state = "loading", this._message = "";
  }
  updated(t) {
    (t.has("site") || t.has("load") && !this._settings) && n(this, b, Js).call(this);
  }
  render() {
    if (this._state === "error") return s`<p class="error">Could not load the settings: ${this._message}</p>`;
    if (!this._settings) return s`<p class="muted">Loading settings&hellip;</p>`;
    const t = this._settings, e = new Set(t.sections.map((h) => h.id)), i = Ui.filter((h) => !e.has(h.id)), l = Object.keys(this._changes).length > 0, u = this._state === "saving";
    return s`
      <p class="intro">
        Choose which sections and reports editors see for this site. The settings apply to everyone.
        ${t.canEdit ? "" : s`<strong>Only administrators can change them.</strong>`}
        Defaults come from the site's appsettings.json (<code>ContentIntelligence:Reports</code>) and the built-in choice;
        what you set here overrides them.
      </p>
      ${i.length ? s`<p class="muted missing">Not available in this site's Matomo: ${i.map((h) => h.name).join(", ")}. They appear when the Matomo plugin is active.</p>` : ""}
      <div class="actions">
        <button @click=${n(this, b, ti)} ?disabled=${!t.canEdit || !l || u}>Save</button>
        <button @click=${n(this, b, ei)} ?disabled=${!t.canEdit || u}>Reset to defaults</button>
        <span role="status" class="muted">${this._message}</span>
      </div>
      ${t.sections.map((h) => {
      const m = n(this, b, qe).call(this, h.id, h.visible);
      let v;
      return s`<fieldset>
          <legend>${h.name}</legend>
          <label class="row section-row">
            <input type="checkbox" .checked=${m} ?disabled=${!t.canEdit || u}
              @change=${(f) => n(this, b, Re).call(this, h.id, f.target.checked)} />
            <span class=${h.id in this._changes ? "changed" : ""}>Show the ${h.name} tab</span>
            <span class="source muted">${Fe[h.source]}</span>
          </label>
          ${h.reports.map((f) => {
        const q = f.group !== v ? s`<div class="group">${f.group ?? ""}</div>` : "";
        v = f.group;
        const k = n(this, b, si).call(this, f.hiddenReason);
        return s`${q}<label class="row">
              <input type="checkbox" .checked=${n(this, b, qe).call(this, f.id, f.visible)} ?disabled=${!t.canEdit || u || !m}
                @change=${(M) => n(this, b, Re).call(this, f.id, M.target.checked)} />
              <span class=${f.id in this._changes ? "changed" : ""} title=${`Id for configuration: ${f.id}`}>${f.name}${f.name !== f.originalName ? s` <span class="muted">(${f.originalName})</span>` : ""}</span>
              <span class="source muted">${Fe[f.source]}</span>
              ${k ? s`<span class="note muted">${k}</span>` : ""}
            </label>`;
      })}
        </fieldset>`;
    })}
    `;
  }
};
b = new WeakSet(), Ot = function() {
  return this.site ? `?site=${encodeURIComponent(this.site)}` : "";
}, Js = async function() {
  if (this.load) {
    this._state = "loading", this._changes = {};
    try {
      const t = await this.load(`/reports/settings${c(this, b, Ot)}`);
      if (!t.ok) throw await _(t);
      this._settings = await t.json(), this._state = "loaded";
    } catch (t) {
      this._message = t instanceof Error ? t.message : "Unknown error", this._state = "error";
    }
  }
}, /** The overrides to save: every item already set here, plus the changes, minus changes back to the item's own default. */
Zs = function() {
  var e;
  const t = {};
  for (const i of ((e = this._settings) == null ? void 0 : e.sections) ?? []) {
    i.source === "settings" && (t[i.id] = i.visible);
    for (const l of i.reports) l.source === "settings" && (t[l.id] = l.visible);
  }
  return { ...t, ...this._changes };
}, ti = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${c(this, b, Ot)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overrides: n(this, b, Zs).call(this) })
    });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Saved. The tabs show the new settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, ei = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${c(this, b, Ot)}`, { method: "DELETE" });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Back to the defaults from appsettings.json and the built-in settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Re = function(t, e) {
  this._changes = { ...this._changes, [t]: e }, this._message = "";
}, qe = function(t, e) {
  return t in this._changes ? this._changes[t] : e;
}, si = function(t) {
  return t === "technical" ? "Starts hidden: technical detail most editors don't need." : t === "summarised" ? "Starts hidden: the tab already shows a summary of it." : "";
}, Zt.properties = {
  site: { type: String },
  load: { attribute: !1 },
  _settings: { state: !0 },
  _changes: { state: !0 },
  _state: { state: !0 },
  _message: { state: !0 }
}, Zt.styles = [
  Tt,
  w`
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
let Ue = Zt;
const Ci = "/umbraco/api/content-intelligence";
function ii(r) {
  var t;
  class a extends ui(r) {
    constructor(...l) {
      super(...l);
      g(this, t, this.getContext(li));
      this.apiBase = Ci;
    }
    async requestInit() {
      var h;
      const l = (h = await c(this, t)) == null ? void 0 : h.getOpenApiConfiguration(), u = await (l == null ? void 0 : l.token());
      return { credentials: "include", headers: u ? { Authorization: `Bearer ${u}` } : {} };
    }
  }
  return t = new WeakMap(), a;
}
class Ai extends ii(oe) {
}
var te, Y, Lt, O, Dt, Et, ai;
class Ni extends ii(fe) {
  constructor() {
    super();
    g(this, O);
    g(this, te, new ci(this));
    g(this, Y);
    g(this, Lt, null);
    g(this, Et);
    this.consumeContext(pi, (t) => {
      U(this, Lt, (t == null ? void 0 : t.getVariantId().culture) ?? null), n(this, O, Dt).call(this);
    }), this.consumeContext(hi, (t) => {
      this.observe(t == null ? void 0 : t.unique, (e) => {
        U(this, Y, e ?? void 0), n(this, O, Dt).call(this);
      }, "observeUnique");
    }), this.consumeContext(ni, (t) => {
      t == null || t.addEventListener(di.TYPE, (e) => {
        e.getUnique() === c(this, Y) && n(this, O, Dt).call(this);
      });
    });
  }
}
te = new WeakMap(), Y = new WeakMap(), Lt = new WeakMap(), O = new WeakSet(), Dt = async function() {
  var u, h;
  const t = c(this, Y);
  if (!t) return;
  const [{ data: e }, i] = await Promise.all([c(this, te).requestItems([t]), n(this, O, ai).call(this, t)]);
  if (t !== c(this, Y)) return;
  const l = (((u = e == null ? void 0 : e[0]) == null ? void 0 : u.urls) ?? []).filter((m) => m.url);
  this.site = i == null ? void 0 : i.site, this.siteName = i == null ? void 0 : i.name, this.pageUrl = ((h = l.find((m) => m.culture === c(this, Lt)) ?? l[0]) == null ? void 0 : h.url) ?? "";
}, Et = new WeakMap(), ai = async function(t) {
  if (c(this, Et) ?? U(this, Et, this.apiGet("/sites").then((i) => i.ok ? i.json() : [], () => [])), (await c(this, Et)).length < 2) return;
  const e = await this.apiGet(`/document-site?key=${encodeURIComponent(t)}`).catch(() => {
  });
  return e != null && e.ok ? await e.json() : void 0;
};
customElements.define("content-intelligence-visits-chart", be);
customElements.define("content-intelligence-sources", _e);
customElements.define("content-intelligence-goals", ye);
customElements.define("content-intelligence-events", we);
customElements.define("content-intelligence-site-search", xe);
customElements.define("content-intelligence-page-flow", Se);
customElements.define("content-intelligence-audience", Ee);
customElements.define("content-intelligence-report-block", Te);
customElements.define("content-intelligence-report-section", Me);
customElements.define("content-intelligence-report-settings", Ue);
customElements.define("content-intelligence-dashboard", Ai);
customElements.define("content-intelligence-page-insights", Ni);
export {
  Ai as UmbracoContentIntelligenceDashboardElement,
  Ni as UmbracoContentIntelligencePageInsightsElement
};
