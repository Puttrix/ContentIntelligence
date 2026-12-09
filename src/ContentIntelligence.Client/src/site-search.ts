import { LitElement, css, html } from "lit";
import { trendBadge } from "./shared.js";

interface Keyword {
  keyword: string;
  searches: number;
  /** Percent of the searches after which the visitor left the site. */
  exitRate: number;
}

/** `{api-base}/site-search` (US-1219): the site's internal search. */
export interface SiteSearchResponse {
  /** false: site search tracking is off in Matomo. */
  enabled: boolean;
  searches: number;
  keywords: Keyword[];
  noResultSearches: number;
  noResultKeywords: Keyword[];
  /** By page title; null: Matomo couldn't report them. */
  pagesAfterSearch: { title: string; visits: number }[] | null;
  previous: { searches: number; noResultSearches: number } | null;
}

export const TURN_ON_SITE_SEARCH =
  "Turn it on in Matomo under Administration → Websites → Manage: edit the site and enable Site search, with the query parameter your search page uses (for example q).";

/**
 * Internal site search (US-1219, PRD-v1 section 7 "Engagement"): the searches with their trend, the
 * top keywords, the keywords that found nothing as possible content gaps, and the pages opened after
 * a search. Site search tracking that is off gets a note where to turn it on, not zeros. Keeps the
 * previous figures, dimmed, while `loading`.
 */
export class ContentIntelligenceSiteSearchElement extends LitElement {
  static properties = {
    search: { attribute: false },
    loading: { type: Boolean },
  };

  declare search: SiteSearchResponse | null;
  declare loading: boolean;

  constructor() {
    super();
    this.search = null;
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

  #keywords(cls: string, rows: Keyword[]) {
    return html`
      <table class=${cls}>
        <thead>
          <tr>
            <th>Keyword</th>
            <th class="numeric">Searches</th>
            <th class="numeric" title="Searches after which the visitor left the site">Left the site</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(
            (k) => html`<tr>
              <td class="keyword">${k.keyword}</td>
              <td class="numeric">${k.searches.toLocaleString()}</td>
              <td class="numeric">${Math.round(k.exitRate)}%</td>
            </tr>`
          )}
        </tbody>
      </table>
    `;
  }

  render() {
    const s = this.search;
    if (!s) return html``;
    const frame = (content: unknown) =>
      html`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${content}</div>`;
    if (!s.enabled)
      return frame(html`<p class="muted search-off">Site search tracking is off in Matomo for this site. ${TURN_ON_SITE_SEARCH}</p>`);
    if (s.searches === 0) return frame(html`<p class="muted no-searches">No searches on the site in this period.</p>`);

    return frame(html`
      <p class="summary">
        <strong>${s.searches.toLocaleString()}</strong> ${s.searches === 1 ? "search" : "searches"}${trendBadge({ label: "", value: s.searches, previous: s.previous?.searches, kind: "count" })}
        <span class="muted no-result-total"
          >&middot; ${s.noResultSearches.toLocaleString()} found nothing${trendBadge({
            label: "",
            value: s.noResultSearches,
            previous: s.previous?.noResultSearches,
            kind: "count",
            lowerIsBetter: true,
          })}</span
        >
      </p>
      <div class="lists">
        <section>
          <h4>Top keywords</h4>
          <p class="muted">What visitors searched for most.</p>
          ${this.#keywords("keywords", s.keywords)}
        </section>
        <section>
          <h4>Searches that found nothing</h4>
          <p class="muted">Possible content gaps: visitors looked for these and got no results.</p>
          ${s.noResultKeywords.length > 0
            ? this.#keywords("no-results", s.noResultKeywords)
            : html`<p class="muted none-without-results">Every search found something in this period.</p>`}
        </section>
        <section>
          <h4>Pages opened after a search</h4>
          <p class="muted">Where searching visitors went next.</p>
          ${s.pagesAfterSearch === null
            ? html`<p class="muted pages-unavailable">Matomo couldn't report the pages opened after a search for this period.</p>`
            : s.pagesAfterSearch.length === 0
            ? html`<p class="muted">No pages were opened after a search in this period.</p>`
            : html`
                <table class="pages-after">
                  <thead>
                    <tr>
                      <th>Page title</th>
                      <th class="numeric">After a search</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${s.pagesAfterSearch.map(
                      (p) => html`<tr><td class="title">${p.title}</td><td class="numeric">${p.visits.toLocaleString()}</td></tr>`
                    )}
                  </tbody>
                </table>
              `}
        </section>
      </div>
    `);
  }
}
