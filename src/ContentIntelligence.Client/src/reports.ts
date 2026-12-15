// Plain "lit": the Umbraco build aliases this to Umbraco's own Lit; the standalone build bundles it.
import { LitElement, html, css, type TemplateResult } from "lit";
import { baseStyles, formatDuration, responseError } from "./shared.js";

/** One figure of a report (ADR-017), as `reports/catalog` returns it. */
export interface ReportMetricJson {
  id: string;
  name: string;
  kind: "number" | "percent" | "duration" | "money";
  description: string | null;
}

/** One report in a section, worded for editors; `originalName` is Matomo's own. */
export interface ReportInfoJson {
  id: string;
  sectionId: string;
  group: string | null;
  name: string;
  originalName: string;
  description: string | null;
  single: boolean;
  dimension: string | null;
  linksToPages: boolean;
  metrics: ReportMetricJson[];
}

export interface ReportSectionJson {
  id: string;
  name: string;
  reports: ReportInfoJson[];
}

export interface ReportCatalogJson {
  site: string;
  canEditSettings: boolean;
  sections: ReportSectionJson[];
}

export interface ReportRowJson {
  label: string;
  values: Record<string, number | null>;
  share: number | null;
  editUrl: string | null;
}

export interface ReportDataJson {
  report: ReportInfoJson;
  currency: string | null;
  hasMore: boolean;
  totals: Record<string, number | null>;
  previousTotals: Record<string, number | null> | null;
  rows: ReportRowJson[];
}

/** Fetches a path from the dashboard's API (with the CMS's authentication). */
export type ApiFetch = (path: string, init?: RequestInit) => Promise<Response>;

/** Every section Matomo can offer (ADR-017), in its menu order, for the settings screen's "not available" note. */
export const KNOWN_SECTIONS: { id: string; name: string }[] = [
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
  { id: "ai-assistants", name: "AI Assistants" },
];

