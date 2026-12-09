import { LitElement, css, html } from "lit";

interface Row {
  label: string;
  visits: number;
  /** Percent of all visits. */
  share: number;
}

/** `{api-base}/audience` (US-1221): visits by device and place, for the site or the visits that viewed one page. */
export interface AudienceResponse {
  /** 0: no visits in the period. */
  visits: number;
  deviceTypes: Row[];
  browsers: Row[];
  operatingSystems: Row[];
  countries: (Omit<Row, "label"> & { code: string; name: string })[];
  /** Empty when Matomo can't place visits in regions. */
  regions: Row[];
}

/**
 * Devices and locations (US-1221, PRD-v1 section 7 "Devices", "Geography"): device types, browsers,
 * operating systems, countries and regions, each as a short list of bars with the share of visits.
 * For a page (`page`) these are the visits that viewed it. Keeps the previous figures, dimmed, while
 * `loading`.
 */
export class ContentIntelligenceAudienceElement extends LitElement {
  static properties = {
    audience: { attribute: false },
    loading: { type: Boolean },
    page: { type: Boolean },
  };

  declare audience: AudienceResponse | null;
  declare loading: boolean;
  declare page: boolean;

  constructor() {
    super();
    this.audience = null;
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

  #list(title: string, cls: string, rows: { label: string; visits: number; share: number }[]) {
    if (rows.length === 0) return "";
    const max = Math.max(...rows.map((r) => r.visits));
    return html`
      <section class=${cls}>
        <h4>${title}</h4>
        <ul aria-label=${title}>
          ${rows.map(
            (r) => html`
              <li title="${r.visits.toLocaleString()} ${r.visits === 1 ? "visit" : "visits"}">
                <span class="name">${r.label}</span>
                <span class="track" aria-hidden="true"><span class="bar" style="width:${(r.visits / max) * 100}%"></span></span>
                <span class="figure">${r.share.toFixed(1)}%</span>
              </li>
            `
          )}
        </ul>
      </section>
    `;
  }

  render() {
    const a = this.audience;
    if (!a) return html``;
    if (a.visits === 0)
      return html`<p class="muted no-visits">${this.page ? "No visits viewed this page in this period." : "No visits in this period."}</p>`;

    return html`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">
          Share of ${a.visits.toLocaleString()} ${a.visits === 1 ? "visit" : "visits"}${this.page ? " that viewed this page" : ""}.
        </p>
        <div class="groups">
          <div class="devices">
            ${this.#list("Device type", "device-types", a.deviceTypes)}
            ${this.#list("Browser", "browsers", a.browsers)}
            ${this.#list("Operating system", "operating-systems", a.operatingSystems)}
          </div>
          <div class="locations">
            ${this.#list("Country", "countries", a.countries.map((c) => ({ label: c.name, visits: c.visits, share: c.share })))}
            ${this.#list("Region", "regions", a.regions)}
          </div>
        </div>
      </div>
    `;
  }
}
