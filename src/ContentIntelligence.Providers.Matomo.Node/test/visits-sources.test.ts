// Ports of MatomoAnalyticsProviderTests (.NET) for visits over time, traffic sources and the
// live count (US-1185), against the same Matomo responses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyTrafficSources, escapeDataString, MatomoAnalyticsProvider, MatomoApiError, type AnalyticsPeriod } from "../src/index.js";
import { FakeMatomo, fixture, options } from "./fake-matomo.js";

const stockholmSite = fixture("SitesManager.getSiteFromId/stockholm.json");
// 08:56 UTC on Nov 5 is 09:56 in Stockholm: today's hourly series runs 00..09.
const morning = () => new Date("2026-11-05T08:56:00Z");

const provider = (matomo: FakeMatomo) => new MatomoAnalyticsProvider(options, { fetch: matomo.fetch, now: morning, retryBaseMs: 0 });
const point = (date: string, hour: number, visits: number, pageViews: number) => {
  const [year, month, day] = date.split("-").map(Number);
  return { start: { year, month, day, hour }, visits, pageViews };
};

test("today is hourly up to the site's current hour", async () => {
  // Matomo leaves out hours without visits and has sent nb_actions as a string.
  const matomo = new FakeMatomo([stockholmSite, fixture("VisitTime.getVisitInformationPerServerTime/today-sparse.json")]);

  const series = await provider(matomo).getSiteVisitsOverTime("Today");

  assert.equal(series.interval, "Hour");
  assert.equal(series.points.length, 10);
  assert.deepEqual(series.points[0], point("2026-11-05", 0, 82, 350));
  assert.deepEqual(series.points[3], point("2026-11-05", 3, 5, 9));
  assert.deepEqual(series.points.at(-1), point("2026-11-05", 9, 0, 0));
  const body = matomo.requests[1].body;
  assert.equal(body.get("method"), "VisitTime.getVisitInformationPerServerTime");
  assert.equal(body.get("period"), "day");
  assert.equal(body.get("date"), "2026-11-05");
  assert.equal(body.get("hideFutureHoursWhenToday"), "1");
});

test("yesterday has all 24 hours", async () => {
  const matomo = new FakeMatomo([stockholmSite, fixture("VisitTime.getVisitInformationPerServerTime/yesterday-last-hour.json")]);

  const series = await provider(matomo).getSiteVisitsOverTime("Yesterday");

  assert.equal(series.points.length, 24);
  assert.deepEqual(series.points.at(-1), point("2026-11-04", 23, 7, 20));
  assert.equal(matomo.requests[1].body.get("date"), "2026-11-04");
});

for (const [period, from, to, days] of [
  ["Last7Days", "2026-10-29", "2026-11-04", 7],
  ["Last30Days", "2026-10-06", "2026-11-04", 30],
  ["ThisMonth", "2026-11-01", "2026-11-05", 5],
] as [AnalyticsPeriod, string, string, number][]) {
  test(`${period} is daily, ${from} to ${to}`, async () => {
    // Generated from the dates, as in the .NET theory: a day with visits, and a day without ([]).
    const matomo = new FakeMatomo([stockholmSite, JSON.stringify({ [from]: { nb_visits: 1915, nb_actions: 8542 }, [to]: [] })]);

    const series = await provider(matomo).getSiteVisitsOverTime(period);

    assert.equal(series.interval, "Day");
    assert.equal(series.points.length, days);
    assert.deepEqual(series.points[0], point(from, 0, 1915, 8542));
    assert.deepEqual(series.points.at(-1), point(to, 0, 0, 0));
    assert.equal(matomo.requests[1].body.get("method"), "VisitsSummary.get");
    assert.equal(matomo.requests[1].body.get("period"), "day");
    assert.equal(matomo.requests[1].body.get("date"), `${from},${to}`);
  });
}

test("a page's visits over time are daily and try the /index form", async () => {
  const matomo = new FakeMatomo([stockholmSite, fixture("Actions.getPageUrl/daily-empty.json"), fixture("Actions.getPageUrl/daily-about-index.json")]);

  const series = await provider(matomo).getPageVisitsOverTime("https://example.test/about", "Last7Days");

  assert.equal(series.interval, "Day");
  assert.equal(series.points.length, 7);
  assert.deepEqual(series.points[5], point("2026-11-03", 0, 4, 5));
  assert.equal(matomo.requests[1].body.get("method"), "Actions.getPageUrl");
  assert.equal(matomo.requests[1].body.get("pageUrl"), "/about");
  assert.equal(matomo.requests[2].body.get("pageUrl"), "/about/index");
});

test("a page's visits over time for today are a single day", async () => {
  const matomo = new FakeMatomo([stockholmSite, fixture("Actions.getPageUrl/today-root.json")]);

  const series = await provider(matomo).getPageVisitsOverTime("/", "Today");

  assert.deepEqual(series.points, [point("2026-11-05", 0, 2, 3)]);
  assert.equal(matomo.requests.length, 2);
});

test("a page's visits over time skip Others rows", async () => {
  const matomo = new FakeMatomo([
    stockholmSite,
    fixture("Actions.getPageUrl/today-others-row.json"),
    fixture("Actions.getPageUrl/today-empty.json"),
    fixture("Actions.getPageUrl/today-empty.json"),
  ]);

  const series = await provider(matomo).getPageVisitsOverTime("/company/careers/careers-12", "Today");

  assert.deepEqual(series.points, [point("2026-11-05", 0, 0, 0)]);
});

test("visits over time throw on a Matomo error payload", async () => {
  const matomo = new FakeMatomo([stockholmSite, fixture("errors/no-access.json")]);

  await assert.rejects(provider(matomo).getSiteVisitsOverTime("Last7Days"), (e: unknown) => e instanceof MatomoApiError && /No access/.test(e.message));
});

