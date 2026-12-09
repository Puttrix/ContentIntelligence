import { LitElement, css, html } from "lit";
import { CHANNEL_LABELS, type Channel } from "./sources.js";

interface Step {
  label: string;
  count: number;
}

/** `{api-base}/page-flow` (US-1220): where a page's visitors came from and went next (Matomo Transitions). */
export type PageFlowResponse =
  | { hasData: false }
  | {
      hasData: true;
      pageViews: number;
      entries: number;
      exits: number;
      loops: number;
      previousPages: Step[];
      entrySources: { channel: Channel; visits: number }[];
      previousSiteSearches: Step[];
      followingPages: Step[];
      followingSiteSearches: Step[];
      outlinks: Step[];
      downloads: Step[];
    };

type Row = { kind: string; label: string; count: number };

/**
 * A page's flow (US-1220, PRD-v1 section 7 "Engagement"): where its visitors came from (other pages,
 * outside the site by channel, site searches) and where they went next (other pages, searches,
 * links, downloads, or away), most used first. Aggregates only. "Others" groups the rest of a kind.
 */
export class ContentIntelligencePageFlowElement extends LitElement {
  static properties = {
    flow: { attribute: false },
    loading: { type: Boolean },
  };

  declare flow: PageFlowResponse | null;
  declare loading: boolean;

  constructor() {
    super();
    this.flow = null;
    this.loading = false;
  }

  static styles = css`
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

  #table(cls: string, rows: Row[], empty: string) {
    if (rows.length === 0) return html`<p class="muted">${empty}</p>`;
    return html`
      <table class=${cls}>
        <tbody>
          ${rows.map(
            (r) => html`<tr>
              <td class="kind">${r.kind}</td>
              <td class="label">${r.label}</td>
              <td class="numeric">${r.count.toLocaleString()}</td>
            </tr>`
          )}
        </tbody>
      </table>
    `;
  }

  render() {
    const f = this.flow;
    if (!f) return html``;
    if (!f.hasData) return html`<p class="muted no-flow">No views of this page in this period, so there is no flow to show.</p>`;

    const page = (s: Step) => ({ kind: "Page", label: s.label === "Others" ? "Other pages" : s.label, count: s.count });
    const search = (s: Step) => ({ kind: "Site search", label: s.label === "Others" ? "Other searches" : s.label, count: s.count });
    const cameFrom: Row[] = [
      ...f.previousPages.map(page),
      ...f.entrySources.map((s) => ({ kind: "From outside", label: CHANNEL_LABELS[s.channel] ?? s.channel, count: s.visits })),
      ...f.previousSiteSearches.map(search),
    ].sort((a, b) => b.count - a.count);
    const wentNext: Row[] = [
      ...f.followingPages.map(page),
      ...f.followingSiteSearches.map(search),
      ...f.outlinks.map((s) => ({ kind: "Link", label: s.label === "Others" ? "Other links" : s.label, count: s.count })),
      ...f.downloads.map((s) => ({ kind: "Download", label: s.label === "Others" ? "Other downloads" : s.label, count: s.count })),
      ...(f.exits > 0 ? [{ kind: "Left", label: "Left the site", count: f.exits }] : []),
    ].sort((a, b) => b.count - a.count);

    return html`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="summary">
          <strong>${f.pageViews.toLocaleString()}</strong> ${f.pageViews === 1 ? "view" : "views"}:
          ${f.entries.toLocaleString()} started the visit here, ${f.exits.toLocaleString()} ended it here${f.loops > 0
            ? html`, ${f.loops.toLocaleString()} ${f.loops === 1 ? "reload" : "reloads"}`
            : ""}.
        </p>
        <div class="columns">
          <section>
            <h4>Came from</h4>
            ${this.#table("came-from", cameFrom, "Nothing recorded.")}
          </section>
          <section>
            <h4>Went next</h4>
            ${this.#table("went-next", wentNext, "Nothing recorded.")}
          </section>
        </div>
      </div>
    `;
  }
}
