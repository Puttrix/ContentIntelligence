import { css, html, type TemplateResult } from "lit";

/** A page's status (US-1214, ADR-013), as `{api-base}/page` and `/attention` return it. */
export type StatusLevel = "healthy" | "watch" | "needsAttention" | "notEnoughData";

export interface PageStatus {
  level: StatusLevel;
  /** Most severe first; the first is the main reason. */
  reasons: { code: string; level: StatusLevel; text: string }[];
}

/** One page in `{api-base}/attention` (US-1215). */
export interface AttentionPage {
  url: string;
  visits: number;
  previousVisits: number | null;
  /** The page in the CMS editor; null when the CMS adapter can't resolve it. */
  editUrl: string | null;
  status: PageStatus;
}

export interface AttentionList {
  /** How many pages were judged (this period's and the earlier window's most visited). */
  covered: number;
  /** How many of those weren't judged: their day-by-day visits took too long (US-1484). */
  leftOut?: number;
  pages: AttentionPage[];
}

/** Icon and label for each level: never colour alone (the status colours are reserved for status). */
const LEVELS: Record<StatusLevel, { icon: string; label: string }> = {
  healthy: { icon: "✓", label: "Healthy" },
  watch: { icon: "●", label: "Watch" },
  needsAttention: { icon: "!", label: "Needs attention" },
  notEnoughData: { icon: "–", label: "Not enough data" },
};

export function renderStatusBadge(level: StatusLevel): TemplateResult {
  const { icon, label } = LEVELS[level];
  return html`<span class="status-badge ${level}" data-level=${level}><span class="status-icon" aria-hidden="true">${icon}</span>${label}</span>`;
}

export const statusStyles = css`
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
`;
