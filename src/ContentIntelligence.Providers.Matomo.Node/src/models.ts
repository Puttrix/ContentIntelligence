// The Node counterparts of ContentIntelligence.Core's models (ADR-011). Names and meanings
// match the .NET records; property names are camelCase, as in the API's JSON.

/**
 * Dashboard date range presets (US-696). Last 7/30 days end yesterday (US-1144); Last week and
 * Last month are the previous calendar week (Monday-Sunday) and month (US-1381).
 */
export type AnalyticsPeriod = "Today" | "Yesterday" | "Last7Days" | "Last30Days" | "ThisMonth" | "LastWeek" | "LastMonth";

export const ANALYTICS_PERIODS: readonly AnalyticsPeriod[] = ["Today", "Yesterday", "Last7Days", "Last30Days", "ThisMonth", "LastWeek", "LastMonth"];

/**
 * Which window of a period to report (US-1145): the period itself, or the comparable window
 * before it (Yesterday: the day before; Last 7/30 days: the 7/30 days before those; This month:
 * the same days last month; Last week/month: the calendar week/month before; Today: the same weekday last week, as a full day).
 */
export type PeriodWindow = "Current" | "Previous";

export interface SiteSummary {
  visits: number;
  pageViews: number;
  /** null when Matomo has no figure for the period (US-1154): unknown, never zero. */
  uniqueVisitors: number | null;
  bounceRate: number;
  avgTimeOnSiteSeconds: number;
  goalsConverted: number;
}

/** One page's figures for the Insights panel (US-671), matched by URL path (ADR-009). Rates are percentages. */
export interface PageAnalytics {
  url: string;
  pageViews: number;
  visits: number;
  bounceRate: number;
  avgTimeOnPageSeconds: number;
  exitRate: number;
}

/** A row of the top pages table (US-697). */
export interface PageTrafficSummary {
  url: string;
  pageViews: number;
  /** null when Matomo has no figure (US-1154): per page, only single days have one. */
  uniqueVisitors: number | null;
  bounceRate: number;
}

/** How long each point of a VisitsOverTime covers. */
export type TimeInterval = "Hour" | "Day";

/** Visits and page views for one hour or day, starting at `start` in the site's own time zone (no offset). */
export interface VisitsPoint {
  start: { year: number; month: number; day: number; hour: number };
  visits: number;
  pageViews: number;
}

/**
 * Visits over time (US-1148): hourly for a single day of the whole site, daily otherwise. Every
 * hour/day of the period is present, in order, with zeros where there was no traffic; today's
 * series stops at the current hour/day.
 */
export interface VisitsOverTime {
  interval: TimeInterval;
  points: VisitsPoint[];
}

/** Where a visit came from (US-1151). "Other" holds any type Matomo adds later. */
export type TrafficChannel = "Search" | "Direct" | "Websites" | "Social" | "Campaigns" | "Other";

export const TRAFFIC_CHANNELS: readonly TrafficChannel[] = ["Search", "Direct", "Websites", "Social", "Campaigns", "Other"];

export interface ChannelVisits {
  channel: TrafficChannel;
  visits: number;
}

/** A referring website (its domain) or a campaign (its name), with the visits it brought. */
export interface ReferrerVisits {
  name: string;
  visits: number;
}

/**
 * Traffic sources (US-1151): visits per channel, and the top referring websites and campaigns,
 * most visits first. Every channel but Other is present (0 when it brought nothing); Other only
 * when it did. For a page, these are the visits that landed on it.
 */
export interface TrafficSources {
  channels: ChannelVisits[];
  topWebsites: ReferrerVisits[];
  topCampaigns: ReferrerVisits[];
}

export function emptyTrafficSources(): TrafficSources {
  return { channels: TRAFFIC_CHANNELS.filter((c) => c !== "Other").map((channel) => ({ channel, visits: 0 })), topWebsites: [], topCampaigns: [] };
}
