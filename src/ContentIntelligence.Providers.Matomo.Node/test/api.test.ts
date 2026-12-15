// Ports of ContentIntelligenceApiControllerBaseTests (.NET, ADR-007): the Node API must send the
// exact JSON and status codes the Lit client already relies on (US-1185, ADR-011).
import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { type AnalyticsProvider, emptyTrafficSources, GENERIC_UNAVAILABLE_DETAIL, handleApiRequest, MatomoApiError, MatomoTimeLimitError, TIME_LIMIT_MESSAGE, type AnalyticsPeriod, type PeriodWindow } from "../src/index.js";

/** `fail`: every call throws. `failPrevious`: only the comparison window throws. */
class FakeAnalyticsProvider implements AnalyticsProvider {
  lastPeriod?: AnalyticsPeriod;
  lastCount?: number;
  lastUrl?: string | null;

  constructor(
    private readonly fail = false,
    private readonly failPrevious = false,
    private readonly error: Error = new Error("connect ECONNREFUSED matomo.internal:8080")
  ) {}

  #throwIf(condition: boolean) {
    if (condition) throw this.error;
  }

  async getPageAnalytics(url: string, period: AnalyticsPeriod, window: PeriodWindow = "Current") {
    if (window === "Previous") {
      this.#throwIf(this.fail || this.failPrevious);
      return url === "/no-data/" ? null : { url: "/about/", pageViews: 100, visits: 80, bounceRate: 40, avgTimeOnPageSeconds: 50, exitRate: 45 };
    }
    [this.lastUrl, this.lastPeriod] = [url, period];
    this.#throwIf(this.fail);
    return url === "/no-data/" ? null : { url: "/about/", pageViews: 120, visits: 90, bounceRate: 35, avgTimeOnPageSeconds: 64, exitRate: 41.5 };
  }

  async getSiteSummary(period: AnalyticsPeriod, window: PeriodWindow = "Current") {
    if (window === "Previous") {
      this.#throwIf(this.fail || this.failPrevious);
      return { visits: 8, pageViews: 24, uniqueVisitors: 7, bounceRate: 30, avgTimeOnSiteSeconds: 100, goalsConverted: 1 };
    }
    this.lastPeriod = period;
    this.#throwIf(this.fail);
    return { visits: 10, pageViews: 30, uniqueVisitors: 8, bounceRate: 25.5, avgTimeOnSiteSeconds: 120, goalsConverted: 2 };
  }

  async getTopPages(period: AnalyticsPeriod, count: number) {
    [this.lastPeriod, this.lastCount] = [period, count];
    this.#throwIf(this.fail);
    return [{ url: "/home", pageViews: 300, uniqueVisitors: 150, bounceRate: 25.0 }];
  }

  async getLiveVisitorCount() {
    this.#throwIf(this.fail);
    return 36;
  }

  async getSiteVisitsOverTime(period: AnalyticsPeriod) {
    [this.lastUrl, this.lastPeriod] = [null, period];
    this.#throwIf(this.fail);
    return {
      interval: "Hour" as const,
      points: [
        { start: { year: 2026, month: 11, day: 5, hour: 0 }, visits: 82, pageViews: 350 },
        { start: { year: 2026, month: 11, day: 5, hour: 1 }, visits: 80, pageViews: 358 },
      ],
    };
  }

  async getPageVisitsOverTime(url: string, period: AnalyticsPeriod) {
    [this.lastUrl, this.lastPeriod] = [url, period];
    this.#throwIf(this.fail);
    return { interval: "Day" as const, points: [{ start: { year: 2026, month: 11, day: 3, hour: 0 }, visits: 4, pageViews: 5 }] };
  }

  async getSiteTrafficSources(period: AnalyticsPeriod) {
    [this.lastUrl, this.lastPeriod] = [null, period];
    this.#throwIf(this.fail);
    return {
      channels: [
        { channel: "Search" as const, visits: 60 },
        { channel: "Direct" as const, visits: 30 },
        { channel: "Campaigns" as const, visits: 0 },
        { channel: "Other" as const, visits: 10 },
      ],
      topWebsites: [{ name: "medium.com", visits: 20 }],
      topCampaigns: [{ name: "autumn-sale", visits: 5 }],
    };
  }

  async getPageTrafficSources(url: string, period: AnalyticsPeriod) {
    [this.lastUrl, this.lastPeriod] = [url, period];
    this.#throwIf(this.fail);
    return emptyTrafficSources();
  }
}

