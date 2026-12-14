import { LitElement, css, html, svg, type PropertyValues } from "lit";

/** `{api-base}/visits-over-time` (US-1148). `start` is the site's wall-clock time, "YYYY-MM-DDTHH:mm", no offset. */
export interface VisitsOverTime {
  interval: "hour" | "day";
  points: { start: string; visits: number; pageViews: number }[];
}

/**
 * Line colours: the dataviz palette's first two categorical slots (validated for CVD and contrast).
 * Page views are drawn first: they are never below visits, and on quiet pages often equal them.
 */
const SERIES = [
  { key: "visits", label: "Visits", color: "var(--ci-series-1, #2a78d6)" },
  { key: "pageViews", label: "Page views", color: "var(--ci-series-2, #eb6834)" },
] as const;

const HEIGHT = 220;
const MARGIN = { top: 12, right: 56, bottom: 28, left: 48 };
const MIN_LABEL_GAP = 14;

/** Wall-clock parts of "YYYY-MM-DDTHH:mm" without the browser's time zone shifting them. */
function toDate(start: string): Date {
  const [y, m, d, h, min] = start.split(/[-T:]/).map(Number);
  return new Date(y, m - 1, d, h, min);
}

function pointLabel(start: string, interval: VisitsOverTime["interval"]): string {
  const date = toDate(start);
  return interval === "hour"
    ? `${String(date.getHours()).padStart(2, "0")}:00`
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/**
 * Clean axis maximum and step: 1, 2 or 5 x 10^n, about four steps. Counts are whole numbers, so
 * the step is at least 1 (US-1357): a quiet page with 1 visit gets 0 and 1, not 0.5.
 */
function niceScale(max: number): { top: number; step: number } {
  if (max <= 0) return { top: 4, step: 1 };
  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((f) => f * magnitude).find((s) => s >= rough)!);
  return { top: Math.ceil(max / step) * step, step };
}

function tickLabel(value: number, top: number): string {
  return top >= 10_000 && value > 0 ? `${Math.round(value / 1000)}K` : value.toLocaleString();
}

/**
 * Visits and page views over time (US-1148): one shared count axis, a crosshair readout on
 * hover or arrow keys, and the figures as a table for screen readers and exact values.
 * Keeps showing the previous series, dimmed, while `loading`.
 */
export class ContentIntelligenceVisitsChartElement extends LitElement {
  static properties = {
    series: { attribute: false },
    loading: { type: Boolean },
    _width: { state: true },
    _active: { state: true },
  };

  declare series: VisitsOverTime | null;
  declare loading: boolean;
  declare _width: number;
  declare _active: number | null;

  #resize = new ResizeObserver(([entry]) => (this._width = Math.round(entry.contentRect.width)));

