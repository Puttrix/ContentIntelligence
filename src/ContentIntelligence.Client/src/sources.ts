import { LitElement, css, html } from "lit";

export type Channel = "search" | "direct" | "websites" | "social" | "aiassistants" | "campaigns" | "other";

/** `{api-base}/sources` (US-1151). `share` is the channel's % of `totalVisits`. */
export interface TrafficSources {
  totalVisits: number;
  channels: { channel: Channel; visits: number; share: number }[];
  websites: { name: string; visits: number }[];
  campaigns: { name: string; visits: number }[];
  /** Top AI assistants (US-1216); absent from APIs that don't report them yet. */
  aiAssistants?: { name: string; visits: number }[];
  /** false when the analytics tool can't report AI assistants (Matomo before 5.5): unknown, not zero. */
  aiAssistantsAvailable?: boolean;
}

export const CHANNEL_LABELS: Record<Channel, string> = {
  search: "Search engines",
  direct: "Direct",
  websites: "Websites",
  social: "Social networks",
  aiassistants: "AI assistants",
  campaigns: "Campaigns",
  other: "Other",
};

/**
 * Where visits came from (US-1151): one bar per channel, most visits first, labelled with its
 * share and count (one series, so one colour and no legend), then the top referring websites,
 * campaigns and AI assistants (US-1216; a note instead of zeros when Matomo can't report them). For a page (`entry-page`), these are the visits that started on it.
 * Keeps showing the previous figures, dimmed, while `loading`.
 */
export class ContentIntelligenceSourcesElement extends LitElement {
  static properties = {
    sources: { attribute: false },
    loading: { type: Boolean },
    entryPage: { type: Boolean, attribute: "entry-page" },
  };

  declare sources: TrafficSources | null;
  declare loading: boolean;
  declare entryPage: boolean;

  constructor() {
    super();
    this.sources = null;
    this.loading = false;
    this.entryPage = false;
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

  #list(title: string, cls: string, rows: TrafficSources["websites"], empty: string) {
    return html`
      <section class=${cls}>
        <h4>${title}</h4>
        ${rows.length === 0
          ? html`<p class="muted empty">${empty}</p>`
          : html`<ol>
              ${rows.map((r) => html`<li><span class="name">${r.name}</span><span class="visits">${r.visits.toLocaleString()}</span></li>`)}
            </ol>`}
      </section>
    `;
  }

  render() {
    const s = this.sources;
    if (!s) return html``;
    if (s.totalVisits === 0)
      return html`<p class="muted no-sources">${this.entryPage ? "No visits started on this page in this period." : "No visits in this period."}</p>`;

    // Most visits first; equal counts keep the API's order, so the order is stable between periods.
    const channels = [...s.channels].sort((a, b) => b.visits - a.visits);
    const max = Math.max(...channels.map((c) => c.visits));
    const visits = (n: number) => `${n.toLocaleString()} ${n === 1 ? "visit" : "visits"}`;

    return html`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">${this.entryPage ? `${visits(s.totalVisits)} started on this page.` : `${visits(s.totalVisits)} in total.`}</p>
        <ul class="channels" aria-label="Visits by channel">
          ${channels.map(
            (c) => html`
              <li class="channel" data-channel=${c.channel}>
                <span class="name">${CHANNEL_LABELS[c.channel]}</span>
                <span class="track" aria-hidden="true">
                  <span class="bar ${c.visits === 0 ? "zero" : ""}" style="display:block; width:${(c.visits / max) * 100}%"></span>
                </span>
                <span class="figure"><strong>${c.share.toFixed(1)}%</strong> <span class="count">(${c.visits.toLocaleString()})</span></span>
              </li>
            `
          )}
        </ul>
        <div class="lists">
          ${this.#list("Top websites", "websites", s.websites, "No visits from other websites in this period.")}
          ${this.#list("Campaigns", "campaigns", s.campaigns, "No campaign visits in this period.")}
          ${s.aiAssistantsAvailable === false
            ? html`<section class="ai-assistants"><h4>AI assistants</h4>
                <p class="muted empty ai-unavailable">Not reported by this Matomo (AI assistants need Matomo 5.5 or later).</p></section>`
            : s.aiAssistants
            ? this.#list("AI assistants", "ai-assistants", s.aiAssistants, "No visits from AI assistants in this period.")
            : ""}
        </div>
      </div>
    `;
  }
}