// Failures are logged with console.warn (US-1349); keep the test output clean and let tests check it.
let warnings: ReturnType<typeof mock.method>;
beforeEach(() => {
  mock.restoreAll();
  warnings = mock.method(console, "warn", () => {});
});

const unavailable = { status: 503, body: { error: "Analytics unavailable", detail: GENERIC_UNAVAILABLE_DETAIL } };
const json = (response: { body: unknown }) => JSON.stringify(response.body);

test("analytics returns the site summary JSON for the requested period", async () => {
  const provider = new FakeAnalyticsProvider();

  const result = await handleApiRequest(provider, "analytics", { period: "Last7Days" });

  assert.equal(result.status, 200);
  assert.equal(provider.lastPeriod, "Last7Days");
  assert.equal(
    json(result),
    `{"visits":10,"pageViews":30,"uniqueVisitors":8,"bounceRate":25.5,"avgTimeOnSiteSeconds":120,"goalsConverted":2,"previous":{"visits":8,"pageViews":24,"uniqueVisitors":7,"bounceRate":30,"avgTimeOnSiteSeconds":100,"goalsConverted":1}}`
  );
});

test("analytics still returns the period when the comparison fails", async () => {
  const result = await handleApiRequest(new FakeAnalyticsProvider(false, true), "analytics", { period: "Last7Days" });

  assert.equal(result.status, 200);
  assert.ok(json(result).endsWith(`,"goalsConverted":2,"previous":null}`));
});

test("the period defaults to Today and is read case-insensitively, like ASP.NET's enum binding", async () => {
  const provider = new FakeAnalyticsProvider();

  await handleApiRequest(provider, "analytics");
  assert.equal(provider.lastPeriod, "Today");
  await handleApiRequest(provider, "analytics", { period: "last30days" });
  assert.equal(provider.lastPeriod, "Last30Days");
  assert.equal((await handleApiRequest(provider, "analytics", { period: "LastYear" })).status, 400);
});

test("top pages returns the page list JSON for the requested period and count", async () => {
  const provider = new FakeAnalyticsProvider();

  const result = await handleApiRequest(provider, "top-pages", { period: "ThisMonth", count: "5" });

  assert.equal(result.status, 200);
  assert.equal(provider.lastPeriod, "ThisMonth");
  assert.equal(provider.lastCount, 5);
  assert.equal(json(result), `[{"url":"/home","pageViews":300,"uniqueVisitors":150,"bounceRate":25}]`);
});

for (const [count, asked] of [["-1", 1], ["0", 1], ["100", 100], ["2147483647", 100]] as const) {
  test(`top pages count ${count} is clamped to ${asked} (US-1347)`, async () => {
    const provider = new FakeAnalyticsProvider();

    await handleApiRequest(provider, "top-pages", { count });

    assert.equal(provider.lastCount, asked);
  });
}

test("top pages count defaults to 10", async () => {
  const provider = new FakeAnalyticsProvider();

  await handleApiRequest(provider, "top-pages");

  assert.equal(provider.lastCount, 10);
});

for (const route of ["analytics", "top-pages", "live"]) {
  test(`${route} returns 503 when the provider throws`, async () => {
    assert.deepEqual(await handleApiRequest(new FakeAnalyticsProvider(true), route), unavailable);
  });
}

