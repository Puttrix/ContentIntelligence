import type { AnalyticsPeriod } from "./models.js";

/** A calendar date with no time zone, like .NET's DateOnly. */
export interface PlainDate {
  year: number;
  month: number; // 1-12
  day: number;
}

/** The site's wall-clock time: a date and an hour (US-1148: today's hourly series stops at this hour). */
export interface SiteNow extends PlainDate {
  hour: number;
}

/** A Matomo time zone: an IANA id, or one of Matomo's fixed offsets ("UTC+2", "UTC-3.5"). */
export type SiteZone = { kind: "iana"; id: string } | { kind: "offset"; minutes: number };

const UTC: SiteZone = { kind: "offset", minutes: 0 };

/** IANA ids, or Matomo's fixed offsets ("UTC", "UTC+2", "UTC-3.5"); UTC when unknown. */
export function parseZone(id: string | null | undefined): SiteZone {
  if (!id || !id.trim() || id === "UTC") return UTC;
  if (id.startsWith("UTC")) {
    const hours = Number(id.slice(3));
    if (id.length > 3 && Number.isFinite(hours)) return { kind: "offset", minutes: Math.round(hours * 60) };
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: id });
    return { kind: "iana", id };
  } catch {
    return UTC;
  }
}

/** The wall-clock date and hour at `instant` in `zone`. */
export function wallClock(instant: Date, zone: SiteZone): SiteNow {
  if (zone.kind === "offset") {
    const shifted = new Date(instant.getTime() + zone.minutes * 60_000);
    return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate(), hour: shifted.getUTCHours() };
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone.id,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(instant)
      .map((p) => [p.type, p.value])
  );
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour) };
}

/**
 * "Today" as the Matomo site sees it (US-1145). Matomo's magic dates ("today", "previous7") are
 * evaluated in the site's time zone, so the explicit dates for earlier windows must be too.
 * One clock per provider: the time zone is asked for once.
 */
export class SiteClock {
  #zone: Promise<SiteZone> | undefined;

  /** `fetchZone` reads the site's time zone from Matomo; `now` is the current instant (tests fix it). */
  constructor(
    private readonly fetchZone: () => Promise<string | null | undefined>,
    private readonly now: () => Date = () => new Date()
  ) {}

  async nowAsync(): Promise<SiteNow> {
    this.#zone ??= this.fetchZone().then(parseZone, (error) => {
      this.#zone = undefined; // a failed lookup is tried again next time
      throw error;
    });
    return wallClock(this.now(), await this.#zone);
  }

  async todayAsync(): Promise<PlainDate> {
    const { year, month, day } = await this.nowAsync();
    return { year, month, day };
  }
}

export function addDays(date: PlainDate, days: number): PlainDate {
  const d = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function compareDates(a: PlainDate, b: PlainDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

export function formatDate(date: PlainDate): string {
  return `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

const range = (from: PlainDate, to: PlainDate) => ({ period: "range", date: `${formatDate(from)},${formatDate(to)}` });

/** 1st..today of this month vs 1st..same day of last month (shorter months stop at their end). */
function sameDaysLastMonth(today: PlainDate) {
  const start = today.month === 1 ? { year: today.year - 1, month: 12, day: 1 } : { year: today.year, month: today.month - 1, day: 1 };
  const end = { ...start, day: Math.min(today.day, daysInMonth(start.year, start.month)) };
  return range(start, end);
}

const firstOfMonth = (day: PlainDate): PlainDate => ({ ...day, day: 1 });

/** The 1st of the month `months` before (or after, when positive) `day`'s month. */
function addMonths(day: PlainDate, months: number): PlainDate {
  const index = day.year * 12 + (day.month - 1) + months;
  return { year: Math.floor(index / 12), month: (index % 12) + 1, day: 1 };
}

/** Matomo's weeks run Monday to Sunday. */
function mondayOf(day: PlainDate): PlainDate {
  const weekday = new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/**
 * Matomo's period/date for Last week and Last month (US-1381), given the site's today: a day in the
 * week or month before. Not Matomo's "lastMonth", which is today minus a month with PHP's strtotime
 * and lands in this month on the 29th-31st (31 March - 1 month = 3 March).
 */
export function calendarWindow(period: "LastWeek" | "LastMonth", today: PlainDate): { period: string; date: string } {
  return period === "LastWeek"
    ? { period: "week", date: formatDate(addDays(today, -7)) }
    : { period: "month", date: formatDate(addMonths(today, -1)) };
}

export const isCalendar = (period: AnalyticsPeriod): period is "LastWeek" | "LastMonth" => period === "LastWeek" || period === "LastMonth";

/** Matomo's period/date for the window before `period`, given the site's today. */
export function previousWindow(period: AnalyticsPeriod, today: PlainDate): { period: string; date: string } {
  switch (period) {
    case "Today":
      return { period: "day", date: formatDate(addDays(today, -7)) };
    case "Yesterday":
      return { period: "day", date: formatDate(addDays(today, -2)) };
    case "Last7Days":
      return range(addDays(today, -14), addDays(today, -8));
    case "Last30Days":
      return range(addDays(today, -60), addDays(today, -31));
    case "ThisMonth":
      return sameDaysLastMonth(today);
    case "LastWeek":
      return { period: "week", date: formatDate(addDays(today, -14)) };
    case "LastMonth":
      return { period: "month", date: formatDate(addMonths(today, -2)) };
  }
}

/**
 * The days a period covers (US-1148): Last 7/30 days end yesterday (US-1144), This month runs from
 * the 1st to today, Last week and Last month are the previous calendar week and month (US-1381).
 */
export function periodDays(period: AnalyticsPeriod, today: PlainDate): { from: PlainDate; to: PlainDate } {
  switch (period) {
    case "Today":
      return { from: today, to: today };
    case "Yesterday":
      return { from: addDays(today, -1), to: addDays(today, -1) };
    case "Last7Days":
      return { from: addDays(today, -7), to: addDays(today, -1) };
    case "Last30Days":
      return { from: addDays(today, -30), to: addDays(today, -1) };
    case "ThisMonth":
      return { from: firstOfMonth(today), to: today };
    case "LastWeek":
      return { from: addDays(mondayOf(today), -7), to: addDays(mondayOf(today), -1) };
    case "LastMonth":
      return { from: addMonths(today, -1), to: addDays(firstOfMonth(today), -1) };
  }
}
