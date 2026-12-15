// Ports of the .NET MatomoSiteClock tests (US-1183).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarWindow, parseZone, periodDays, previousWindow, type PlainDate } from "../src/index.js";
import { wallClock } from "../src/site-clock.js";

const date = (s: string): PlainDate => {
  const [year, month, day] = s.split("-").map(Number);
  return { year, month, day };
};

for (const [today, expected] of [
  ["2026-03-31", "2026-02-01,2026-02-28"],
  ["2026-03-15", "2026-02-01,2026-02-15"],
  ["2026-01-31", "2025-12-01,2025-12-31"],
]) {
  test(`This month on ${today} compares with ${expected}`, () => {
    assert.deepEqual(previousWindow("ThisMonth", date(today)), { period: "range", date: expected });
  });
}

for (const [id, minutes] of [
  ["UTC", 0],
  ["UTC+2", 120],
  ["UTC-3.5", -210],
  [null, 0],
  ["Not/AZone", 0],
] as const) {
  test(`Matomo time zone ${id} is understood`, () => {
    assert.deepEqual(parseZone(id), { kind: "offset", minutes });
  });
}

test("IANA zones follow daylight saving time", () => {
  const stockholm = parseZone("Europe/Stockholm");
  assert.deepEqual(stockholm, { kind: "iana", id: "Europe/Stockholm" });
  assert.deepEqual(wallClock(new Date("2026-07-01T22:30:00Z"), stockholm), { year: 2026, month: 7, day: 2, hour: 0 }); // UTC+2
  assert.deepEqual(wallClock(new Date("2026-11-04T23:30:00Z"), stockholm), { year: 2026, month: 11, day: 5, hour: 0 }); // UTC+1
});

test("fixed offsets shift the wall clock", () => {
  assert.deepEqual(wallClock(new Date("2026-11-04T23:30:00Z"), parseZone("UTC-3.5")), { year: 2026, month: 11, day: 4, hour: 20 });
});

test("period days: Last 7/30 days end yesterday; This month runs from the 1st", () => {
  const today = date("2026-11-05");
  assert.deepEqual(periodDays("Last7Days", today), { from: date("2026-10-29"), to: date("2026-11-04") });
  assert.deepEqual(periodDays("Last30Days", today), { from: date("2026-10-06"), to: date("2026-11-04") });
  assert.deepEqual(periodDays("ThisMonth", today), { from: date("2026-11-01"), to: today });
  assert.deepEqual(periodDays("Yesterday", today), { from: date("2026-11-04"), to: date("2026-11-04") });
});

for (const [today, period, current, previous, from, to] of [
  ["2027-01-05", "LastWeek", "2026-12-29", "2026-12-22", "2026-12-28", "2027-01-03"], // a week across new year
  ["2027-01-04", "LastWeek", "2026-12-28", "2026-12-21", "2026-12-28", "2027-01-03"], // on a Monday
  ["2027-01-10", "LastWeek", "2027-01-03", "2026-12-27", "2026-12-28", "2027-01-03"], // on a Sunday
  ["2027-01-05", "LastMonth", "2026-12-01", "2026-11-01", "2026-12-01", "2026-12-31"],
  ["2027-03-31", "LastMonth", "2027-02-01", "2027-01-01", "2027-02-01", "2027-02-28"], // not Matomo's "lastMonth" (3 March)
  ["2027-02-15", "LastMonth", "2027-01-01", "2026-12-01", "2027-01-01", "2027-01-31"],
] as const) {
  test(`${period} on ${today} is ${from}..${to}, compared with the one before (US-1381)`, () => {
    const kind = period === "LastWeek" ? "week" : "month";
    assert.deepEqual(calendarWindow(period, date(today)), { period: kind, date: current });
    assert.deepEqual(previousWindow(period, date(today)), { period: kind, date: previous });
    assert.deepEqual(periodDays(period, date(today)), { from: date(from), to: date(to) });
  });
}