  constructor() {
    super();
    this.series = null;
    this.loading = false;
    this._width = 0;
    this._active = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#resize.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#resize.disconnect();
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has("series")) this._active = null;
  }

  static styles = css`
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

  #x(index: number, count: number, plotWidth: number): number {
    return MARGIN.left + (count === 1 ? plotWidth / 2 : (index / (count - 1)) * plotWidth);
  }

  #onPointer(e: PointerEvent, count: number, plotWidth: number) {
    const left = (e.currentTarget as SVGElement).getBoundingClientRect().left;
    const fraction = count === 1 ? 0 : (e.clientX - left - MARGIN.left) / plotWidth;
    this._active = Math.max(0, Math.min(count - 1, Math.round(fraction * (count - 1))));
  }

  #onKey(e: KeyboardEvent, count: number) {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
    if (e.key === "Home") this._active = 0;
    else if (e.key === "End") this._active = count - 1;
    else if (e.key in moves) this._active = Math.max(0, Math.min(count - 1, (this._active ?? -moves[e.key]) + moves[e.key]));
    else if (e.key === "Escape") this._active = null;
    else return;
    e.preventDefault();
  }

  render() {
    const series = this.series;
    if (!series) return html``;
    const points = series.points;
    if (points.every((p) => p.visits === 0 && p.pageViews === 0))
      return html`<p class="muted no-visits">No visits in this period.</p>`;

    const width = Math.max(this._width, 280);
    const plotWidth = width - MARGIN.left - MARGIN.right;
    const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
    const { top, step } = niceScale(Math.max(...points.map((p) => Math.max(p.visits, p.pageViews))));
    const y = (value: number) => MARGIN.top + plotHeight - (value / top) * plotHeight;
    const x = (i: number) => this.#x(i, points.length, plotWidth);

    const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
    const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotWidth / 64))));
    const xLabels = points.map((p, i) => ({ i, text: pointLabel(p.start, series.interval) }))
      .filter(({ i }) => i % labelEvery === 0);

    // Values at the line ends, unless the two would overlap (the legend and tooltip carry them then).
    const last = points[points.length - 1];
    const ends = SERIES.map((s) => ({ ...s, value: last[s.key], y: y(last[s.key]) }));
    const showEnds = Math.abs(ends[0].y - ends[1].y) >= MIN_LABEL_GAP;

    const active = this._active;
    const unit = series.interval === "hour" ? "hour" : "day";
    const total = (key: "visits" | "pageViews") => points.reduce((sum, p) => sum + p[key], 0).toLocaleString();
    const summary = `Visits and page views per ${unit}, ${pointLabel(points[0].start, series.interval)} to ${pointLabel(last.start, series.interval)}: ${total("visits")} visits and ${total("pageViews")} page views in total. Use the arrow keys to read each ${unit}.`;
    const tooltipLeft = active === null ? 0 : Math.min(Math.max(x(active) + 12, 0), width - 150);

    return html`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <div class="legend">
          ${SERIES.map((s) => html`<span><span class="key" style="background:${s.color}"></span>${s.label}</span>`)}
        </div>
        <svg width=${width} height=${HEIGHT} role="img" tabindex="0" aria-label=${summary}
          @pointermove=${(e: PointerEvent) => this.#onPointer(e, points.length, plotWidth)}
          @pointerleave=${() => (this._active = null)}
          @keydown=${(e: KeyboardEvent) => this.#onKey(e, points.length)}
          @blur=${() => (this._active = null)}>
          ${ticks.map((t) => svg`
            <line class="grid" x1=${MARGIN.left} x2=${MARGIN.left + plotWidth} y1=${y(t)} y2=${y(t)}></line>
            <text class="axis-text" x=${MARGIN.left - 8} y=${y(t)} text-anchor="end" dominant-baseline="middle">${tickLabel(t, top)}</text>
          `)}
          ${xLabels.map(({ i, text }) => svg`
            <text class="axis-text x-label" x=${x(i)} y=${HEIGHT - 8} text-anchor="middle">${text}</text>
          `)}
          ${[...SERIES].reverse().map((s) => svg`
            <polyline class="line line-${s.key}" fill="none" stroke=${s.color} stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round"
              points=${points.map((p, i) => `${x(i)},${y(p[s.key])}`).join(" ")}></polyline>
          `)}
          ${showEnds ? ends.map((e) => svg`
            <text class="end-label" x=${x(points.length - 1) + 8} y=${e.y} dominant-baseline="middle">${e.value.toLocaleString()}</text>
          `) : ""}
          ${active === null ? "" : svg`
            <line class="crosshair" x1=${x(active)} x2=${x(active)} y1=${MARGIN.top} y2=${MARGIN.top + plotHeight}></line>
            ${SERIES.map((s) => svg`<circle class="dot" cx=${x(active)} cy=${y(points[active][s.key])} r="4" fill=${s.color}></circle>`)}
          `}
          <rect x=${MARGIN.left - 8} y="0" width=${plotWidth + 16} height=${HEIGHT} fill="transparent"></rect>
        </svg>
        ${active === null ? "" : html`
          <div class="tooltip" style="left:${tooltipLeft}px; top:${MARGIN.top + 24}px" role="status">
            <div>${pointLabel(points[active].start, series.interval)}</div>
            ${SERIES.map((s) => html`
              <div><span class="key" style="background:${s.color}"></span><strong>${points[active][s.key].toLocaleString()}</strong> ${s.label}</div>
            `)}
          </div>
        `}
      </div>
      <details>
        <summary>Show figures</summary>
        <table>
          <thead><tr><th>${series.interval === "hour" ? "Hour" : "Day"}</th>${SERIES.map((s) => html`<th>${s.label}</th>`)}</tr></thead>
          <tbody>
            ${points.map((p) => html`<tr><td>${pointLabel(p.start, series.interval)}</td>${SERIES.map((s) => html`<td>${p[s.key].toLocaleString()}</td>`)}</tr>`)}
          </tbody>
        </table>
      </details>
    `;
  }
}
