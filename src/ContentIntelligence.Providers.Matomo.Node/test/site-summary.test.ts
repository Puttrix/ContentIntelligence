// Ports of MatomoAnalyticsProviderTests (.NET) for periods, comparison windows and the site
// summary (US-1183), against the same Matomo responses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MatomoAnalyticsProvider, MatomoApiError, MatomoTimeLimitError, TIME_LIMIT_MESSAGE, type AnalyticsPeriod } from "../src/index.js";
import { FakeMatomo, fixture, lateEvening, options } from "./fake-matomo.js";

const stockholmSite = fixture("SitesManager.getSiteFromId/stockholm.json");
const summaryRow = fixture("VisitsSummary.get/small.json");

const provider = (matomo: FakeMatomo, now = lateEvening) =>
  new MatomoAnalyticsProvider(options, { fetch: matomo.fetch, now, retryBaseMs: 0 });

for (const [period, period_, date] of [
  ["Today", "day", "2026-10-29"],
  ["Yesterday", "day", "2026-11-03"],
  ["Last7Days", "range", "2026-10-22,2026-10-28"],
  ["Last30Days", "range", "2026-09-06,2026-10-05"],
  ["ThisMonth", "range", "2026-10-01,2026-10-05"],
  ["LastWeek", "week", "2026-10-22"], // the week of 19-25 Oct
  ["LastMonth", "month", "2026-09-01"],
] as const) {
  test(`previous window for ${period} uses dates in the site's time zone`, async () => {
    const matomo = new FakeMatomo([stockholmSite, summaryRow]);

    const summary = await provider(matomo).getSiteSummary(period, "Previous");

    assert.equal(summary.visits, 8);
    assert.equal(matomo.requests[0].body.get("method"), "SitesManager.getSiteFromId");
    assert.equal(matomo.requests[1].body.get("method"), "VisitsSummary.get");
    assert.equal(matomo.requests[1].body.get("period"), period_);
    assert.equal(matomo.requests[1].body.get("date"), date);
  });
}

test("the site's time zone is asked for once", async () => {
  const matomo = new FakeMatomo([stockholmSite, summaryRow]);
  const p = provider(matomo);

  await p.getSiteSummary("Last7Days", "Previous");
  await p.getSiteSummary("Today", "Previous");

  assert.equal(matomo.bodies("SitesManager.getSiteFromId").length, 1);
  assert.equal(matomo.requests[2].body.get("date"), "2026-10-29");
});

test("the current window needs no time zone", async () => {
  const matomo = new FakeMatomo([summaryRow]);

  await provider(matomo).getSiteSummary("Last7Days");

  assert.equal(matomo.requests.length, 1);
  assert.equal(matomo.requests[0].body.get("period"), "range");
  assert.equal(matomo.requests[0].body.get("date"), "previous7");
});

for (const [period, period_, date] of [
  ["Today", "day", "today"],
  ["Yesterday", "day", "yesterday"],
  ["Last7Days", "range", "previous7"],
  ["Last30Days", "range", "previous30"],
  ["ThisMonth", "month", "today"],
] as [AnalyticsPeriod, string, string][]) {
  test(`${period} maps to Matomo period=${period_}, date=${date}`, async () => {
    const matomo = new FakeMatomo([fixture("VisitsSummary.get/minimal.json")]);

    await provider(matomo).getSiteSummary(period);

    assert.equal(matomo.requests[0].body.get("period"), period_);
    assert.equal(matomo.requests[0].body.get("date"), date);
  });
}

for (const [period, period_, date] of [
  ["LastWeek", "week", "2026-10-29"], // the week of 26 Oct-1 Nov
  ["LastMonth", "month", "2026-10-01"],
] as [AnalyticsPeriod, string, string][]) {
  test(`${period} is Matomo's period=${period_} for a date in the site's time zone (US-1381)`, async () => {
    const matomo = new FakeMatomo([stockholmSite, summaryRow]);

    await provider(matomo).getSiteSummary(period);

    assert.equal(matomo.requests[0].body.get("method"), "SitesManager.getSiteFromId");
    assert.equal(matomo.requests[1].body.get("period"), period_);
    assert.equal(matomo.requests[1].body.get("date"), date);
  });
}