test("page returns the page figures JSON for the requested url and period", async () => {
  const provider = new FakeAnalyticsProvider();

  const result = await handleApiRequest(provider, "page", { url: "https://www.example.test/about/", period: "Last30Days" });

  assert.equal(result.status, 200);
  assert.deepEqual([provider.lastUrl, provider.lastPeriod], ["https://www.example.test/about/", "Last30Days"]);
  assert.equal(
    json(result),
    `{"url":"/about/","hasData":true,"pageViews":120,"visits":90,"bounceRate":35,"avgTimeOnPageSeconds":64,"exitRate":41.5,"previous":{"pageViews":100,"visits":80,"bounceRate":40,"avgTimeOnPageSeconds":50,"exitRate":45}}`
  );
});

test("page reports hasData false when the provider has nothing for the page", async () => {
  const result = await handleApiRequest(new FakeAnalyticsProvider(), "page", { url: "/no-data/" });

  assert.equal(
    json(result),
    `{"url":"/no-data/","hasData":false,"pageViews":0,"visits":0,"bounceRate":0,"avgTimeOnPageSeconds":0,"exitRate":0,"previous":null}`
  );
});

test("page still returns the page when the comparison fails", async () => {
  const result = await handleApiRequest(new FakeAnalyticsProvider(false, true), "page", { url: "/about/" });

  assert.equal(result.status, 200);
  assert.ok(json(result).endsWith(`,"exitRate":41.5,"previous":null}`));
});

for (const url of [undefined, " ", "/" + "a".repeat(2048)]) {
  test(`page returns 400 for url ${url === undefined ? "(none)" : JSON.stringify(url.slice(0, 5))}`, async () => {
    const provider = new FakeAnalyticsProvider();

    const result = await handleApiRequest(provider, "page", { url });

    assert.equal(result.status, 400);
    assert.equal(provider.lastUrl, undefined);
  });
}

test("page returns 503 when the provider throws", async () => {
  assert.deepEqual(await handleApiRequest(new FakeAnalyticsProvider(true), "page", { url: "/about/" }), unavailable);
});

test("live returns the live visitor count JSON, whatever the period", async () => {
  const result = await handleApiRequest(new FakeAnalyticsProvider(), "live", { period: "not-a-period" });

  assert.equal(result.status, 200);
  assert.equal(json(result), `{"visitors":36,"lastMinutes":30}`);
});

test("visits over time returns the site's hourly points", async () => {
  const provider = new FakeAnalyticsProvider();

  const result = await handleApiRequest(provider, "visits-over-time", { period: "Today" });

  assert.equal(result.status, 200);
  assert.equal(provider.lastUrl, null);
  assert.equal(
    json(result),
    `{"interval":"hour","points":[{"start":"2026-11-05T00:00","visits":82,"pageViews":350},{"start":"2026-11-05T01:00","visits":80,"pageViews":358}]}`
  );
});

test("visits over time with a url returns the page's daily points", async () => {
  const provider = new FakeAnalyticsProvider();

  const result = await handleApiRequest(provider, "visits-over-time", { url: "/about/", period: "Last7Days" });

  assert.deepEqual([provider.lastUrl, provider.lastPeriod], ["/about/", "Last7Days"]);
  assert.equal(json(result), `{"interval":"day","points":[{"start":"2026-11-03T00:00","visits":4,"pageViews":5}]}`);
});

for (const route of ["visits-over-time", "sources"]) {
  for (const url of ["", "  "]) {
    test(`${route} rejects an empty url (${JSON.stringify(url)})`, async () => {
      const provider = new FakeAnalyticsProvider();

      assert.equal((await handleApiRequest(provider, route, { url, period: "Last7Days" })).status, 400);
      assert.equal(provider.lastPeriod, undefined);
    });
  }

  test(`${route} returns 503 when the provider throws`, async () => {
    assert.deepEqual(await handleApiRequest(new FakeAnalyticsProvider(true), route), unavailable);
  });
}

