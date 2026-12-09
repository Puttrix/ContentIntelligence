// Ports of MatomoAnalyticsProviderTests (.NET) for page lookup, page analytics and top pages
// (US-1184), against the same Matomo responses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { MatomoAnalyticsProvider, MatomoApiError } from "../src/index.js";
import { FakeMatomo, fixture, lateEvening, options } from "./fake-matomo.js";

const pageRow = fixture("Actions.getPageUrl/about.json");

const provider = (matomo: FakeMatomo) => new MatomoAnalyticsProvider(options, { fetch: matomo.fetch, now: lateEvening, retryBaseMs: 0 });

test("page analytics come from Actions.getPageUrl", async () => {
  const matomo = new FakeMatomo([pageRow]);

  const result = await provider(matomo).getPageAnalytics("/about", "Last7Days");

  assert.deepEqual(result, { url: "/about", pageViews: 120, visits: 90, bounceRate: 35, avgTimeOnPageSeconds: 64, exitRate: 41.5 });
  assert.equal(matomo.requests.length, 1);
  const body = matomo.requests[0].body;
  assert.equal(body.get("method"), "Actions.getPageUrl");
  assert.equal(body.get("period"), "range");
  assert.equal(body.get("date"), "previous7");
  assert.equal(body.get("pageUrl"), "/about");
});

for (const [url, expected] of [
  ["https://www.example.test/about?utm_source=x#top", "/about"],
  ["http://localhost:8080/about", "/about"],
  ["about", "/about"],
  ["/", "/"],
]) {
  test(`page ${url} is matched on its path only (${expected})`, async () => {
    const matomo = new FakeMatomo([pageRow]);

    await provider(matomo).getPageAnalytics(url, "Today");

    assert.equal(matomo.requests.length, 1);
    assert.equal(matomo.requests[0].body.get("pageUrl"), expected);
  });
}

for (const url of ["/about/", "/about"]) {
  test(`${url} is retried in its /index form`, async () => {
    const matomo = new FakeMatomo(["[]", pageRow]);

    const result = await provider(matomo).getPageAnalytics(url, "Today");

    assert.equal(matomo.requests.length, 2);
    assert.equal(matomo.requests[1].body.get("pageUrl"), "/about/index");
    assert.equal(result?.pageViews, 120);
  });
}

for (const [url, third] of [
  ["/about/", "/about"],
  ["/about", "/about/"],
]) {
  test(`${url} finally tries the other trailing-slash form, ${third}`, async () => {
    const matomo = new FakeMatomo(["[]", "[]", pageRow]);

    const result = await provider(matomo).getPageAnalytics(url, "Today");

    assert.equal(matomo.requests.length, 3);
    assert.equal(matomo.requests[2].body.get("pageUrl"), third);
    assert.equal(result?.pageViews, 120);
  });
}

test("the root has no other slash form", async () => {
  const matomo = new FakeMatomo(["[]"]);

  assert.equal(await provider(matomo).getPageAnalytics("/", "Today"), null);
  assert.deepEqual(matomo.requests.map((r) => r.body.get("pageUrl")), ["/", "/index"]);
});

test("page analytics are null when Matomo has no data for the page", async () => {
  const matomo = new FakeMatomo(["[]", "[]", "[]"]);

  assert.equal(await provider(matomo).getPageAnalytics("/new-page/", "Today"), null);
  assert.equal(matomo.requests.length, 3);
});

test("page analytics never match an Others row", async () => {
  const matomo = new FakeMatomo([fixture("Actions.getPageUrl/others-row.json"), "[]", "[]"]);

  assert.equal(await provider(matomo).getPageAnalytics("/company/careers/careers-12", "Last30Days"), null);
});

test("page analytics throw on a Matomo error payload", async () => {
  const matomo = new FakeMatomo([fixture("errors/invalid-token.json")]);

  await assert.rejects(provider(matomo).getPageAnalytics("/about", "Today"), MatomoApiError);
});

test("page analytics for the previous window use the site's dates, and the zone is asked for once", async () => {
  const matomo = new FakeMatomo([fixture("SitesManager.getSiteFromId/stockholm.json"), fixture("VisitsSummary.get/small.json"), pageRow]);
  const p = provider(matomo);

  await p.getSiteSummary("Last7Days", "Previous");
  await p.getPageAnalytics("/about", "Yesterday", "Previous");

  assert.equal(matomo.bodies("SitesManager.getSiteFromId").length, 1);
  const page = matomo.bodies("Actions.getPageUrl")[0];
  assert.equal(page.get("period"), "day");
  assert.equal(page.get("date"), "2026-11-03");
});

test("top pages come from Actions.getPageUrls", async () => {
  const matomo = new FakeMatomo([fixture("Actions.getPageUrls/two-pages.json")]);

  assert.deepEqual(await provider(matomo).getTopPages("Today", 10), [
    { url: "https://example.test/home", pageViews: 300, uniqueVisitors: 150, bounceRate: 25 },
    { url: "https://example.test/pricing", pageViews: 120, uniqueVisitors: 90, bounceRate: 40 },
  ]);
});

test("top pages are empty when there was no page traffic", async () => {
  const matomo = new FakeMatomo(["[]"]);

  assert.deepEqual(await provider(matomo).getTopPages("Today", 10), []);
});

test("top pages throw on a Matomo error payload", async () => {
  const matomo = new FakeMatomo([fixture("errors/invalid-token.json")]);

  await assert.rejects(provider(matomo).getTopPages("Today", 10), MatomoApiError);
});

test("top pages send flat, sort and limit parameters", async () => {
  const matomo = new FakeMatomo(["[]"]);

  await provider(matomo).getTopPages("Last7Days", 5);

  const body = matomo.requests[0].body;
  assert.equal(body.get("method"), "Actions.getPageUrls");
  assert.equal(body.get("flat"), "1");
  assert.equal(body.get("filter_sort_column"), "nb_hits");
  assert.equal(body.get("filter_sort_order"), "desc");
  assert.equal(body.get("filter_limit"), "5");
  assert.equal(body.get("period"), "range");
  assert.equal(body.get("date"), "previous7");
});

test("top pages' unique visitors are null when Matomo only has daily sums", async () => {
  const matomo = new FakeMatomo([fixture("Actions.getPageUrls/daily-unique-sums.json")]);

  const result = await provider(matomo).getTopPages("ThisMonth", 10);

  assert.equal(result[0].uniqueVisitors, null);
  assert.equal(result[1].uniqueVisitors, 0);
});

test("top pages ask Matomo for real pages only and drop Others rows", async () => {
  // A Matomo that ignored the url filter would still put the Others rows first.
  const matomo = new FakeMatomo([fixture("Actions.getPageUrls/others-row-first.json")]);

  const result = await provider(matomo).getTopPages("Last7Days", 2);

  assert.deepEqual(result.map((p) => p.url), ["https://example.test/support/faq/faq-271", "https://example.test/blog/b"]);
  const body = matomo.requests[0].body;
  assert.equal(body.get("filter_column"), "url");
  assert.equal(body.get("filter_pattern"), ".");
  assert.equal(body.get("filter_limit"), "2");
});