test("site summary returns all engagement fields", async () => {
  const matomo = new FakeMatomo([fixture("VisitsSummary.get/all-engagement-fields.json")]);

  assert.deepEqual(await provider(matomo).getSiteSummary("Today"), {
    visits: 200,
    pageViews: 500,
    uniqueVisitors: 100,
    bounceRate: 25, // 50/200 * 100
    avgTimeOnSiteSeconds: 180,
    goalsConverted: 10,
  });
});

test("bounce rate is computed from bounce count and visits", async () => {
  const matomo = new FakeMatomo([fixture("VisitsSummary.get/bounces.json")]);

  assert.equal((await provider(matomo).getSiteSummary("Today")).bounceRate, 30); // 300/1000 * 100
});

test("bounce rate rounds a midpoint to even, as .NET's Math.Round does", async () => {
  const matomo = new FakeMatomo([fixture("VisitsSummary.get/bounce-rate-midpoint.json")]);

  assert.equal((await provider(matomo).getSiteSummary("Today")).bounceRate, 6.2); // 1/16 * 100 = 6.25
});

test("bounce rate is zero when there were no visits", async () => {
  const matomo = new FakeMatomo([fixture("VisitsSummary.get/no-visits.json")]);

  assert.equal((await provider(matomo).getSiteSummary("Today")).bounceRate, 0);
});

for (const [file, expected] of [
  ["VisitsSummary.get/range-without-unique-visitors.json", null], // range: Matomo leaves it out
  ["VisitsSummary.get/zero-unique-visitors.json", 0], // a real zero
] as const) {
  test(`unique visitors are ${expected} for ${file}`, async () => {
    const matomo = new FakeMatomo([fixture(file)]);

    assert.equal((await provider(matomo).getSiteSummary("Last7Days")).uniqueVisitors, expected);
  });
}

test("a Matomo error payload throws MatomoApiError", async () => {
  const matomo = new FakeMatomo([fixture("errors/invalid-token.json")]);

  await assert.rejects(provider(matomo).getSiteSummary("Today"), MatomoApiError);
});

test("the token is sent in the body, not the URL", async () => {
  const matomo = new FakeMatomo([summaryRow]);

  await provider(matomo).getSiteSummary("Today");

  assert.equal(matomo.requests[0].url, "https://matomo.example.test/index.php");
  assert.equal(matomo.requests[0].body.get("token_auth"), "test-token");
  assert.equal(matomo.requests[0].body.get("idSite"), "1");
  assert.equal(matomo.requests[0].body.get("format"), "JSON");
});

test("transient failures are retried, then succeed", async () => {
  const matomo = new FakeMatomo([{ status: 503 }, new TypeError("fetch failed"), summaryRow]);

  assert.equal((await provider(matomo).getSiteSummary("Today")).visits, 8);
  assert.equal(matomo.requests.length, 3);
});

test("a failure that persists gives up after 3 retries", async () => {
  const matomo = new FakeMatomo([{ status: 503 }]);

  await assert.rejects(provider(matomo).getSiteSummary("Today"), /HTTP 503/);
  assert.equal(matomo.requests.length, 4);
});

test("a client error is not retried", async () => {
  const matomo = new FakeMatomo([{ status: 403 }]);

  await assert.rejects(provider(matomo).getSiteSummary("Today"), /HTTP 403/);
  assert.equal(matomo.requests.length, 1);
});

// US-1382: what PHP sends when Matomo passes its time limit (seen on the Demo Matomo).
const timeLimitPage = "<html><body><h1>Matomo encountered an error</h1><p>Maximum execution time of 30 seconds exceeded</p></body></html>";

for (const status of [500, 200]) {
  test(`Matomo's time limit (HTTP ${status}) is a time-limit error and isn't retried`, async (t) => {
    t.mock.method(console, "warn", () => {});
    const matomo = new FakeMatomo([{ status, body: timeLimitPage }]);

    await assert.rejects(provider(matomo).getTopPages("Today", 5), (e: unknown) => e instanceof MatomoTimeLimitError && (e as Error).message === TIME_LIMIT_MESSAGE);
    assert.equal(matomo.requests.length, 1);
  });
}

test("other server errors are still retried", async () => {
  const matomo = new FakeMatomo([{ status: 500, body: "<html>Internal error</html>" }, "[]"]);

  assert.deepEqual(await provider(matomo).getTopPages("Today", 5), []);
  assert.equal(matomo.requests.length, 2);
});
