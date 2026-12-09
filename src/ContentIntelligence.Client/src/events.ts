import { LitElement, css, html } from "lit";
import { trendBadge } from "./shared.js";

/** `{api-base}/events` (US-1218): the site's tracked events, or those sent from one page. */
export interface EventsResponse {
  /** 0: no events were recorded. */
  total: number;
  /** Categories set up as conversion-like (`ContentIntelligence:Events:HighlightCategories`). */
  highlightCategories: string[];
  highlightedEvents: number;
  /** The top categories and actions, plus highlighted ones below them. */
  events: {
    category: string;
    action: string;
    events: number;
    visits: number;
    value: number;
    highlighted: boolean;
    previousEvents: number | null;
  }[];
  names: { name: string; events: number }[];
  previous: { total: number; highlightedEvents: number } | null;
}

const TRACK_EVENTS =
  "Events come from Matomo event tracking, for example a form's submit sent as category Form, action Submit.";

/**
 * Tracked events (US-1218, PRD-v1 section 7 "Engagement"): the total with its trend, the highlighted
 * (conversion-like) categories' total when any are set up, the top categories and actions with their
 * change, and the top event names. No events gets a hint, not zeros. For a page (`page`) these are
 * the events sent from it. Keeps the previous figures, dimmed, while `loading`.
 */
export class ContentIntelligenceEventsElement extends LitElement {
  static properties = {
    events: { attribute: false },
    loading: { type: Boolean },
    page: { type: Boolean },
  };

  declare events: EventsResponse | null;
  declare loading: boolean;
  declare page: boolean;

  constructor() {
    super();
    this.events = null;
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

  render() {
    const e = this.events;
    if (!e) return html``;
    const frame = (content: unknown) =>
      html`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${content}</div>`;
    if (e.total === 0)
      return frame(
        this.page
          ? html`<p class="muted no-events">No events were sent from this page in this period.</p>`
          : html`<p class="muted no-events">No events were recorded in this period. ${TRACK_EVENTS}</p>`
      );

    const withValue = e.events.some((x) => x.value > 0);
    const highlights = e.highlightCategories;
    return frame(html`
      ${this.page ? html`<p class="muted attribution">Events sent from this page.</p>` : ""}
      <p class="summary">
        <strong>${e.total.toLocaleString()}</strong> ${e.total === 1 ? "event" : "events"}${trendBadge({ label: "", value: e.total, previous: e.previous?.total, kind: "count" })}
        ${highlights.length > 0
          ? html`<span class="highlighted-total"
              >&middot; <strong>${e.highlightedEvents.toLocaleString()}</strong> ${highlights.join(", ")}${trendBadge({
                label: "",
                value: e.highlightedEvents,
                previous: e.previous?.highlightedEvents,
                kind: "count",
              })}</span
            >`
          : ""}
      </p>
      <table class="events">
        <thead>
          <tr>
            <th>Category</th>
            <th>Action</th>
            <th class="numeric">Events</th>
            <th class="numeric">Visits</th>
            ${withValue ? html`<th class="numeric">Value</th>` : ""}
          </tr>
        </thead>
        <tbody>
          ${e.events.map(
            (x) => html`
              <tr class=${x.highlighted ? "highlighted" : ""} data-event=${`${x.category}/${x.action}`}>
                <td class="category">${x.category}${x.highlighted ? html`<span class="tag">conversion-like</span>` : ""}</td>
                <td class="action">${x.action}</td>
                <td class="numeric">${x.events.toLocaleString()}${trendBadge({ label: "", value: x.events, previous: x.previousEvents, kind: "count" })}</td>
                <td class="numeric">${x.visits.toLocaleString()}</td>
                ${withValue ? html`<td class="numeric">${x.value.toLocaleString()}</td>` : ""}
              </tr>
            `
          )}
        </tbody>
      </table>
      ${e.names.length > 0
        ? html`
            <h4>Top event names</h4>
            <table class="names">
              <thead>
                <tr>
                  <th>Name</th>
                  <th class="numeric">Events</th>
                </tr>
              </thead>
              <tbody>
                ${e.names.map((n) => html`<tr><td>${n.name}</td><td class="numeric">${n.events.toLocaleString()}</td></tr>`)}
              </tbody>
            </table>
          `
        : ""}
    `);
  }
}