/** A figure as editors read it: counts with separators, rates as %, durations as 1m 30s, money with the currency. */
export function formatValue(kind: ReportMetricJson["kind"], value: number | null | undefined, currency?: string | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "–";
  switch (kind) {
    case "percent":
      return `${(value * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
    case "duration":
      return formatDuration(Math.round(value));
    case "money":
      try {
        return currency
          ? value.toLocaleString(undefined, { style: "currency", currency, maximumFractionDigits: 0 })
          : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
      } catch {
        return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
      }
    default:
      return value.toLocaleString(undefined, { maximumFractionDigits: value < 10 ? 1 : 0 });
  }
}

/** The smallest relative change worth a mention in a summary line. */
const NOTABLE_CHANGE = 0.1;

function lower(name: string) {
  return name.length > 1 && name[1] === name[1].toLowerCase() ? name[0].toLowerCase() + name.slice(1) : name;
}

/**
 * The tab's summary line (Epic 1309 editor-first rule 2, US-1334): one or two plain sentences from the
 * tab's headline report, built from its own figures (no AI). For a single-row report, how its main
 * figure moved against the previous period, and a second figure if it moved notably. For a table, the
 * row that leads and its share. Null when there is nothing to say.
 */
export function summaryLine(data: ReportDataJson): string | null {
  const metrics = data.report.metrics;
  if (metrics.length === 0) return null;
  if (data.report.single) {
    const first = metrics[0];
    const main = data.totals[first.id];
    // Nothing now and nothing before (a plugin that isn't receiving data yet): say that plainly.
    if (main === 0 && !data.previousTotals?.[first.id]) return `No ${lower(first.name)} in this period.`;
    const sentences: string[] = [];
    metrics.forEach((m, i) => {
      if (sentences.length >= 2) return;
      const now = data.totals[m.id];
      const before = data.previousTotals?.[m.id];
      if (now === null || now === undefined) return;
      const value = formatValue(m.kind, now, data.currency);
      if (before === null || before === undefined) {
        if (i === 0) sentences.push(`${m.name}: ${value}.`);
        return;
      }
      if (m.kind === "percent") {
        const points = (now - before) * 100;
        if (Math.abs(points) < 1) {
          if (i === 0) sentences.push(`${m.name} held steady at ${value}.`);
          return;
        }
        sentences.push(`${m.name} ${points > 0 ? "rose" : "fell"} from ${formatValue(m.kind, before)} to ${value}.`);
        return;
      }
      if (before === 0) {
        if (i === 0) sentences.push(`${m.name}: ${value}, from none in the previous period.`);
        return;
      }
      const change = (now - before) / before;
      if (Math.abs(change) < NOTABLE_CHANGE && i > 0) return;
      const pct = Math.round(Math.abs(change) * 100);
      sentences.push(pct === 0
        ? `${m.name} held steady at ${value}.`
        : `${m.name} ${change > 0 ? "rose" : "fell"} ${pct}% to ${value} compared with the previous period.`);
    });
    return sentences.length ? sentences.join(" ") : null;
  }
  const top = data.rows[0];
  if (!top) return null;
  const main = metrics[0];
  const share = top.share !== null && top.share !== undefined ? ` with ${Math.round(top.share * 100)}% of ${lower(main.name)}` : "";
  return `${top.label} leads${share}.`;
}

/** The report a tab's summary line is built from: its first single-row report, else its first report. */
export function headlineReport(section: ReportSectionJson): ReportInfoJson | undefined {
  return section.reports.find((r) => r.single) ?? section.reports[0];
}

export const reportStyles = css`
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

/**
 * The editor-first report block (US-1334): a plain-language heading and "what this tells you" line,
 * Matomo's own name in small print, then the top 10 rows (Show more for up to 100) or, for a single-row
 * report, its figures as tiles with the change against the previous period. Fetches only once it scrolls
 * into view, and again when the period or site changes (`query`).
 */
export class ContentIntelligenceReportBlockElement extends LitElement {
  static properties = {
    report: { attribute: false },
    query: { type: String },
    load: { attribute: false },
    _data: { state: true },
    _state: { state: true },
    _error: { state: true },
    _expanded: { state: true },
  };

  declare report: ReportInfoJson;
  declare query: string;
  declare load: ApiFetch;
  declare _data: ReportDataJson | null;
  declare _state: "idle" | "loading" | "loaded" | "error";
  declare _error: string;
  declare _expanded: boolean;

  static styles = [baseStyles, reportStyles];

  #visible = false;
  #observer: IntersectionObserver | undefined;
  #request = 0;

  constructor() {
    super();
    this.query = "";
    this._data = null;
    this._state = "idle";
    this._error = "";
    this._expanded = false;
  }

  connectedCallback() {
    super.connectedCallback();
    if (typeof IntersectionObserver === "undefined") {
      this.#visible = true;
      this.#fetch();
      return;
    }
    this.#observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !this.#visible) {
        this.#visible = true;
        this.#fetch();
      }
    }, { rootMargin: "200px" });
    this.#observer.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#observer?.disconnect();
  }

  updated(changed: Map<string, unknown>) {
    const reportChanged = changed.has("report") && changed.get("report") !== undefined;
    if ((changed.has("query") && changed.get("query") !== undefined) || reportChanged) {
      this._expanded = false;
      // Another report in this place (Lit reuses the element across tabs): never show the old one's rows.
      if (reportChanged) this._data = null;
      if (this.#visible) this.#fetch();
    }
  }

  async #fetch() {
    if (!this.report || !this.load) return;
    const request = ++this.#request;
    this._state = "loading";
    const limit = this._expanded ? 100 : 10;
    const compare = this.report.single ? "&compare=true" : "";
    try {
      const res = await this.load(`/reports/report?id=${encodeURIComponent(this.report.id)}&limit=${limit}${compare}&${this.query}`);
      if (!res.ok) throw await responseError(res, res.status === 503 ? "Matomo didn't answer in time" : `HTTP ${res.status}`);
      const data = (await res.json()) as ReportDataJson;
      if (request !== this.#request) return;
      this._data = data;
      this._state = "loaded";
    } catch (e) {
      if (request !== this.#request) return;
      this._error = e instanceof Error ? e.message : "Unknown error";
      this._state = "error";
    }
  }

  #showMore() {
    this._expanded = true;
    this.#fetch();
  }

  #renderBody(): TemplateResult | string {
    if (this._state === "error") return html`<p class="error">Could not load this report: ${this._error}</p>`;
    if (!this._data) return html`<p class="muted">Loading&hellip;</p>`;
    const data = this._data;
    const metrics = data.report.metrics;
    if (data.report.single) {
      const any = metrics.some((m) => data.totals[m.id] !== null && data.totals[m.id] !== undefined);
      if (!any) return html`<p class="muted">No data for this period.</p>`;
      return html`<div class="tiles" aria-busy=${this._state === "loading"}>
        ${metrics.map((m) => {
          const now = data.totals[m.id];
          const before = data.previousTotals?.[m.id];
          let change = "";
          if (now !== null && now !== undefined && before !== null && before !== undefined) {
            if (m.kind === "percent") {
              const points = Math.round((now - before) * 1000) / 10;
              change = points === 0 ? "no change" : `${points > 0 ? "+" : ""}${points} pts`;
            } else if (before !== 0) {
              const pct = Math.round(((now - before) / before) * 100);
              change = pct === 0 ? "no change" : `${pct > 0 ? "+" : ""}${pct}%`;
            }
          }
          return html`<div class="tile" title=${m.description ?? ""}>
            <span class="label muted">${m.name}</span>
            <span class="value">${formatValue(m.kind, now, data.currency)}</span>
            ${change ? html`<span class="change muted">${change} vs previous period</span>` : ""}
          </div>`;
        })}
      </div>`;
    }
    if (data.rows.length === 0) return html`<p class="muted">No data for this period.</p>`;
    return html`
      <table aria-busy=${this._state === "loading"}>
        <thead>
          <tr>
            <th scope="col">${data.report.dimension ?? "Item"}</th>
            ${metrics.map((m, i) => html`<th scope="col" class="numeric" title=${m.description ?? ""}>${m.name}${i === 0 ? " (share)" : ""}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${data.rows.map(
            (row) => html`<tr>
              <td class="item">${row.editUrl ? html`<a href=${row.editUrl}>${row.label}</a>` : row.label}</td>
              ${metrics.map((m, i) => html`<td class="numeric">
                ${formatValue(m.kind, row.values[m.id], data.currency)}${i === 0 && row.share !== null
                  ? html` <span class="muted">(${Math.round(row.share * 100)}%)</span><span class="share" style="width:${Math.max(2, Math.round(row.share * 60))}px" aria-hidden="true"></span>`
                  : ""}
              </td>`)}
            </tr>`
          )}
        </tbody>
      </table>
      ${data.hasMore && !this._expanded
        ? html`<button class="more" @click=${this.#showMore} ?disabled=${this._state === "loading"}>Show more</button>`
        : ""}
    `;
  }

  render() {
    if (!this.report) return "";
    const r = this.report;
    return html`<section class="report" aria-label=${r.name}>
      <h4>${r.name}</h4>
      <p class="about muted">
        ${r.description ?? ""}
        ${r.name !== r.originalName ? html` <span class="original">(In Matomo: ${r.originalName})</span>` : ""}
      </p>
      ${this.#renderBody()}
    </section>`;
  }
}

/**
 * One section's tab body (US-1313, US-1334): the summary line from its headline report, then its
 * reports grouped under their sub-headings. Parts the dashboard already shows for the section (traffic
 * sources, audience, …) go in the default slot, between the summary line and the reports.
 */
export class ContentIntelligenceReportSectionElement extends LitElement {
  static properties = {
    section: { attribute: false },
    query: { type: String },
    load: { attribute: false },
    _summary: { state: true },
  };

  declare section: ReportSectionJson;
  declare query: string;
  declare load: ApiFetch;
  declare _summary: string | null;

  static styles = [
    baseStyles,
    reportStyles,
    css`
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
    `,
  ];

  #request = 0;

  constructor() {
    super();
    this.query = "";
    this._summary = null;
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has("query") || changed.has("section")) this.#fetchSummary();
  }

  async #fetchSummary() {
    const headline = this.section ? headlineReport(this.section) : undefined;
    if (!headline || !this.load) return;
    const request = ++this.#request;
    this._summary = null;
    try {
      const res = await this.load(`/reports/report?id=${encodeURIComponent(headline.id)}&limit=10&compare=true&${this.query}`);
      if (!res.ok) return;
      const data = (await res.json()) as ReportDataJson;
      if (request === this.#request) this._summary = summaryLine(data);
    } catch {
      // No summary line: the reports below still show.
    }
  }

  render() {
    if (!this.section) return "";
    const groups = new Map<string, ReportInfoJson[]>();
    for (const r of this.section.reports) {
      const key = r.group ?? "";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(r);
    }
    return html`
      ${this._summary ? html`<p class="summary" role="status">${this._summary}</p>` : ""}
      <slot></slot>
      ${[...groups.entries()].map(
        ([group, reports]) => html`
          ${group && !(reports.length === 1 && reports[0].name === group) ? html`<h3>${group}</h3>` : ""}
          ${reports.map((r) => html`<content-intelligence-report-block .report=${r} .query=${this.query} .load=${this.load}></content-intelligence-report-block>`)}
        `
      )}
    `;
  }
}

/** The settings screen's JSON (ADR-017): every report of the site's catalogue and where its state comes from. */
export interface ReportSettingsJson {
  site: string;
  canEdit: boolean;
  sections: {
    id: string;
    name: string;
    visible: boolean;
    source: VisibilitySourceJson;
    reports: {
      id: string;
      name: string;
      originalName: string;
      group: string | null;
      description: string | null;
      visible: boolean;
      source: VisibilitySourceJson;
      hiddenByDefault: boolean;
      hiddenReason: string | null;
    }[];
  }[];
}

export type VisibilitySourceJson = "default" | "config" | "siteConfig" | "settings";

export const SOURCE_LABELS: Record<VisibilitySourceJson, string> = {
  default: "Default",
  config: "appsettings.json",
  siteConfig: "appsettings.json (this site)",
  settings: "Set here",
};

/**
 * The settings screen (US-1316, US-1317): for administrators, every section and report of the site's
 * Matomo with a switch, where its current state comes from, and Save / Reset to defaults. Only the
 * switches changed here are saved as overrides; the rest keep following appsettings.json and the defaults.
 */
export class ContentIntelligenceReportSettingsElement extends LitElement {
  static properties = {
    site: { type: String },
    load: { attribute: false },
    _settings: { state: true },
    _changes: { state: true },
    _state: { state: true },
    _message: { state: true },
  };

  declare site: string;
  declare load: ApiFetch;
  declare _settings: ReportSettingsJson | null;
  /** id → visible, changed on this screen since loading. */
  declare _changes: Record<string, boolean>;
  declare _state: "loading" | "loaded" | "saving" | "error";
  declare _message: string;

  static styles = [
    baseStyles,
    css`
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
    `,
  ];

  constructor() {
    super();
    this.site = "";
    this._settings = null;
    this._changes = {};
    this._state = "loading";
    this._message = "";
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has("site") || (changed.has("load") && !this._settings)) this.#fetch();
  }

  get #siteQuery() {
    return this.site ? `?site=${encodeURIComponent(this.site)}` : "";
  }

  async #fetch() {
    if (!this.load) return;
    this._state = "loading";
    this._changes = {};
    try {
      const res = await this.load(`/reports/settings${this.#siteQuery}`);
      if (!res.ok) throw await responseError(res);
      this._settings = (await res.json()) as ReportSettingsJson;
      this._state = "loaded";
    } catch (e) {
      this._message = e instanceof Error ? e.message : "Unknown error";
      this._state = "error";
    }
  }

  /** The overrides to save: every item already set here, plus the changes, minus changes back to the item's own default. */
  #overrides(): Record<string, boolean> {
    const overrides: Record<string, boolean> = {};
    for (const s of this._settings?.sections ?? []) {
      if (s.source === "settings") overrides[s.id] = s.visible;
      for (const r of s.reports) if (r.source === "settings") overrides[r.id] = r.visible;
    }
    return { ...overrides, ...this._changes };
  }

  async #save() {
    this._state = "saving";
    try {
      const res = await this.load(`/reports/settings${this.#siteQuery}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overrides: this.#overrides() }),
      });
      if (!res.ok) throw new Error(res.status === 403 ? "Only administrators can change these settings" : `HTTP ${res.status}`);
      this._settings = (await res.json()) as ReportSettingsJson;
      this._changes = {};
      this._message = "Saved. The tabs show the new settings.";
      this._state = "loaded";
      this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: true, composed: true }));
    } catch (e) {
      this._message = e instanceof Error ? e.message : "Unknown error";
      this._state = "loaded";
    }
  }

  async #reset() {
    this._state = "saving";
    try {
      const res = await this.load(`/reports/settings${this.#siteQuery}`, { method: "DELETE" });
      if (!res.ok) throw new Error(res.status === 403 ? "Only administrators can change these settings" : `HTTP ${res.status}`);
      this._settings = (await res.json()) as ReportSettingsJson;
      this._changes = {};
      this._message = "Back to the defaults from appsettings.json and the built-in settings.";
      this._state = "loaded";
      this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: true, composed: true }));
    } catch (e) {
      this._message = e instanceof Error ? e.message : "Unknown error";
      this._state = "loaded";
    }
  }

  #toggle(id: string, visible: boolean) {
    this._changes = { ...this._changes, [id]: visible };
    this._message = "";
  }

  #isOn(id: string, saved: boolean) {
    return id in this._changes ? this._changes[id] : saved;
  }

  #hiddenNote(reason: string | null) {
    return reason === "technical"
      ? "Starts hidden: technical detail most editors don't need."
      : reason === "summarised"
      ? "Starts hidden: the tab already shows a summary of it."
      : "";
  }

  render() {
    if (this._state === "error") return html`<p class="error">Could not load the settings: ${this._message}</p>`;
    if (!this._settings) return html`<p class="muted">Loading settings&hellip;</p>`;
    const settings = this._settings;
    const available = new Set(settings.sections.map((s) => s.id));
    const missing = KNOWN_SECTIONS.filter((s) => !available.has(s.id));
    const dirty = Object.keys(this._changes).length > 0;
    const busy = this._state === "saving";
    return html`
      <p class="intro">
        Choose which sections and reports editors see for this site. The settings apply to everyone.
        ${settings.canEdit ? "" : html`<strong>Only administrators can change them.</strong>`}
        Defaults come from the site's appsettings.json (<code>ContentIntelligence:Reports</code>) and the built-in choice;
        what you set here overrides them.
      </p>
      ${missing.length
        ? html`<p class="muted missing">Not available in this site's Matomo: ${missing.map((s) => s.name).join(", ")}. They appear when the Matomo plugin is active.</p>`
        : ""}
      <div class="actions">
        <button @click=${this.#save} ?disabled=${!settings.canEdit || !dirty || busy}>Save</button>
        <button @click=${this.#reset} ?disabled=${!settings.canEdit || busy}>Reset to defaults</button>
        <span role="status" class="muted">${this._message}</span>
      </div>
      ${settings.sections.map((s) => {
        const sectionOn = this.#isOn(s.id, s.visible);
        let group: string | null | undefined;
        return html`<fieldset>
          <legend>${s.name}</legend>
          <label class="row section-row">
            <input type="checkbox" .checked=${sectionOn} ?disabled=${!settings.canEdit || busy}
              @change=${(e: Event) => this.#toggle(s.id, (e.target as HTMLInputElement).checked)} />
            <span class=${s.id in this._changes ? "changed" : ""}>Show the ${s.name} tab</span>
            <span class="source muted">${SOURCE_LABELS[s.source]}</span>
          </label>
          ${s.reports.map((r) => {
            const header = r.group !== group ? html`<div class="group">${r.group ?? ""}</div>` : "";
            group = r.group;
            const note = this.#hiddenNote(r.hiddenReason);
            return html`${header}<label class="row">
              <input type="checkbox" .checked=${this.#isOn(r.id, r.visible)} ?disabled=${!settings.canEdit || busy || !sectionOn}
                @change=${(e: Event) => this.#toggle(r.id, (e.target as HTMLInputElement).checked)} />
              <span class=${r.id in this._changes ? "changed" : ""} title=${`Id for configuration: ${r.id}`}>${r.name}${r.name !== r.originalName ? html` <span class="muted">(${r.originalName})</span>` : ""}</span>
              <span class="source muted">${SOURCE_LABELS[r.source]}</span>
              ${note ? html`<span class="note muted">${note}</span>` : ""}
            </label>`;
          })}
        </fieldset>`;
      })}
    `;
  }
}