/** Answers each Referrers report by its method; page lookups by `pages`. */
const referrersMatomo = (types: string, websites = "[]", campaigns = "[]", pages?: (body: URLSearchParams) => string) =>
  new FakeMatomo([], (body) => {
    switch (body.get("method")) {
      case "Referrers.getReferrerType":
        return types;
      case "Referrers.getWebsites":
        return websites;
      case "Referrers.getCampaigns":
        return campaigns;
      default:
        return pages?.(body) ?? "[]";
    }
  });

test("site traffic sources map referrer types to channels and list top websites and campaigns", async () => {
  const matomo = referrersMatomo(
    fixture("Referrers.getReferrerType/site.json"),
    fixture("Referrers.getWebsites/two-websites.json"),
    fixture("Referrers.getCampaigns/one-campaign.json")
  );

  const result = await provider(matomo).getSiteTrafficSources("Last7Days", 5);

  assert.deepEqual(result.channels, [
    { channel: "Search", visits: 4852 },
    { channel: "Direct", visits: 4054 },
    { channel: "Websites", visits: 3110 },
    { channel: "Social", visits: 1407 },
    { channel: "Campaigns", visits: 0 },
    { channel: "Other", visits: 12 },
  ]);
  assert.deepEqual(result.topWebsites, [{ name: "www.producthunt.com", visits: 209 }, { name: "medium.com", visits: 206 }]);
  assert.deepEqual(result.topCampaigns, [{ name: "autumn-sale", visits: 31 }]);
  assert.equal(matomo.requests.length, 3);
  for (const { body } of matomo.requests) {
    assert.equal(body.get("period"), "range");
    assert.equal(body.get("date"), "previous7");
    assert.equal(body.has("segment"), false);
  }
  assert.equal(matomo.bodies("Referrers.getWebsites")[0].get("filter_limit"), "5");
  assert.equal(matomo.bodies("Referrers.getReferrerType")[0].get("filter_limit"), "-1");
});

test("site traffic sources list every channel but Other when nothing came in", async () => {
  const result = await provider(referrersMatomo("[]")).getSiteTrafficSources("Today");

  assert.deepEqual(result, emptyTrafficSources());
});

test("page traffic sources segment by the URL Matomo tracked for the path", async () => {
  // The CMS asks with a slash and its own host; Matomo tracked the page without the slash on another host.
  const matomo = referrersMatomo(fixture("Referrers.getReferrerType/social-only.json"), "[]", "[]", (body) =>
    body.get("pageUrl") === "/company/contact/contact-174" ? fixture("Actions.getPageUrl/contact-174-without-slash.json") : "[]"
  );

  const result = await provider(matomo).getPageTrafficSources("http://localhost:8080/company/contact/contact-174/", "Last30Days");

  assert.equal(result.channels.find((c) => c.channel === "Social")?.visits, 2);
  const segmented = matomo.requests.filter((r) => r.body.get("method")!.startsWith("Referrers."));
  assert.equal(segmented.length, 3);
  // entryPageUrl==<URL-encoded url>, then form-encoded once more as a request parameter - as .NET sends it.
  for (const r of segmented) {
    assert.equal(r.body.get("segment"), "entryPageUrl==https%3A%2F%2Fexample.test%2Fcompany%2Fcontact%2Fcontact-174");
    assert.ok(r.rawBody.includes("segment=entryPageUrl%3D%3Dhttps%253A%252F%252Fexample.test%252Fcompany%252Fcontact%252Fcontact-174"));
  }
});

test("page traffic sources are empty, without asking for referrers, when the page had no visits", async () => {
  const matomo = referrersMatomo(fixture("Referrers.getReferrerType/direct-only.json"), "[]", "[]", () => fixture("Actions.getPageUrl/others-row.json"));

  const result = await provider(matomo).getPageTrafficSources("/company/careers/careers-12", "Last7Days");

  assert.deepEqual(result, emptyTrafficSources());
  assert.equal(matomo.requests.some((r) => r.body.get("method")!.startsWith("Referrers.")), false);
});

test("traffic sources throw on a Matomo error", async () => {
  await assert.rejects(provider(referrersMatomo(fixture("errors/segment-not-allowed.json"))).getSiteTrafficSources("Today"), MatomoApiError);
});

test("segment values are escaped like .NET's Uri.EscapeDataString", () => {
  assert.equal(escapeDataString("https://example.test/a b/(x)!*'"), "https%3A%2F%2Fexample.test%2Fa%20b%2F%28x%29%21%2A%27");
});

test("the live count is visitors from Live.getCounters", async () => {
  assert.equal(await provider(new FakeMatomo([fixture("Live.getCounters/counters.json")])).getLiveVisitorCount(), 36);
});

test("the live count accepts counters sent as numeric strings", async () => {
  assert.equal(await provider(new FakeMatomo([fixture("Live.getCounters/counters-as-strings.json")])).getLiveVisitorCount(), 36);
});

test("the live count asks for the last 30 minutes and no period", async () => {
  const matomo = new FakeMatomo([fixture("Live.getCounters/no-visitors.json")]);

  assert.equal(await provider(matomo).getLiveVisitorCount(), 0);
  const body = matomo.requests[0].body;
  assert.equal(body.get("method"), "Live.getCounters");
  assert.equal(body.get("lastMinutes"), "30");
  assert.equal(body.has("period"), false);
});

test("the live count is 0 for an empty counters array", async () => {
  assert.equal(await provider(new FakeMatomo(["[]"])).getLiveVisitorCount(), 0);
});

test("the live count throws on a Matomo error payload", async () => {
  await assert.rejects(provider(new FakeMatomo([fixture("errors/invalid-token.json")])).getLiveVisitorCount(), MatomoApiError);
});
