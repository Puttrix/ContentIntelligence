import { LitElement, css, html } from "lit";
import { trendBadge } from "./shared.js";

/** `{api-base}/goals` (US-1217): the site's goal conversions, or those of the visits that viewed one page. */
export interface GoalsResponse {
  /** false when no goals are set up in Matomo (a shop's orders may still be listed). */
  configured: boolean;
  conversions: number;
  conversionRate: number;
  revenue: number;
  goals: { id: string; name: string; conversions: number; conversionRate: number; revenue: number; previousConversions: number | null }[];
  previous: { conversions: number; conversionRate: number; revenue: number } | null;
}

const SET_UP_GOALS = "Set them up in Matomo under Goals → Manage goals to see their conversions here.";

const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Goal conversions (US-1217, PRD-v1 section 7 "Goals"): the totals with their trend, and one row per
 * goal, most conversions first, each with its change against the earlier window. A site without goals
 * gets a hint where to set them up, not zeros. For a page (`page`), these are the conversions in the
 * visits that viewed it, which the element says. Keeps the previous figures, dimmed, while `loading`.
 */
export class ContentIntelligenceGoalsElement extends LitElement {
  static properties = {
    goals: { attribute: false },
    loading: { type: Boolean },
    page: { type: Boolean },
  };

  declare goals: GoalsResponse | null;
  declare loading: boolean;
  declare page: boolean;

  constructor() {
    super();
    this.goals = null;
    this.loading = false;
    this.page = false;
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

  render() {
    const g = this.goals;
    if (!g) return html``;
    if (!g.configured && g.goals.length === 0)
      return html`<p class="muted no-goals">No goals are set up in Matomo for this site. ${SET_UP_GOALS}</p>`;

    const withRevenue = g.goals.some((x) => x.revenue > 0);
    const totalTrend = trendBadge({ label: "", value: g.conversions, previous: g.previous?.conversions, kind: "count" });
    return html`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        ${this.page
          ? html`<p class="muted attribution">Conversions in visits that viewed this page: a conversion counts for every page its visit viewed.</p>`
          : ""}
        ${this.page && g.conversions === 0
          ? html`<p class="muted no-conversions">No conversions in visits that viewed this page in this period.</p>`
          : html`
              <p class="summary">
                <strong>${g.conversions.toLocaleString()}</strong> ${g.conversions === 1 ? "conversion" : "conversions"}${totalTrend}
                <span class="muted">&middot; ${g.conversionRate.toFixed(2)}% conversion rate${g.revenue > 0 ? html` &middot; ${money(g.revenue)} revenue` : ""}</span>
              </p>
              <table class="goals">
                <thead>
                  <tr>
                    <th>Goal</th>
                    <th class="numeric">Conversions</th>
                    <th class="numeric">Conversion rate</th>
                    ${withRevenue ? html`<th class="numeric">Revenue</th>` : ""}
                  </tr>
                </thead>
                <tbody>
                  ${g.goals.map(
                    (x) => html`
                      <tr data-goal=${x.id}>
                        <td class="name">${x.name}</td>
                        <td class="numeric">${x.conversions.toLocaleString()}${trendBadge({ label: "", value: x.conversions, previous: x.previousConversions, kind: "count" })}</td>
                        <td class="numeric">${x.conversionRate.toFixed(2)}%</td>
                        ${withRevenue ? html`<td class="numeric">${money(x.revenue)}</td>` : ""}
                      </tr>
                    `
                  )}
                </tbody>
              </table>
            `}
        ${!g.configured ? html`<p class="muted no-goals-hint">No other goals are set up in Matomo for this site. ${SET_UP_GOALS}</p>` : ""}
      </div>
    `;
  }
}