test("sources returns channels with their share and the top referrers", async () => {
  const provider = new FakeAnalyticsProvider();

  const result = await handleApiRequest(provider, "sources", { period: "Last30Days" });

  assert.equal(result.status, 200);
  assert.deepEqual([provider.lastUrl, provider.lastPeriod], [null, "Last30Days"]);
  assert.equal(
    json(result),
    `{"totalVisits":100,"channels":[{"channel":"search","visits":60,"share":60},{"channel":"direct","visits":30,"share":30},{"channel":"campaigns","visits":0,"share":0},{"channel":"other","visits":10,"share":10}],"websites":[{"name":"medium.com","visits":20}],"campaigns":[{"name":"autumn-sale","visits":5}]}`
  );
});

test("sources with a url returns the page's sources and zero shares when nothing landed", async () => {
  const provider = new FakeAnalyticsProvider();

  const result = await handleApiRequest(provider, "sources", { url: "/about/", period: "Last7Days" });

  assert.deepEqual([provider.lastUrl, provider.lastPeriod], ["/about/", "Last7Days"]);
  assert.equal(
    json(result),
    `{"totalVisits":0,"channels":[{"channel":"search","visits":0,"share":0},{"channel":"direct","visits":0,"share":0},{"channel":"websites","visits":0,"share":0},{"channel":"social","visits":0,"share":0},{"channel":"campaigns","visits":0,"share":0}],"websites":[],"campaigns":[]}`
  );
});

test("unknown unique visitors are returned as null, not zero", async () => {
  const provider: AnalyticsProvider = new FakeAnalyticsProvider();
  provider.getSiteSummary = async () => ({ visits: 10, pageViews: 30, uniqueVisitors: null, bounceRate: 25, avgTimeOnSiteSeconds: 120, goalsConverted: 2 });
  provider.getTopPages = async () => [{ url: "/home", pageViews: 300, uniqueVisitors: null, bounceRate: 25 }];

  const summary = json(await handleApiRequest(provider, "analytics", { period: "Last7Days" }));
  assert.ok(summary.includes(`"uniqueVisitors":null`));
  assert.ok(summary.includes(`"previous":{"visits":10,"pageViews":30,"uniqueVisitors":null`));
  assert.equal(json(await handleApiRequest(provider, "top-pages", { period: "Last7Days" })), `[{"url":"/home","pageViews":300,"uniqueVisitors":null,"bounceRate":25}]`);
});

test("an unknown route is 404", async () => {
  assert.equal((await handleApiRequest(new FakeAnalyticsProvider(), "nope")).status, 404);
});

test("a network error gets a generic text, without the Matomo host (US-1349)", async () => {
  const result = await handleApiRequest(new FakeAnalyticsProvider(true), "analytics", { period: "Today" });

  assert.equal(result.status, 503);
  assert.doesNotMatch(json(result), /matomo\.internal/);
  assert.deepEqual(result, unavailable);
  assert.match(String(warnings.mock.calls[0]?.arguments[1]), /ECONNREFUSED matomo\.internal:8080/);
});

test("Matomo's own error message reaches the browser (US-1349)", async () => {
  const provider = new FakeAnalyticsProvider(true, false, new MatomoApiError("Matomo API error: token_auth is invalid."));

  const result = await handleApiRequest(provider, "analytics", { period: "Today" });

  assert.deepEqual(result, { status: 503, body: { error: "Analytics unavailable", detail: "Matomo API error: token_auth is invalid." } });
});

test("Matomo's time limit has its own code and says what to try (US-1382)", async () => {
  const provider = new FakeAnalyticsProvider(true, false, new MatomoTimeLimitError());

  const result = await handleApiRequest(provider, "analytics", { period: "Last30Days" });

  assert.deepEqual(result, { status: 503, body: { error: "Analytics unavailable", code: "matomoTimeLimit", detail: TIME_LIMIT_MESSAGE } });
});
