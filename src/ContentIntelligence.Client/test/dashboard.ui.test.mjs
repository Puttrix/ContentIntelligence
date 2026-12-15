// Browser test for both bundles (US-1104): the dashboard and the page Insights panel (US-671).
// Loads the real built files in Chromium against a mocked API and checks the
// 6 stat cards, the top pages table, the period picker (opens on Last month, US-1381; and its
// "Today" lag note and custom range, US-1211), page status and the "needs attention" list (US-1215), the live visitor card (US-698), the visits-over-time chart (US-1148), traffic sources
// (US-1151) and the error states.
//
// Run in Docker (no local Node needed), after `npm run build`:
//   docker run --rm -v "$PWD":/repo -w /repo/src/ContentIntelligence.Client \
//     mcr.microsoft.com/playwright:v1.64.1-noble npm run test:ui
// Set SCREENSHOT_DIR to also save a screenshot per bundle.
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bundles = {
  umbraco: resolve(root, "../ContentIntelligence.Cms.Umbraco/wwwroot/App_Plugins/ContentIntelligence/dashboard.js"),
  standalone: resolve(root, "../ContentIntelligence.Cms.Optimizely/wwwroot/content-intelligence/dashboard.js"),
};

// The Umbraco bundle imports Umbraco's import-map specifiers. Stand in for the
// backoffice: a plain Lit bundle, and an UmbElementMixin whose getContext() /
// consumeContext() hand out fakes. Like Umbraco 17's, the auth token is the
// "[redacted]" placeholder (the real one lives in an httpOnly cookie). The page
// panel's document (unique, culture, URLs) comes from window.__ci, set per test.
// Built under node_modules so the entry's bare "lit" import resolves to this package's copy.
mkdirSync(join(root, "node_modules/.cache"), { recursive: true });
const vendor = mkdtempSync(join(root, "node_modules/.cache/ci-vendor-"));
writeFileSync(join(vendor, "lit-entry.js"), 'export * from "lit";\n');
await build({
  root,
  logLevel: "error",
  configFile: false,
  build: {
    outDir: vendor,
    emptyOutDir: false,
    lib: { entry: join(vendor, "lit-entry.js"), formats: ["es"], fileName: () => "lit.js" },
  },
});
writeFileSync(join(vendor, "element-api.js"), `
const contexts = () => ({
  // Umbraco 17/18: token() gives the cookie-auth placeholder; Umbraco 19 (window.__umb19): undefined.
  UmbAuthContext: { getOpenApiConfiguration: () => ({ credentials: "include", token: async () => (window.__umb19 ? undefined : "[redacted]") }) },
  UmbDocumentWorkspaceContext: window.__ci && { unique: window.__ci.unique },
  UmbPropertyDatasetContext: window.__ci && { getVariantId: () => ({ culture: window.__ci.culture ?? null }) },
  UmbActionEventContext: window.__ci && (window.__ci.events = new EventTarget()),
});
export const UmbElementMixin = (Base) => class extends Base {
  getContext(token) { return Promise.resolve(contexts()[token]); }
  consumeContext(token, cb) { queueMicrotask(() => cb(contexts()[token])); }
  observe(value, cb) { cb(value); }
};
`);
writeFileSync(join(vendor, "auth.js"), 'export const UMB_AUTH_CONTEXT = "UmbAuthContext";\n');
writeFileSync(join(vendor, "property.js"), 'export const UMB_PROPERTY_DATASET_CONTEXT = "UmbPropertyDatasetContext";\n');
writeFileSync(join(vendor, "action.js"), 'export const UMB_ACTION_EVENT_CONTEXT = "UmbActionEventContext";\n');
writeFileSync(join(vendor, "entity-action.js"), `
export class UmbRequestReloadStructureForEntityEvent extends Event {
  static TYPE = "request-reload-structure-for-entity";
  constructor(unique) { super(UmbRequestReloadStructureForEntityEvent.TYPE); this.unique = unique; }
  getUnique() { return this.unique; }
}
`);
writeFileSync(join(vendor, "document.js"), `
export const UMB_DOCUMENT_WORKSPACE_CONTEXT = "UmbDocumentWorkspaceContext";
export class UmbDocumentUrlRepository {
  async requestItems([unique]) { return { data: [{ unique, urls: window.__ci.urls }] }; }
}
`);

const importMap = `<script type="importmap">${JSON.stringify({
  imports: Object.fromEntries(
    ["element-api", "auth", "property", "action", "entity-action", "document"]
      .map((m) => [`@umbraco-cms/backoffice/${m}`, `/vendor/${m}.js`])
      .concat([["@umbraco-cms/backoffice/external/lit", "/vendor/lit.js"]])
  ),
})}</script>`;

const pages = {
  "/umbraco.html": `<!doctype html>${importMap}<content-intelligence-dashboard></content-intelligence-dashboard>
  <script type="module" src="/bundles/umbraco.js"></script>`,
  "/standalone.html": `<!doctype html><content-intelligence-dashboard api-base="/content-intelligence/api"></content-intelligence-dashboard>
  <script type="module" src="/bundles/standalone.js"></script>`,
  // Page Insights panel (US-671): Umbraco resolves the URL from the (fake) document;
  // standalone hosts (Optimizely) render it into page-url server-side.
  "/umbraco-page.html": `<!doctype html>${importMap}<content-intelligence-page-insights></content-intelligence-page-insights>
  <script type="module" src="/bundles/umbraco.js"></script>`,
  "/standalone-page.html": `<!doctype html><content-intelligence-page-insights api-base="/content-intelligence/api"></content-intelligence-page-insights>
  <script>document.querySelector("content-intelligence-page-insights").setAttribute("page-url", new URLSearchParams(location.search).get("url") ?? "");</script>
  <script type="module" src="/bundles/standalone.js"></script>`,
};

const server = http.createServer((req, res) => {
  const path = req.url.split("?")[0];
  const send = (type, body) => { res.writeHead(200, { "content-type": type }); res.end(body); };
  if (pages[path]) return send("text/html", pages[path]);
  if (path === "/bundles/umbraco.js") return send("text/javascript", readFileSync(bundles.umbraco));
  if (path === "/bundles/standalone.js") return send("text/javascript", readFileSync(bundles.standalone));
  if (path.startsWith("/vendor/")) return send("text/javascript", readFileSync(join(vendor, path.slice(8))));
  res.writeHead(404); res.end();
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;

// Report sections (ADR-017, Epic 1309): a catalogue, its reports and the settings screen.
const metric = (id, name, kind = "number") => ({ id, name, kind, description: null });
const catalogResponse = {
  site: "main",
  canEditSettings: true,
  sections: [
    { id: "visitors", name: "Visitors", reports: [
      { id: "VisitsSummary.get", sectionId: "visitors", group: "Overview", name: "Visits at a glance", originalName: "Visits Summary",
        description: "How many visits the site had.", single: true, dimension: null, linksToPages: false,
        metrics: [metric("nb_visits", "Visits"), metric("bounce_rate", "Bounce Rate", "percent")] },
      { id: "UserCountry.getCity", sectionId: "visitors", group: "Locations", name: "Cities", originalName: "City",
        description: "Which cities visitors came from.", single: false, dimension: "City", linksToPages: false,
        metrics: [metric("nb_visits", "Visits"), metric("bounce_rate", "Bounce Rate", "percent")] },
    ] },
    { id: "behaviour", name: "Behaviour", reports: [
      { id: "Actions.getEntryPageUrls", sectionId: "behaviour", group: "Entry pages", name: "Landing pages", originalName: "Entry pages",
        description: "The pages visits started on.", single: false, dimension: "Page URL", linksToPages: true,
        metrics: [metric("entry_nb_visits", "Entrances")] },
    ] },
    { id: "ecommerce", name: "Ecommerce", reports: [
      { id: "Goals.getItemsName", sectionId: "ecommerce", group: "Products", name: "Products", originalName: "Product Name",
        description: "Products sold.", single: false, dimension: "Product Name", linksToPages: false,
        metrics: [metric("revenue", "Revenue", "money"), metric("quantity", "Quantity")] },
    ] },
  ],
};
const reportResponses = {
  "VisitsSummary.get": { currency: null, hasMore: false, rows: [],
    totals: { nb_visits: 1200, bounce_rate: 0.38 }, previousTotals: { nb_visits: 1000, bounce_rate: 0.45 } },
  "UserCountry.getCity": { currency: null, hasMore: true, previousTotals: null, totals: { nb_visits: 1200, bounce_rate: 0.4 },
    rows: [{ label: "Stockholm", values: { nb_visits: 600, bounce_rate: 0.3 }, share: 0.5, editUrl: null },
      { label: "Göteborg", values: { nb_visits: 300, bounce_rate: 0.5 }, share: 0.25, editUrl: null }] },
  "Actions.getEntryPageUrls": { currency: null, hasMore: false, previousTotals: null, totals: { entry_nb_visits: 900 },
    rows: [{ label: "/about/", values: { entry_nb_visits: 400 }, share: 0.44, editUrl: "/edit/about" }] },
  "Goals.getItemsName": { currency: "EUR", hasMore: false, previousTotals: null, totals: { revenue: 1500, quantity: 20 },
    rows: [{ label: "Rain jacket", values: { revenue: 1500, quantity: 20 }, share: 1, editUrl: null }] },
};
const settingsResponse = {
  site: "main",
  canEdit: true,
  sections: [
    { id: "visitors", name: "Visitors", visible: true, source: "default", reports: [
      { id: "UserCountry.getCity", name: "Cities", originalName: "City", group: "Locations", description: null, visible: true, source: "default", hiddenByDefault: false, hiddenReason: null },
      { id: "Resolution.getResolution", name: "Screen sizes", originalName: "Screen Resolution", group: "Devices", description: null, visible: false, source: "default", hiddenByDefault: true, hiddenReason: "technical" },
    ] },
    { id: "ecommerce", name: "Ecommerce", visible: true, source: "config", reports: [
      { id: "Goals.getItemsName", name: "Products", originalName: "Product Name", group: "Products", description: null, visible: true, source: "default", hiddenByDefault: false, hiddenReason: null },
    ] },
  ],
};

const summary = { visits: 1850, pageViews: 8259, uniqueVisitors: 1700, bounceRate: 41.5, avgTimeOnSiteSeconds: 268, goalsConverted: 72 };
const topPages = [
  { url: "/", pageViews: 900, uniqueVisitors: 700, bounceRate: 35 },
  { url: "/about", pageViews: 300, uniqueVisitors: 250, bounceRate: 50 },
];
const visitsOverTime = {
  interval: "hour",
  points: [
    { start: "2026-11-05T00:00", visits: 82, pageViews: 350 },
    { start: "2026-11-05T01:00", visits: 80, pageViews: 358 },
    { start: "2026-11-05T02:00", visits: 12, pageViews: 60 },
  ],
};
const attentionList = {
  covered: 72,
  pages: [
    { url: "/old-campaign/", visits: 0, previousVisits: 240, editUrl: "/umbraco/section/content/workspace/document/edit/k1",
      status: { level: "needsAttention", reasons: [{ code: "visits-down", level: "needsAttention", text: "Visits down 100% vs the previous 30 days." }] } },
    { url: "/pricing/", visits: 180, previousVisits: 200, editUrl: null,
      status: { level: "watch", reasons: [
        { code: "bounce-rate", level: "watch", text: "Bounce rate 52% is 12 points above the site's 40%." },
        { code: "visits-steady", level: "healthy", text: "Visits steady vs the previous 30 days (-10%)." },
      ] } },
  ],
};

const goalsResponse = {
  configured: true, conversions: 30, conversionRate: 1.5, revenue: 4250,
  goals: [
    { id: "ecommerceOrder", name: "Ecommerce orders", conversions: 21, conversionRate: 1.05, revenue: 4250, previousConversions: 25 },
    { id: "1", name: "Contact form", conversions: 9, conversionRate: 0.45, revenue: 0, previousConversions: 6 },
  ],
  previous: { conversions: 31, conversionRate: 1.6, revenue: 4400 },
};

const eventsResponse = {
  total: 1200, highlightCategories: [], highlightedEvents: 0,
  events: [
    { category: "UI", action: "Accordion Click", events: 500, visits: 450, value: 0, highlighted: false, previousEvents: 400 },
    { category: "Engagement", action: "Scroll", events: 100, visits: 90, value: 3650, highlighted: false, previousEvents: 125 },
  ],
  names: [{ name: "FAQ Section", events: 500 }, { name: "Product Demo", events: 300 }],
  previous: { total: 1000, highlightedEvents: 0 },
};

const searchResponse = {
  enabled: true, searches: 500,
  keywords: [{ keyword: "pricing", searches: 120, exitRate: 30 }, { keyword: "contact", searches: 80, exitRate: 45.5 }],
  noResultSearches: 25, noResultKeywords: [{ keyword: "refund", searches: 25, exitRate: 60 }],
  pagesAfterSearch: [{ title: "Pricing", visits: 70 }],
  previous: { searches: 400, noResultSearches: 50 },
};

const flowResponse = {
  hasData: true, pageViews: 10, entries: 4, exits: 2, loops: 1,
  previousPages: [{ label: "/home/", count: 3 }, { label: "Others", count: 1 }],
  entrySources: [{ channel: "search", visits: 3 }, { channel: "direct", visits: 1 }],
  previousSiteSearches: [{ label: "pricing", count: 2 }],
  followingPages: [{ label: "/contact/", count: 4 }],
  followingSiteSearches: [],
  outlinks: [{ label: "example.org", count: 1 }],
  downloads: [],
};

const audienceResponse = {
  visits: 200,
  deviceTypes: [{ label: "Desktop", visits: 150, share: 75 }, { label: "Smartphone", visits: 50, share: 25 }],
  browsers: [{ label: "Chrome", visits: 120, share: 60 }],
  operatingSystems: [{ label: "Windows", visits: 90, share: 45 }],
  countries: [{ code: "se", name: "Sweden", visits: 100, share: 50 }, { code: "no", name: "Norway", visits: 40, share: 20 }],
  regions: [{ label: "Stockholm, Sweden", visits: 60, share: 30 }],
};

const trafficSources = {
  totalVisits: 200,
  channels: [
    { channel: "search", visits: 60, share: 30 },
    { channel: "direct", visits: 80, share: 40 },
    { channel: "websites", visits: 40, share: 20 },
    { channel: "social", visits: 20, share: 10 },
    { channel: "campaigns", visits: 0, share: 0 },
  ],
  websites: [{ name: "www.producthunt.com", visits: 25 }, { name: "medium.com", visits: 15 }],
  campaigns: [],
};
const expectedLabels = ["Visits", "Page views", "Unique visitors", "Bounce rate", "Avg. time on site", "Goals converted"];

const browser = await chromium.launch();
let failures = 0;

async function check(name, fn) {
  const page = await browser.newPage({ locale: "en-GB" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await fn(page);
    assert.deepEqual(errors, [], "no uncaught page errors");
    console.log(`ok   - ${name}`);
  } catch (e) {
    failures++;
    console.log(`FAIL - ${name}\n       ${e.message.split("\n").join("\n       ")}`);
  } finally {
    await page.close();
  }
}

/** yyyy-mm-dd for today's local date offset by `days`, as the picker's own default range is computed. */
function day(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Waits (up to 10 s) until `done()` is true: for request lists the page fills in asynchronously. */
async function until(page, done) {
  for (let i = 0; !done() && i < 200; i++) await page.waitForTimeout(50);
  assert.ok(done(), "condition not met within 10 s");
}

// `auth`, if given, collects the Authorization header of every API call, keyed by path.
/** The API's answer when Matomo runs out of time building a report (US-1382). */
const TIME_LIMIT_MESSAGE =
  "Matomo took too long to build this report. Try a shorter period, or ask your Matomo administrator to process reports by cron.";
const timeLimit = (route) =>
  route.fulfill({ status: 503, json: { error: "Analytics unavailable", code: "matomoTimeLimit", detail: TIME_LIMIT_MESSAGE } });

async function mockApi(page, base, { analyticsStatus = 200, analyticsDelayMs = 0, liveStatus = 200, liveDelayMs = 0, auth, analytics = summary,
  visits = visitsOverTime, visitsStatus = 200, topPages: pages = topPages, sources = trafficSources, sourcesStatus = 200,
  attention = attentionList, attentionStatus = 200, sites = [], goals = goalsResponse, goalsStatus = 200,
  events = eventsResponse, eventsStatus = 200, search = searchResponse, searchStatus = 200, searchDelayMs = 0, audience = audienceResponse, audienceStatus = 200,
  catalog = null, settings = settingsResponse, saved } = {}) {
  const calls = [];
  if (auth) page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.pathname.startsWith(base)) auth[url.pathname] = req.headers().authorization ?? null;
  });
  let liveVisitors = 36;
  await page.route(`**${base}/setup`, (route) => route.fulfill({ json: { configured: true, problems: [] } }));
  await page.route(`**${base}/live`, async (route) => {
    calls.push(new URL(route.request().url()).pathname);
    if (liveDelayMs) await new Promise((r) => setTimeout(r, liveDelayMs));
    route.fulfill(liveStatus === 200
      ? { json: { visitors: liveVisitors++, lastMinutes: 30 } }
      : { status: liveStatus, json: { error: "Analytics unavailable" } });
  });
  await page.route(`**${base}/analytics?*`, async (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    if (analyticsDelayMs) await new Promise((r) => setTimeout(r, analyticsDelayMs));
    route.fulfill(analyticsStatus === 200
      ? { json: analytics }
      : { status: analyticsStatus, json: { error: "Analytics unavailable" } });
  });
  await page.route(`**${base}/top-pages?*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill({ json: pages });
  });
  await page.route(`**${base}/visits-over-time?*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill(visitsStatus === 200 ? { json: visits } : { status: visitsStatus, json: { error: "Analytics unavailable" } });
  });
  await page.route(`**${base}/sources?*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill(sourcesStatus === 200 ? { json: sources } : { status: sourcesStatus, json: { error: "Analytics unavailable" } });
  });
  await page.route(`**${base}/sites`, (route) => {
    calls.push(new URL(route.request().url()).pathname);
    route.fulfill({ json: sites });
  });
  await page.route(`**${base}/live?site=*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill({ json: { visitors: 5, lastMinutes: 30 } });
  });
  await page.route(`**${base}/goals?*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill(goalsStatus === 200 ? { json: goals } : { status: goalsStatus, json: { error: "Analytics unavailable" } });
  });
  await page.route(`**${base}/events?*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill(eventsStatus === 200 ? { json: events } : { status: eventsStatus, json: { error: "Analytics unavailable" } });
  });
  await page.route(`**${base}/audience?*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill(audienceStatus === 200 ? { json: audience } : { status: audienceStatus, json: { error: "Analytics unavailable" } });
  });
  await page.route(`**${base}/site-search?*`, async (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    if (searchDelayMs) await new Promise((r) => setTimeout(r, searchDelayMs));
    // A cancelled request can't be answered.
    await route.fulfill(searchStatus === 200 ? { json: search } : { status: searchStatus, json: { error: "Analytics unavailable" } }).catch(() => {});
  });
  await page.route(`**${base}/attention?*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill(attentionStatus === 200 ? { json: attention } : { status: attentionStatus, json: { error: "Analytics unavailable" } });
  });
  // Without a catalogue (the default here) the dashboard is one page, as before Epic 1309.
  await page.route(`**${base}/reports/catalog*`, (route) => {
    calls.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
    route.fulfill(catalog ? { json: catalog } : { status: 404, json: { error: "Not found" } });
  });
  await page.route(`**${base}/reports/report?*`, (route) => {
    const url = new URL(route.request().url());
    calls.push(url.pathname + url.search);
    const id = url.searchParams.get("id");
    const report = catalog?.sections.flatMap((s) => s.reports).find((r) => r.id === id);
    route.fulfill(report ? { json: { report, ...reportResponses[id] } } : { status: 404, json: { error: "unknown report" } });
  });
  await page.route(`**${base}/reports/settings*`, (route) => {
    const req = route.request();
    calls.push(`${req.method()} ${new URL(req.url()).pathname}`);
    if (req.method() === "PUT" && saved) saved.push(JSON.parse(req.postData()));
    route.fulfill({ json: settings });
  });
  return calls;
}

for (const [bundle, base] of [["umbraco", "/umbraco/api/content-intelligence"], ["standalone", "/content-intelligence/api"]]) {
  await check(`${bundle}: renders 6 stat cards and top pages from ${base}`, async (page) => {
    const calls = await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);

    const labels = page.locator("content-intelligence-dashboard .stats .stat .label");
    await labels.first().waitFor();
    assert.deepEqual(await labels.allTextContents(), expectedLabels);
    assert.deepEqual(await page.locator("content-intelligence-dashboard .stats .stat .value").allTextContents(),
      ["1,850", "8,259", "1,700", "41.5%", "4m 28s", "72"]);
    await page.locator("content-intelligence-dashboard table.top-pages tbody tr").nth(1).waitFor();
    assert.equal(await page.locator("content-intelligence-dashboard table.top-pages tbody tr").count(), 2);
    await page.locator("content-intelligence-dashboard .live .value").waitFor();
    assert.equal(await page.locator("content-intelligence-dashboard .live .value").textContent(), "36");
    await page.locator("content-intelligence-dashboard content-intelligence-visits-chart svg").waitFor();
    await page.locator("content-intelligence-dashboard content-intelligence-sources .channel").first().waitFor();
    await page.locator("content-intelligence-dashboard .attention li").first().waitFor();
    await until(page, () => calls.includes(`${base}/sites`));
    assert.ok(calls.includes(`${base}/reports/catalog`), "the report sections are asked for");
    assert.deepEqual(calls.filter((c) => !c.includes("/reports/")).sort(), [`${base}/analytics?period=LastMonth`, `${base}/attention?period=LastMonth`, `${base}/audience?period=LastMonth`, `${base}/events?period=LastMonth`, `${base}/goals?period=LastMonth`, `${base}/live`, `${base}/site-search?period=LastMonth`, `${base}/sites`, `${base}/sources?period=LastMonth`,
      `${base}/top-pages?period=LastMonth&count=10`, `${base}/visits-over-time?period=LastMonth`]);

    if (process.env.SCREENSHOT_DIR) {
      mkdirSync(process.env.SCREENSHOT_DIR, { recursive: true });
      await page.screenshot({ path: join(process.env.SCREENSHOT_DIR, `dashboard-${bundle}.png`), fullPage: true });
    }
  });

  await check(`${bundle}: ${bundle === "umbraco" ? "sends the backoffice bearer token" : "sends no Authorization header"} on every API call`, async (page) => {
    const auth = {};
    await mockApi(page, base, { auth });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard table.top-pages tbody tr").first().waitFor();
    await page.locator("content-intelligence-dashboard .live .value").waitFor();
    await page.locator("content-intelligence-dashboard content-intelligence-visits-chart svg").waitFor();
    await page.locator("content-intelligence-dashboard content-intelligence-sources .channel").first().waitFor();
    await page.locator("content-intelligence-dashboard .attention li").first().waitFor();
    // US-1114: the Umbraco API requires BackOfficeAccess; Optimizely relies on its CMS cookie.
    const expected = bundle === "umbraco" ? "Bearer [redacted]" : null;
    assert.deepEqual(auth, {
      [`${base}/analytics`]: expected,
      [`${base}/top-pages`]: expected,
      [`${base}/live`]: expected,
      [`${base}/visits-over-time`]: expected,
      [`${base}/sources`]: expected,
      [`${base}/attention`]: expected,
      [`${base}/sites`]: expected,
      [`${base}/goals`]: expected,
      [`${base}/events`]: expected,
      [`${base}/site-search`]: expected,
      [`${base}/audience`]: expected,
      [`${base}/setup`]: expected,
      [`${base}/reports/catalog`]: expected,
    });
  });

  if (bundle === "umbraco") {
    await check("umbraco: on Umbraco 19 (no token) sends no Authorization header, only the cookie", async (page) => {
      const auth = {};
      await page.addInitScript(() => { window.__umb19 = true; });
      await mockApi(page, base, { auth });
      await page.goto(`${origin}/${bundle}.html`);
      await page.locator("content-intelligence-dashboard table.top-pages tbody tr").first().waitFor();
      assert.ok(Object.keys(auth).length > 0, "no API calls seen");
      assert.deepEqual([...new Set(Object.values(auth))], [null]);
    });
  }

  await check(`${bundle}: period picker refetches the period endpoints but not /live`, async (page) => {
    const calls = await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    calls.length = 0;

    await page.locator("content-intelligence-dashboard select").selectOption("Last7Days");
    await page.waitForFunction(() => true);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.waitForTimeout(200);
    assert.deepEqual(calls.sort(), [`${base}/analytics?period=Last7Days`, `${base}/attention?period=Last7Days`, `${base}/audience?period=Last7Days`, `${base}/events?period=Last7Days`, `${base}/goals?period=Last7Days`, `${base}/site-search?period=Last7Days`, `${base}/sources?period=Last7Days`,
      `${base}/top-pages?period=Last7Days&count=10`, `${base}/visits-over-time?period=Last7Days`]);
  });

  await check(`${bundle}: opens on Last month (US-1381)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    assert.equal(await page.locator("content-intelligence-dashboard select").inputValue(), "LastMonth");
    assert.equal(await page.locator("content-intelligence-dashboard .period-note").count(), 0);
    assert.deepEqual(await page.locator("content-intelligence-dashboard select option").allTextContents(),
      ["Today", "Yesterday", "Last 7 days", "Last 30 days", "Last week", "This month", "Last month", "Custom range"]);
  });

  await check(`${bundle}: explains that Today lags, only while Today is selected`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard select").selectOption("Today");
    const note = page.locator("content-intelligence-dashboard .period-note");
    await page.waitForFunction(() => /can lag/.test(document.querySelector("content-intelligence-dashboard")
      ?.shadowRoot?.querySelector(".period-note")?.textContent ?? ""));
    assert.match(await note.textContent(), /can lag behind the live count/);

    await page.locator("content-intelligence-dashboard select").selectOption("Yesterday");
    await note.waitFor({ state: "detached" });
  });

  await check(`${bundle}: Last 7/30 days say they end yesterday, Last week that it runs Monday to Sunday; Yesterday and the months have no note`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const select = page.locator("content-intelligence-dashboard select");
    const note = page.locator("content-intelligence-dashboard .period-note");
    for (const period of ["Last7Days", "Last30Days"]) {
      await select.selectOption(period);
      await page.waitForFunction(() => document.querySelector("content-intelligence-dashboard")
        ?.shadowRoot?.querySelector(".period-note")?.textContent === "Up to and including yesterday.");
    }
    await select.selectOption("LastWeek");
    await page.waitForFunction(() => document.querySelector("content-intelligence-dashboard")
      ?.shadowRoot?.querySelector(".period-note")?.textContent === "Monday to Sunday.");
    for (const period of ["Yesterday", "ThisMonth", "LastMonth"]) {
      await select.selectOption(period);
      await note.waitFor({ state: "detached" });
    }
  });

  await check(`${bundle}: stat cards show trends against the previous window (US-1145)`, async (page) => {
    const previous = { visits: 1700, pageViews: 8259, uniqueVisitors: 1800, bounceRate: 45, avgTimeOnSiteSeconds: 300, goalsConverted: 0 };
    await mockApi(page, base, { analytics: { ...summary, previous } });
    await page.goto(`${origin}/${bundle}.html`);
    const trends = page.locator("content-intelligence-dashboard .stat .trend");
    await trends.first().waitFor();

    assert.deepEqual((await trends.allTextContents()).map((t) => t.trim()), ["\u25b2 8.8%", "\u00b10%", "\u25bc 5.6%", "\u25bc 3.5 pp", "\u25bc 11%", "\u2013"]);
    assert.deepEqual(await trends.evaluateAll((els) => els.map((e) => e.classList[1])), ["good", "flat", "bad", "good", "bad", "flat"]);
    assert.equal(await trends.first().getAttribute("title"), "Before: 1,700");
    assert.equal(await page.locator("content-intelligence-dashboard .compare-note").textContent(), "Trends compare with the month before.");
    await page.locator("content-intelligence-dashboard select").selectOption("LastWeek");
    await page.waitForFunction(() => document.querySelector("content-intelligence-dashboard")
      ?.shadowRoot?.querySelector(".compare-note")?.textContent === "Trends compare with the week before.");
  });

  await check(`${bundle}: no trend badges or note when the comparison is missing`, async (page) => {
    await mockApi(page, base, { analytics: { ...summary, previous: null } });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    assert.equal(await page.locator("content-intelligence-dashboard .stats .trend").count(), 0); // the cards; goals have their own
    assert.equal(await page.locator("content-intelligence-dashboard .compare-note").count(), 0);
  });

  await check(`${bundle}: unique visitors are left out where Matomo has no figure, as in Matomo (US-1380)`, async (page) => {
    const previous = { ...summary, uniqueVisitors: null };
    await mockApi(page, base, { analytics: { ...summary, uniqueVisitors: null, previous },
      topPages: topPages.map((p) => ({ ...p, uniqueVisitors: null })) });
    await page.goto(`${origin}/${bundle}.html`);
    const labels = page.locator("content-intelligence-dashboard .stats .stat .label");
    await labels.first().waitFor();
    assert.deepEqual(await labels.allTextContents(), expectedLabels.filter((l) => l !== "Unique visitors"));
    assert.equal(await page.locator("content-intelligence-dashboard .stats .na").count(), 0, "no n/a");
    assert.equal(await page.locator("content-intelligence-dashboard .stat .trend").count(), 5, "the other cards keep their trends");

    const headers = page.locator("content-intelligence-dashboard table.top-pages thead th");
    await headers.first().waitFor();
    assert.deepEqual(await headers.allTextContents(), ["URL", "Page views", "Bounce rate"]);
    assert.equal(await page.locator("content-intelligence-dashboard table.top-pages .na").count(), 0);
  });

  await check(`${bundle}: with Matomo's figure, the unique visitors card and column show (US-1380)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const card = page.locator("content-intelligence-dashboard .stat").nth(2);
    await card.waitFor();
    assert.equal(await card.locator(".label").textContent(), "Unique visitors");
    assert.equal(await card.locator(".value").textContent(), "1,700");
    const headers = page.locator("content-intelligence-dashboard table.top-pages thead th");
    await headers.first().waitFor();
    assert.deepEqual(await headers.allTextContents(), ["URL", "Page views", "Unique visitors", "Bounce rate"]);
  });

  await check(`${bundle}: Refresh refetches only /live, with a loading state`, async (page) => {
    const calls = await mockApi(page, base, { liveDelayMs: 400 });
    await page.goto(`${origin}/${bundle}.html`);
    const value = page.locator("content-intelligence-dashboard .live .value");
    const button = page.locator("content-intelligence-dashboard .live button");
    await page.waitForFunction(() => document.querySelector("content-intelligence-dashboard")
      ?.shadowRoot?.querySelector(".live .value")?.textContent === "36");
    calls.length = 0;

    await button.click();
    assert.equal((await button.textContent()).trim(), "Refreshing\u2026");
    assert.ok(await button.isDisabled(), "button disabled while refreshing");
    await page.waitForFunction(() => document.querySelector("content-intelligence-dashboard")
      ?.shadowRoot?.querySelector(".live .value")?.textContent === "37");
    assert.equal((await button.textContent()).trim(), "Refresh");
    assert.deepEqual(calls, [`${base}/live`]);
    assert.equal(await value.textContent(), "37");
  });

  await check(`${bundle}: live card shows an error when /live returns 503`, async (page) => {
    await mockApi(page, base, { liveStatus: 503 });
    await page.goto(`${origin}/${bundle}.html`);
    const error = page.locator("content-intelligence-dashboard .live .error");
    await error.waitFor();
    assert.equal((await error.textContent()).trim(), "Live count unavailable: HTTP 503");
    // The period-aware cards are unaffected.
    await page.locator("content-intelligence-dashboard .stats .stat").first().waitFor();
  });

  await check(`${bundle}: visits-over-time chart draws both series with a legend and a figures table (US-1148)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const chart = page.locator("content-intelligence-dashboard content-intelligence-visits-chart");
    await chart.locator("svg").waitFor();

    assert.deepEqual((await chart.locator(".legend > span").allTextContents()).map((t) => t.trim()), ["Visits", "Page views"]);
    assert.deepEqual(await chart.locator("polyline").evaluateAll((els) => els.map((e) => e.points.length)), [3, 3]);
    assert.deepEqual(await chart.locator(".x-label").allTextContents(), ["00:00", "01:00", "02:00"]);
    assert.deepEqual(await chart.locator(".end-label").allTextContents(), ["12", "60"]);
    assert.match(await chart.locator("svg").getAttribute("aria-label"), /174 visits and 768 page views in total/);
    assert.deepEqual(await chart.locator("tbody tr").first().locator("td").allTextContents(), ["00:00", "82", "350"]);
    assert.equal(await chart.locator("tbody tr").count(), 3);
  });

  await check(`${bundle}: chart readout follows the pointer and the arrow keys`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const chart = page.locator("content-intelligence-dashboard content-intelligence-visits-chart");
    const svg = chart.locator("svg");
    await svg.waitFor();
    await svg.scrollIntoViewIfNeeded(); // the mouse can only point at what is on screen
    const box = await svg.boundingBox();

    await page.mouse.move(box.x + box.width - 60, box.y + 100);
    const tooltip = chart.locator(".tooltip");
    assert.equal((await tooltip.textContent()).replace(/\s+/g, " ").trim(), "02:00 12 Visits 60 Page views");
    assert.equal(await chart.locator("circle.dot").count(), 2);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 200);
    await tooltip.waitFor({ state: "detached" });

    await svg.focus();
    await page.keyboard.press("ArrowRight");
    assert.match(await tooltip.textContent(), /00:00\s+82 Visits\s+350 Page views/);
    await page.keyboard.press("End");
    assert.match(await tooltip.textContent(), /02:00/);
    await page.keyboard.press("Escape");
    await tooltip.waitFor({ state: "detached" });
  });

  await check(`${bundle}: daily chart labels days; an empty period says so`, async (page) => {
    const days = { interval: "day", points: [{ start: "2026-10-29T00:00", visits: 1915, pageViews: 8542 }, { start: "2026-10-30T00:00", visits: 1920, pageViews: 8562 }] };
    let visits = days;
    await mockApi(page, base, { visits: { get interval() { return visits.interval; }, get points() { return visits.points; } } });
    await page.goto(`${origin}/${bundle}.html`);
    const chart = page.locator("content-intelligence-dashboard content-intelligence-visits-chart");
    await chart.locator("svg").waitFor();
    assert.deepEqual(await chart.locator(".x-label").allTextContents(), ["29 Oct", "30 Oct"]);
    assert.deepEqual(await chart.locator(".axis-text:not(.x-label)").allTextContents(), ["0", "5K", "10K"]);

    visits = { interval: "day", points: days.points.map((p) => ({ ...p, visits: 0, pageViews: 0 })) };
    await page.locator("content-intelligence-dashboard select").selectOption("Last7Days");
    await chart.locator(".no-visits").waitFor();
    assert.equal(await chart.locator(".no-visits").textContent(), "No visits in this period.");
  });

  await check(`${bundle}: chart shows its own error; the cards are unaffected`, async (page) => {
    await mockApi(page, base, { visitsStatus: 503 });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard p.error").waitFor();
    assert.equal((await page.locator("content-intelligence-dashboard p.error").textContent()).trim(), "Could not load visits over time: HTTP 503");
    await page.locator("content-intelligence-dashboard .stats .stat").first().waitFor();
  });

  await check(`${bundle}: Matomo's time limit says what to try, not "HTTP 503" (US-1382)`, async (page) => {
    await mockApi(page, base);
    await page.route(`**${base}/visits-over-time?*`, timeLimit);
    await page.goto(`${origin}/${bundle}.html`);
    const error = page.locator("content-intelligence-dashboard p.error");
    await error.waitFor();
    assert.equal((await error.textContent()).trim(), `Could not load visits over time: ${TIME_LIMIT_MESSAGE}`);
  });

  await check(`${bundle}: traffic sources show channel bars by visits, top websites, and no campaigns (US-1151)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const sources = page.locator("content-intelligence-dashboard content-intelligence-sources");
    await sources.locator(".channel").first().waitFor();
    assert.deepEqual(await sources.locator(".channel .name").allTextContents(),
      ["Direct", "Search engines", "Websites", "Social networks", "Campaigns"]);
    assert.deepEqual((await sources.locator(".channel .figure").allTextContents()).map((t) => t.trim()),
      ["40.0% (80)", "30.0% (60)", "20.0% (40)", "10.0% (20)", "0.0% (0)"]);
    // Bars are scaled to the biggest channel.
    const widths = await sources.locator(".bar").evaluateAll((els) => els.map((e) => e.style.width));
    assert.deepEqual(widths, ["100%", "75%", "50%", "25%", "0%"]);
    assert.equal(await sources.locator(".total").textContent(), "200 visits in total.");
    assert.deepEqual(await sources.locator(".websites li .name").allTextContents(), ["www.producthunt.com", "medium.com"]);
    assert.equal(await sources.locator(".campaigns .empty").textContent(), "No campaign visits in this period.");

    if (process.env.SCREENSHOT_DIR) {
      await sources.screenshot({ path: join(process.env.SCREENSHOT_DIR, `sources-${bundle}.png`) });
    }
  });

  await check(`${bundle}: AI assistants are a channel and a top list (US-1216)`, async (page) => {
    const withAi = {
      ...trafficSources,
      totalVisits: 210,
      channels: [...trafficSources.channels.slice(0, 4), { channel: "aiassistants", visits: 10, share: 4.8 }, trafficSources.channels[4]],
      aiAssistants: [{ name: "ChatGPT", visits: 7 }, { name: "Perplexity", visits: 3 }],
      aiAssistantsAvailable: true,
    };
    await mockApi(page, base, { sources: withAi });
    await page.goto(`${origin}/${bundle}.html`);
    const sources = page.locator("content-intelligence-dashboard content-intelligence-sources");
    await sources.locator(".channel").first().waitFor();
    assert.ok((await sources.locator(".channel .name").allTextContents()).includes("AI assistants"));
    assert.equal((await sources.locator('[data-channel="aiassistants"] .figure').textContent()).trim(), "4.8% (10)");
    assert.deepEqual(await sources.locator(".ai-assistants li .name").allTextContents(), ["ChatGPT", "Perplexity"]);
    assert.equal(await sources.locator(".ai-unavailable").count(), 0);
  });

  await check(`${bundle}: a Matomo that can't report AI assistants says so, never a zero (US-1216)`, async (page) => {
    await mockApi(page, base, { sources: { ...trafficSources, aiAssistants: [], aiAssistantsAvailable: false } });
    await page.goto(`${origin}/${bundle}.html`);
    const sources = page.locator("content-intelligence-dashboard content-intelligence-sources");
    await sources.locator(".ai-unavailable").waitFor();
    assert.equal(await sources.locator(".ai-unavailable").textContent(), "Not reported by this Matomo (AI assistants need Matomo 5.5 or later).");
    assert.equal(await sources.locator('[data-channel="aiassistants"]').count(), 0);
  });

  await check(`${bundle}: an API without AI assistant fields shows nothing extra (US-1216)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const sources = page.locator("content-intelligence-dashboard content-intelligence-sources");
    await sources.locator(".channel").first().waitFor();
    assert.equal(await sources.locator(".ai-assistants, .ai-unavailable").count(), 0);
  });

  await check(`${bundle}: no AI assistant visits yet reads as such (US-1216)`, async (page) => {
    await mockApi(page, base, { sources: { ...trafficSources, aiAssistants: [], aiAssistantsAvailable: true } });
    await page.goto(`${origin}/${bundle}.html`);
    const empty = page.locator("content-intelligence-dashboard content-intelligence-sources .ai-assistants .empty");
    await empty.waitFor();
    assert.equal(await empty.textContent(), "No visits from AI assistants in this period.");
  });

  await check(`${bundle}: traffic sources show their own error; the cards are unaffected (US-1151)`, async (page) => {
    await mockApi(page, base, { sourcesStatus: 503 });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard p.error").waitFor();
    assert.equal((await page.locator("content-intelligence-dashboard p.error").textContent()).trim(), "Could not load traffic sources: HTTP 503");
    await page.locator("content-intelligence-dashboard .stats .stat").first().waitFor();
    await page.locator("content-intelligence-dashboard content-intelligence-visits-chart svg").waitFor();
  });

  await check(`${bundle}: a period without visits says so instead of empty bars (US-1151)`, async (page) => {
    const none = { ...trafficSources, totalVisits: 0, channels: trafficSources.channels.map((c) => ({ ...c, visits: 0, share: 0 })), websites: [] };
    await mockApi(page, base, { sources: none });
    await page.goto(`${origin}/${bundle}.html`);
    const sources = page.locator("content-intelligence-dashboard content-intelligence-sources");
    await sources.locator(".no-sources").waitFor();
    assert.equal(await sources.locator(".no-sources").textContent(), "No visits in this period.");
    assert.equal(await sources.locator(".channel").count(), 0);
  });

  await check(`${bundle}: lists the pages that need attention, worst first, with badge, link and main reason (US-1215)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const rows = page.locator("content-intelligence-dashboard .attention li");
    await rows.first().waitFor();

    assert.equal(await rows.count(), 2);
    assert.deepEqual(await rows.evaluateAll((els) => els.map((e) => e.dataset.level)), ["needsAttention", "watch"]);
    assert.deepEqual((await rows.locator(".status-badge").allTextContents()).map((t) => t.trim()), ["!Needs attention", "\u25cfWatch"]);
    assert.equal(await rows.first().locator("a").getAttribute("href"), "/umbraco/section/content/workspace/document/edit/k1");
    assert.equal(await rows.nth(1).locator("a").count(), 0, "no link where the CMS couldn't resolve the page");
    assert.equal(await rows.nth(1).locator(".page").textContent(), "/pricing/");
    assert.deepEqual(await rows.locator(".reason").allTextContents(),
      ["Visits down 100% vs the previous 30 days.", "Bounce rate 52% is 12 points above the site's 40%."]);
    assert.equal(await page.locator("content-intelligence-dashboard .attention-note").textContent().then((t) => t.trim()),
      "Based on the 72 most visited pages in this period and the one before.");
  });

  await check(`${bundle}: says so when no page needs attention, or there was nothing to judge (US-1215)`, async (page) => {
    let attention = { covered: 40, pages: [] };
    await mockApi(page, base, { attention: { get covered() { return attention.covered; }, get pages() { return attention.pages; } } });
    await page.goto(`${origin}/${bundle}.html`);
    const note = page.locator("content-intelligence-dashboard .attention-note");
    await note.waitFor();
    assert.equal((await note.textContent()).trim(), "None of the 40 most visited pages in this period and the one before needs attention.");
    assert.equal(await page.locator("content-intelligence-dashboard .attention").count(), 0);

    attention = { covered: 0, pages: [] };
    await page.locator("content-intelligence-dashboard select").selectOption("Last7Days");
    await page.locator("content-intelligence-dashboard .attention-empty").waitFor();
    assert.equal(await page.locator("content-intelligence-dashboard .attention-empty").textContent(), "No page traffic to judge in this period.");
  });

  await check(`${bundle}: the attention list shows its own error; the cards are unaffected (US-1215)`, async (page) => {
    await mockApi(page, base, { attentionStatus: 503 });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.waitForFunction(() => /Could not load pages that need attention: HTTP 503/.test(
      document.querySelector("content-intelligence-dashboard")?.shadowRoot?.textContent ?? ""));
    assert.equal(await page.locator("content-intelligence-dashboard .stat").count(), 6);
  });

  await check(`${bundle}: a custom range asks every period endpoint for its dates, but not /live (US-1211)`, async (page) => {
    const calls = await mockApi(page, base, { analytics: { ...summary, previous: { ...summary } } });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.locator("content-intelligence-dashboard .attention li").first().waitFor();
    calls.length = 0;

    await page.locator("content-intelligence-dashboard select").selectOption("Custom");
    const [from, to] = [day(-30), day(-1)];
    assert.equal(await page.locator("content-intelligence-dashboard .range-from").inputValue(), from);
    assert.equal(await page.locator("content-intelligence-dashboard .range-to").inputValue(), to);
    await until(page, () => calls.length === 9);
    const q = `from=${from}&to=${to}`;
    assert.deepEqual(calls.sort(), [`${base}/analytics?${q}`, `${base}/attention?${q}`, `${base}/audience?${q}`, `${base}/events?${q}`, `${base}/goals?${q}`, `${base}/site-search?${q}`, `${base}/sources?${q}`,
      `${base}/top-pages?${q}&count=10`, `${base}/visits-over-time?${q}`]);
    assert.equal(await page.locator("content-intelligence-dashboard .period-note").textContent(), "Days in the analytics site's time zone.");
    await page.waitForFunction(() => document.querySelector("content-intelligence-dashboard")
      ?.shadowRoot?.querySelector(".compare-note")?.textContent === "Trends compare with the 30 days before.");
  });

  await check(`${bundle}: an invalid custom range says why and asks for nothing (US-1211)`, async (page) => {
    const calls = await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard select").selectOption("Custom");
    await until(page, () => calls.filter((c) => c.includes("from=")).length >= 6);
    await page.waitForTimeout(200);
    calls.length = 0;

    const fromInput = page.locator("content-intelligence-dashboard .range-from");
    for (const [value, error] of [
      [day(1), "The start date is after the end date."],
      [day(-400), "A custom range covers at most 366 days."],
    ]) {
      await fromInput.fill(value);
      await fromInput.dispatchEvent("change");
      await page.waitForFunction((text) => document.querySelector("content-intelligence-dashboard")
        ?.shadowRoot?.querySelector(".range-error")?.textContent === text, error);
    }
    await page.waitForTimeout(300);
    assert.deepEqual(calls, [], "no requests for an invalid range");

    await fromInput.fill(day(-7));
    await fromInput.dispatchEvent("change");
    // fill() may fire its own change event too, so count endpoints, not requests.
    const q = `from=${day(-7)}&to=${day(-1)}`;
    await until(page, () => new Set(calls.map((c) => c.split("?")[0])).size === 9);
    assert.ok(calls.every((c) => c.includes(q)), calls.join("\n"));
    assert.equal(await page.locator("content-intelligence-dashboard .range-error").count(), 0);
  });

  await check(`${bundle}: a slow answer for an earlier period never overwrites the newer period's cards and top pages`, async (page) => {
    await mockApi(page, base);
    // Last 7 days answers slowly with other figures; Yesterday answers at once.
    await page.route(`**${base}/analytics?period=Last7Days`, async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      route.fulfill({ json: { ...summary, visits: 7777 } });
    });
    await page.route(`**${base}/top-pages?period=Last7Days*`, async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      route.fulfill({ json: [{ ...topPages[0], url: "https://example.test/stale" }] });
    });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    const select = page.locator("content-intelligence-dashboard select");
    await select.selectOption("Last7Days");
    await select.selectOption("Yesterday");
    await page.waitForTimeout(1200);

    assert.equal(await page.locator("content-intelligence-dashboard .stat .value").first().textContent(), "1,850");
    assert.ok(!(await page.locator("content-intelligence-dashboard table.top-pages").textContent()).includes("/stale"));
  });

  const twoSites = [{ key: "main", name: "Main site", isDefault: true }, { key: "shop", name: "Shop", isDefault: false }];

  await check(`${bundle}: no site selector with a single site (US-1213)`, async (page) => {
    const calls = await mockApi(page, base, { sites: [{ key: "3", name: "3", isDefault: true }] });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await until(page, () => calls.includes(`${base}/sites`));
    assert.equal(await page.locator("content-intelligence-dashboard .site-select").count(), 0);
    assert.ok(calls.every((c) => !c.includes("site=")), "single-site requests carry no site");
  });

  await check(`${bundle}: the site selector shows every site and refetches all figures, live too, for the chosen one (US-1213)`, async (page) => {
    const calls = await mockApi(page, base, { sites: twoSites });
    await page.goto(`${origin}/${bundle}.html`);
    const select = page.locator("content-intelligence-dashboard .site-select");
    await select.waitFor();
    assert.deepEqual((await select.locator("option").allTextContents()).map((t) => t.trim()), ["Main site", "Shop"]);
    assert.equal(await select.inputValue(), "", "the default site is selected");
    await page.locator("content-intelligence-dashboard .attention li").first().waitFor();
    calls.length = 0;

    await select.selectOption({ label: "Shop" });
    const figures = () => calls.filter((c) => !c.includes("/reports/"));
    await until(page, () => figures().length === 10);
    assert.ok(calls.includes(`${base}/reports/catalog?site=shop`), "the shop's report sections are asked for");
    assert.deepEqual(figures().sort(), [`${base}/analytics?period=LastMonth&site=shop`, `${base}/attention?period=LastMonth&site=shop`, `${base}/audience?period=LastMonth&site=shop`,
      `${base}/events?period=LastMonth&site=shop`, `${base}/goals?period=LastMonth&site=shop`,
      `${base}/live?site=shop`, `${base}/site-search?period=LastMonth&site=shop`, `${base}/sources?period=LastMonth&site=shop`, `${base}/top-pages?period=LastMonth&site=shop&count=10`,
      `${base}/visits-over-time?period=LastMonth&site=shop`]);
    await page.waitForFunction(() => document.querySelector("content-intelligence-dashboard")?.shadowRoot?.querySelector(".live .value")?.textContent === "5");

    calls.length = 0;
    await select.selectOption({ label: "Main site" });
    await until(page, () => figures().length === 10);
    assert.ok(calls.every((c) => !c.includes("site=")), "back on the default site: no site parameter");
  });

  await check(`${bundle}: goals list each goal with conversions, rate, revenue and change, totals with their trend (US-1217)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const goals = page.locator("content-intelligence-dashboard content-intelligence-goals");
    await goals.locator("tbody tr").first().waitFor();
    assert.equal((await goals.locator(".summary").textContent()).replace(/\s+/g, " ").trim(), "30 conversions\u25bc 3.2% \u00b7 1.50% conversion rate \u00b7 4,250.00 revenue");
    const rows = await goals.locator("tbody tr").evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((td) => td.textContent.replace(/\s+/g, " ").trim())));
    assert.deepEqual(rows, [["Ecommerce orders", "21\u25bc 16%", "1.05%", "4,250.00"], ["Contact form", "9\u25b2 50%", "0.45%", "0.00"]]);
    assert.equal(await goals.locator(".no-goals, .no-goals-hint").count(), 0);
  });

  await check(`${bundle}: a site without goals gets a hint where to set them up, not zeros (US-1217)`, async (page) => {
    await mockApi(page, base, { goals: { configured: false, conversions: 0, conversionRate: 0, revenue: 0, goals: [], previous: null } });
    await page.goto(`${origin}/${bundle}.html`);
    const hint = page.locator("content-intelligence-dashboard content-intelligence-goals .no-goals");
    await hint.waitFor();
    assert.match(await hint.textContent(), /No goals are set up in Matomo for this site\. Set them up in Matomo under Goals → Manage goals/);
    assert.equal(await page.locator("content-intelligence-dashboard content-intelligence-goals table").count(), 0);
  });

  await check(`${bundle}: a shop without other goals shows its orders and the hint (US-1217)`, async (page) => {
    await mockApi(page, base, { goals: { ...goalsResponse, configured: false, goals: [goalsResponse.goals[0]] } });
    await page.goto(`${origin}/${bundle}.html`);
    const goals = page.locator("content-intelligence-dashboard content-intelligence-goals");
    await goals.locator(".no-goals-hint").waitFor();
    assert.deepEqual(await goals.locator("tbody .name").allTextContents(), ["Ecommerce orders"]);
  });

  await check(`${bundle}: goals show their own error; the cards are unaffected (US-1217)`, async (page) => {
    await mockApi(page, base, { goalsStatus: 503 });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.waitForFunction(() => /Could not load goals: HTTP 503/.test(document.querySelector("content-intelligence-dashboard")?.shadowRoot?.textContent ?? ""));
  });

  await check(`${bundle}: events list the top categories and actions with their change, and the top names (US-1218)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const events = page.locator("content-intelligence-dashboard content-intelligence-events");
    await events.locator("table.events tbody tr").first().waitFor();
    assert.equal((await events.locator(".summary").textContent()).replace(/\s+/g, " ").trim(), "1,200 events\u25b2 20%");
    const rows = await events.locator("table.events tbody tr").evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((td) => td.textContent.replace(/\s+/g, " ").trim())));
    assert.deepEqual(rows, [["UI", "Accordion Click", "500\u25b2 25%", "450", "0"], ["Engagement", "Scroll", "100\u25bc 20%", "90", "3,650"]]);
    assert.deepEqual(await events.locator("table.names tbody td:first-child").allTextContents(), ["FAQ Section", "Product Demo"]);
    assert.equal(await events.locator(".highlighted-total, .tag, .no-events").count(), 0);
  });

  await check(`${bundle}: highlighted event categories are tagged and totalled with their trend (US-1218)`, async (page) => {
    await mockApi(page, base, { events: {
      ...eventsResponse, highlightCategories: ["Form"], highlightedEvents: 40, previous: { total: 1000, highlightedEvents: 30 },
      events: [...eventsResponse.events, { category: "Form", action: "Submit", events: 40, visits: 38, value: 0, highlighted: true, previousEvents: 30 }],
    } });
    await page.goto(`${origin}/${bundle}.html`);
    const events = page.locator("content-intelligence-dashboard content-intelligence-events");
    await events.locator("table.events tbody tr").first().waitFor();
    assert.equal((await events.locator(".summary").textContent()).replace(/\s+/g, " ").trim(), "1,200 events\u25b2 20% \u00b7 40 Form\u25b2 33%");
    const highlighted = events.locator("tbody tr.highlighted");
    assert.equal(await highlighted.count(), 1);
    assert.equal((await highlighted.locator(".category").textContent()).replace(/\s+/g, " ").trim(), "Formconversion-like");
  });

  await check(`${bundle}: no events recorded gets a hint, not zeros (US-1218)`, async (page) => {
    await mockApi(page, base, { events: { total: 0, highlightCategories: [], highlightedEvents: 0, events: [], names: [], previous: null } });
    await page.goto(`${origin}/${bundle}.html`);
    const hint = page.locator("content-intelligence-dashboard content-intelligence-events .no-events");
    await hint.waitFor();
    assert.match(await hint.textContent(), /No events were recorded in this period\. Events come from Matomo event tracking/);
    assert.equal(await page.locator("content-intelligence-dashboard content-intelligence-events table").count(), 0);
  });

  await check(`${bundle}: events show their own error; the cards are unaffected (US-1218)`, async (page) => {
    await mockApi(page, base, { eventsStatus: 503 });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.waitForFunction(() => /Could not load events: HTTP 503/.test(document.querySelector("content-intelligence-dashboard")?.shadowRoot?.textContent ?? ""));
  });

  await check(`${bundle}: site search lists keywords, searches that found nothing as content gaps, and pages after a search (US-1219)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const search = page.locator("content-intelligence-dashboard content-intelligence-site-search");
    await search.locator("table.keywords tbody tr").first().waitFor();
    // Fewer searches that found nothing is good news.
    assert.equal((await search.locator(".summary").textContent()).replace(/\s+/g, " ").trim(), "500 searches\u25b2 25% \u00b7 25 found nothing\u25bc 50%");
    assert.equal(await search.locator(".no-result-total .trend.good").count(), 1);
    const rows = (table) => search.locator(`table.${table} tbody tr`).evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((td) => td.textContent.trim())));
    assert.deepEqual(await rows("keywords"), [["pricing", "120", "30%"], ["contact", "80", "46%"]]);
    assert.deepEqual(await rows("no-results"), [["refund", "25", "60%"]]);
    assert.match(await search.locator("table.no-results").locator("xpath=..").textContent(), /Possible content gaps/);
    assert.deepEqual(await rows("pages-after"), [["Pricing", "70"]]);
  });

  await check(`${bundle}: changing the period cancels the previous period's pending requests`, async (page) => {
    await mockApi(page, base, { searchDelayMs: 3000 });
    const cancelled = [];
    page.on("requestfailed", (r) => cancelled.push(new URL(r.url()).pathname + new URL(r.url()).search));
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();

    await page.locator("content-intelligence-dashboard select").selectOption("Last7Days");
    await until(page, () => cancelled.includes(`${base}/site-search?period=LastMonth`));
    const search = page.locator("content-intelligence-dashboard content-intelligence-site-search");
    await search.locator("table.keywords tbody tr").first().waitFor();
    assert.deepEqual(cancelled.filter((c) => !c.includes("/reports/")), [`${base}/site-search?period=LastMonth`], "only the slow, stale request");
  });

  await check(`${bundle}: site search tracking that is off says where to turn it on, not zeros (US-1219)`, async (page) => {
    await mockApi(page, base, { search: { enabled: false, searches: 0, keywords: [], noResultSearches: 0, noResultKeywords: [], pagesAfterSearch: null, previous: null } });
    await page.goto(`${origin}/${bundle}.html`);
    const off = page.locator("content-intelligence-dashboard content-intelligence-site-search .search-off");
    await off.waitFor();
    assert.match(await off.textContent(), /Site search tracking is off in Matomo for this site\. Turn it on in Matomo under Administration → Websites → Manage/);
    assert.equal(await page.locator("content-intelligence-dashboard content-intelligence-site-search table").count(), 0);
  });

  await check(`${bundle}: site search says when every search found something, and when pages after a search aren't reported (US-1219)`, async (page) => {
    await mockApi(page, base, { search: { ...searchResponse, noResultSearches: 0, noResultKeywords: [], pagesAfterSearch: null } });
    await page.goto(`${origin}/${bundle}.html`);
    const search = page.locator("content-intelligence-dashboard content-intelligence-site-search");
    await search.locator(".none-without-results").waitFor();
    assert.equal(await search.locator(".pages-unavailable").textContent(), "Matomo couldn't report the pages opened after a search for this period.");
  });

  await check(`${bundle}: site search shows its own error; the cards are unaffected (US-1219)`, async (page) => {
    await mockApi(page, base, { searchStatus: 503 });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.waitForFunction(() => /Could not load site search: HTTP 503/.test(document.querySelector("content-intelligence-dashboard")?.shadowRoot?.textContent ?? ""));
  });

  await check(`${bundle}: devices and locations list each dimension as bars with its share of visits (US-1221)`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    const el = page.locator("content-intelligence-dashboard content-intelligence-audience");
    await el.locator(".device-types li").first().waitFor();
    assert.equal((await el.locator(".total").textContent()).replace(/\s+/g, " ").trim(), "Share of 200 visits.");
    const rows = (cls) => el.locator(`.${cls} li`).evaluateAll((lis) => lis.map((li) => [li.querySelector(".name").textContent, li.querySelector(".figure").textContent]));
    assert.deepEqual(await rows("device-types"), [["Desktop", "75.0%"], ["Smartphone", "25.0%"]]);
    assert.deepEqual(await rows("browsers"), [["Chrome", "60.0%"]]);
    assert.deepEqual(await rows("operating-systems"), [["Windows", "45.0%"]]);
    assert.deepEqual(await rows("countries"), [["Sweden", "50.0%"], ["Norway", "20.0%"]]);
    assert.deepEqual(await rows("regions"), [["Stockholm, Sweden", "30.0%"]]);
    assert.equal(await el.locator(".countries li").first().getAttribute("title"), "100 visits");
  });

  await check(`${bundle}: devices and locations without regions or visits say so plainly (US-1221)`, async (page) => {
    await mockApi(page, base, { audience: { ...audienceResponse, regions: [] } });
    await page.goto(`${origin}/${bundle}.html`);
    const el = page.locator("content-intelligence-dashboard content-intelligence-audience");
    await el.locator(".countries li").first().waitFor();
    assert.equal(await el.locator(".regions").count(), 0, "no empty Region list");

    await page.unrouteAll({ behavior: "ignoreErrors" });
    await mockApi(page, base, { audience: { visits: 0, deviceTypes: [], browsers: [], operatingSystems: [], countries: [], regions: [] } });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard content-intelligence-audience .no-visits").waitFor();
  });

  await check(`${bundle}: shows an error when the API returns 503`, async (page) => {
    await mockApi(page, base, { analyticsStatus: 503 });
    await page.goto(`${origin}/${bundle}.html`);
    const error = page.locator("content-intelligence-dashboard p.error");
    await error.first().waitFor();
    assert.equal((await error.first().textContent()).trim(), "Could not load analytics: HTTP 503");
  });
}

// --- Page Insights panel (US-671, US-1136) ---------------------------------------------

const pageFigures = { url: "/about/", hasData: true, pageViews: 120, visits: 90, bounceRate: 35, avgTimeOnPageSeconds: 64, exitRate: 41.5 };

const pageVisits = {
  interval: "day",
  points: [{ start: "2026-11-03T00:00", visits: 4, pageViews: 5 }, { start: "2026-11-04T00:00", visits: 0, pageViews: 0 }],
};

/** Mocks {base}/page, its {base}/visits-over-time (in calls.visits) and {base}/sources (in calls.sources); returns the requested query strings and Authorization headers. */
async function mockPage(page, base, { status = 200, body = pageFigures, visits = pageVisits, sources = trafficSources, sourcesDelayMs = 0,
  sites = [], documentSite = null, goals = goalsResponse, goalsDelayMs = 0, events = eventsResponse, eventsDelayMs = 0, flow = flowResponse, flowStatus = 200, audience = audienceResponse } = {}) {
  const calls = [];
  calls.audience = [];
  await page.route(`**${base}/audience?*`, (route) => {
    calls.audience.push(new URL(route.request().url()).search);
    route.fulfill({ json: audience });
  });
  calls.flow = [];
  await page.route(`**${base}/page-flow?*`, (route) => {
    calls.flow.push(new URL(route.request().url()).search);
    route.fulfill(flowStatus === 200 ? { json: flow }
      : { status: flowStatus, json: { error: "Analytics unavailable", detail: "Matomo couldn't build the page flow for this period in time; a shorter period may work." } });
  });
  calls.events = [];
  await page.route(`**${base}/events?*`, async (route) => {
    calls.events.push(new URL(route.request().url()).search);
    if (eventsDelayMs) await new Promise((r) => setTimeout(r, eventsDelayMs));
    route.fulfill({ json: events });
  });
  calls.goals = [];
  await page.route(`**${base}/goals?*`, async (route) => {
    calls.goals.push(new URL(route.request().url()).search);
    if (goalsDelayMs) await new Promise((r) => setTimeout(r, goalsDelayMs));
    route.fulfill({ json: goals });
  });
  calls.visits = [];
  calls.sources = [];
  calls.documentSite = [];
  await page.route(`**${base}/sites`, (route) => route.fulfill({ json: sites }));
  await page.route(`**${base}/setup`, (route) => route.fulfill({ json: { configured: true, problems: [] } }));
  await page.route(`**${base}/document-site?*`, (route) => {
    calls.documentSite.push(new URL(route.request().url()).search);
    route.fulfill({ json: documentSite });
  });
  await page.route(`**${base}/sources?*`, async (route) => {
    calls.sources.push(new URL(route.request().url()).search);
    if (sourcesDelayMs) await new Promise((r) => setTimeout(r, sourcesDelayMs));
    route.fulfill({ json: sources });
  });
  await page.route(`**${base}/visits-over-time?*`, (route) => {
    calls.visits.push(new URL(route.request().url()).search);
    route.fulfill({ json: visits });
  });
  await page.route(`**${base}/page?*`, (route) => {
    const url = new URL(route.request().url());
    calls.push({ query: url.search, auth: route.request().headers().authorization ?? null });
    route.fulfill(status === 200 ? { json: body } : { status, json: { error: "Analytics unavailable" } });
  });
  return calls;
}

/** Opens the panel for `url` (Umbraco: as the document's only URL; "" = unpublished). */
async function openPanel(page, bundle, url, { urls } = {}) {
  if (bundle === "umbraco") {
    await page.addInitScript((ci) => { window.__ci = ci; },
      { unique: "doc-1", culture: "sv", urls: urls ?? (url ? [{ culture: null, url }] : []) });
    await page.goto(`${origin}/umbraco-page.html`);
  } else {
    await page.goto(`${origin}/standalone-page.html?url=${encodeURIComponent(url)}`);
  }
}

const panel = "content-intelligence-page-insights";
const expectedPageLabels = ["Page views", "Visits", "Bounce rate", "Avg. time on page", "Exit rate"];

for (const [bundle, base] of [["umbraco", "/umbraco/api/content-intelligence"], ["standalone", "/content-intelligence/api"]]) {
  await check(`${bundle} panel: shows the page's 5 figures, with no tabs (US-1177)`, async (page) => {
    const calls = await mockPage(page, base);
    await openPanel(page, bundle, "/about/");

    await page.locator(`${panel} .stat .label`).first().waitFor();
    assert.deepEqual(await page.locator(`${panel} .stat .label`).allTextContents(), expectedPageLabels);
    assert.deepEqual(await page.locator(`${panel} .stat .value`).allTextContents(), ["120", "90", "35.0%", "1m 4s", "41.5%"]);
    assert.equal(await page.locator(`${panel} .page-url`).textContent(), "/about/");
    assert.deepEqual(calls.map((c) => c.query), ["?url=%2Fabout%2F&period=LastMonth"]);
    assert.equal(calls[0].auth, bundle === "umbraco" ? "Bearer [redacted]" : null);

    assert.equal(await page.locator(`${panel} [role="tablist"], ${panel} [role="tab"]`).count(), 0);
    assert.doesNotMatch(await page.locator(panel).evaluate((el) => el.shadowRoot.textContent), /SEO|Accessibility|\bAI\b|soon/);
  });

  await check(`${bundle} panel: opens on Last month (US-1381)`, async (page) => {
    await mockPage(page, base);
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .stat`).first().waitFor();
    assert.equal(await page.locator(`${panel} select`).inputValue(), "LastMonth");
    assert.equal(await page.locator(`${panel} .period-note`).count(), 0);
  });

  await check(`${bundle} panel: period picker refetches the page for that period`, async (page) => {
    const calls = await mockPage(page, base);
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .stat`).first().waitFor();

    await page.locator(`${panel} select`).selectOption("Yesterday");
    await page.locator(`${panel} .period-note`).waitFor({ state: "detached" });
    await until(page, () => calls.length === 2);
    assert.deepEqual(calls.map((c) => c.query), ["?url=%2Fabout%2F&period=LastMonth", "?url=%2Fabout%2F&period=Yesterday"]);
  });

  await check(`${bundle} panel: page figures show trends; exit rate up is bad (US-1145)`, async (page) => {
    const previous = { pageViews: 100, visits: 90, bounceRate: 40, avgTimeOnPageSeconds: 64, exitRate: 40 };
    await mockPage(page, base, { body: { ...pageFigures, previous } });
    await openPanel(page, bundle, "/about/");
    const trends = page.locator(`${panel} .stat .trend`);
    await trends.first().waitFor();
    assert.deepEqual((await trends.allTextContents()).map((t) => t.trim()), ["\u25b2 20%", "\u00b10%", "\u25bc 5 pp", "\u00b10%", "\u25b2 1.5 pp"]);
    assert.deepEqual(await trends.evaluateAll((els) => els.map((e) => e.classList[1])), ["good", "flat", "good", "flat", "bad"]);
    await page.locator(`${panel} select`).selectOption("Last7Days");
    await page.waitForFunction(() => document.querySelector("content-intelligence-page-insights")
      ?.shadowRoot?.querySelector(".compare-note")?.textContent === "Trends compare with the 7 days before.");
  });

  await check(`${bundle} panel: daily chart for multi-day periods only (US-1148)`, async (page) => {
    const calls = await mockPage(page, base);
    await openPanel(page, bundle, "/about/");
    const chart = page.locator(`${panel} content-intelligence-visits-chart`);
    await chart.locator("svg").waitFor();
    assert.deepEqual(await chart.locator(".x-label").allTextContents(), ["3 Nov", "4 Nov"]);
    assert.deepEqual(calls.visits, ["?url=%2Fabout%2F&period=LastMonth"]);

    await page.locator(`${panel} select`).selectOption("Yesterday");
    await chart.waitFor({ state: "detached" });
    assert.equal(calls.visits.length, 1);

    await page.locator(`${panel} select`).selectOption("Last7Days");
    await chart.locator("svg").waitFor();
    assert.deepEqual(calls.visits, ["?url=%2Fabout%2F&period=LastMonth", "?url=%2Fabout%2F&period=Last7Days"]);
  });

  await check(`${bundle} panel: shows where the visits that started on the page came from (US-1151)`, async (page) => {
    const calls = await mockPage(page, base);
    await openPanel(page, bundle, "/about/");
    const sources = page.locator(`${panel} content-intelligence-sources`);
    await sources.locator(".channel").first().waitFor();
    assert.equal(await sources.locator(".total").textContent(), "200 visits started on this page.");
    assert.equal(await sources.locator(".channel .name").first().textContent(), "Direct");
    assert.deepEqual(calls.sources, ["?url=%2Fabout%2F&period=LastMonth"]);

    await page.locator(`${panel} select`).selectOption("Last7Days");
    await until(page, () => calls.sources.length === 2);
    await sources.locator(".channel").first().waitFor();
    assert.deepEqual(calls.sources, ["?url=%2Fabout%2F&period=LastMonth", "?url=%2Fabout%2F&period=Last7Days"]);
  });

  await check(`${bundle} panel: a slow first sources request shows loading, then the figures (US-1151)`, async (page) => {
    await mockPage(page, base, { sourcesDelayMs: 1500 });
    await openPanel(page, bundle, "/about/");
    const loading = page.locator(`${panel} .sources-loading`);
    await loading.waitFor();
    assert.match(await loading.textContent(), /first time for a page can take a few seconds/);
    assert.equal(await page.locator(`${panel} p.error`).count(), 0);
    await page.locator(`${panel} content-intelligence-sources .channel`).first().waitFor();
    assert.equal(await loading.count(), 0);
  });

  await check(`${bundle} panel: moved while loading, the panel loads again instead of showing errors (US-1357)`, async (page) => {
    const calls = await mockPage(page, base, { sourcesDelayMs: 1500 });
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .sources-loading`).waitFor();
    await page.evaluate((tag) => {
      const el = document.querySelector(tag);
      const parent = el.parentNode;
      parent.removeChild(el);
      parent.appendChild(el);
    }, panel);
    await until(page, () => calls.sources.length === 2);
    await page.locator(`${panel} content-intelligence-sources .channel`).first().waitFor();
    assert.equal(await page.locator(`${panel} p.error`).count(), 0);
    assert.doesNotMatch(await page.locator(panel).textContent(), /Could not load|aborted/i);
  });

  await check(`${bundle} panel: a page no visit started on says so (US-1151)`, async (page) => {
    const none = { ...trafficSources, totalVisits: 0, channels: trafficSources.channels.map((c) => ({ ...c, visits: 0, share: 0 })), websites: [] };
    await mockPage(page, base, { sources: none });
    await openPanel(page, bundle, "/about/");
    const empty = page.locator(`${panel} content-intelligence-sources .no-sources`);
    await empty.waitFor();
    assert.equal(await empty.textContent(), "No visits started on this page in this period.");
  });

  for (const [level, label, reasons] of [
    ["healthy", "\u2713Healthy", ["Visits steady vs the previous 30 days (+5%)."]],
    ["watch", "\u25cfWatch", ["Exit rate 58% is 16 points above the site average 42%.", "Visits steady vs the previous 30 days (+2%)."]],
    ["needsAttention", "!Needs attention", ["Visits down 38% vs the previous 30 days.", "Bounce rate 61% is 21 points above the site's 40%."]],
    ["notEnoughData", "\u2013Not enough data", ["Only 12 visits in this period: too few to judge (at least 20 needed)."]],
  ]) {
    await check(`${bundle} panel: shows the ${level} status with every reason, no click needed (US-1215)`, async (page) => {
      const status = { level, reasons: reasons.map((text, i) => ({ code: `r${i}`, level: i === 0 ? level : "healthy", text })) };
      await mockPage(page, base, { body: { ...pageFigures, status } });
      await openPanel(page, bundle, "/about/");
      const badge = page.locator(`${panel} .page-status .status-badge`);
      await badge.waitFor();
      assert.equal((await badge.textContent()).trim(), label);
      assert.equal(await badge.getAttribute("data-level"), level);
      assert.deepEqual(await page.locator(`${panel} .status-reasons li`).allTextContents(), reasons);
      assert.ok(await page.locator(`${panel} .status-reasons li`).first().isVisible());
    });
  }

  await check(`${bundle} panel: a page without data says "not enough data", never healthy (US-1215)`, async (page) => {
    const status = { level: "notEnoughData", reasons: [{ code: "no-visits", level: "notEnoughData", text: "No visits in this period." }] };
    await mockPage(page, base, { body: { ...pageFigures, hasData: false, status } });
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .no-data`).waitFor();
    assert.equal(await page.locator(`${panel} .status-badge`).getAttribute("data-level"), "notEnoughData");
    assert.equal(await page.locator(`${panel} .status-reasons li`).textContent(), "No visits in this period.");
  });

  await check(`${bundle} panel: no badge when the API doesn't judge pages (e.g. the SaaS API copy)`, async (page) => {
    await mockPage(page, base);
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .stat`).first().waitFor();
    assert.equal(await page.locator(`${panel} .page-status`).count(), 0);
  });

  await check(`${bundle} panel: a custom range fetches the page, chart and sources for its dates; one day gets no chart (US-1211)`, async (page) => {
    const calls = await mockPage(page, base);
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .stat`).first().waitFor();

    await page.locator(`${panel} select`).selectOption("Custom");
    const q = `&from=${day(-30)}&to=${day(-1)}`;
    // fill() may fire its own change event too, so look for the requests, not count them.
    const range = `?url=%2Fabout%2F${q}`;
    await until(page, () => calls.some((c) => c.query === range) && calls.visits.includes(range) && calls.sources.includes(range));

    const fromInput = page.locator(`${panel} .range-from`);
    await fromInput.fill(day(-1));
    await fromInput.dispatchEvent("change");
    const oneDay = `?url=%2Fabout%2F&from=${day(-1)}&to=${day(-1)}`;
    await until(page, () => calls.some((c) => c.query === oneDay));
    await page.locator(`${panel} content-intelligence-visits-chart`).waitFor({ state: "detached" });
    assert.ok(!calls.visits.includes(oneDay), "no chart request for a single day");
  });

  await check(`${bundle} panel: goals are those of the visits that viewed the page, and say so (US-1217)`, async (page) => {
    const calls = await mockPage(page, base, { goals: { ...goalsResponse, conversions: 3, goals: [{ ...goalsResponse.goals[1], conversions: 3 }] } });
    await openPanel(page, bundle, "/about/");
    const goals = page.locator(`${panel} content-intelligence-goals`);
    await goals.locator("tbody tr").first().waitFor();
    assert.match(await goals.locator(".attribution").textContent(), /visits that viewed this page/);
    assert.deepEqual(calls.goals, ["?url=%2Fabout%2F&period=LastMonth"]);
  });

  await check(`${bundle} panel: a slow first goals request shows a loading note, then no conversions honestly (US-1217)`, async (page) => {
    await mockPage(page, base, { goalsDelayMs: 1500, goals: { ...goalsResponse, conversions: 0, goals: [] } });
    await openPanel(page, bundle, "/about/");
    const loading = page.locator(`${panel} .goals-loading`);
    await loading.waitFor();
    assert.match(await loading.textContent(), /first time for a page can take up to a minute/);
    const none = page.locator(`${panel} content-intelligence-goals .no-conversions`);
    await none.waitFor();
    assert.equal(await none.textContent(), "No conversions in visits that viewed this page in this period.");
  });

  await check(`${bundle} panel: events are those sent from the page, and say so (US-1218)`, async (page) => {
    const calls = await mockPage(page, base, { events: { ...eventsResponse, total: 3, events: [{ ...eventsResponse.events[0], events: 3, visits: 3 }] } });
    await openPanel(page, bundle, "/about/");
    const events = page.locator(`${panel} content-intelligence-events`);
    await events.locator("table.events tbody tr").first().waitFor();
    assert.equal(await events.locator(".attribution").textContent(), "Events sent from this page.");
    assert.deepEqual(calls.events, ["?url=%2Fabout%2F&period=LastMonth"]);
  });

  await check(`${bundle} panel: a slow first events request shows a loading note, then no events honestly (US-1218)`, async (page) => {
    await mockPage(page, base, { eventsDelayMs: 1500, events: { total: 0, highlightCategories: [], highlightedEvents: 0, events: [], names: [], previous: null } });
    await openPanel(page, bundle, "/about/");
    const loading = page.locator(`${panel} .events-loading`);
    await loading.waitFor();
    assert.match(await loading.textContent(), /first time for a page can take a while/);
    const none = page.locator(`${panel} content-intelligence-events .no-events`);
    await none.waitFor();
    assert.equal(await none.textContent(), "No events were sent from this page in this period.");
  });

  await check(`${bundle} panel: the page flow loads on demand and shows where visitors came from and went next (US-1220)`, async (page) => {
    const calls = await mockPage(page, base);
    await openPanel(page, bundle, "/about/");
    const button = page.locator(`${panel} .show-flow`);
    await button.waitFor();
    await page.locator(`${panel} content-intelligence-events`).waitFor();
    assert.deepEqual(calls.flow, [], "nothing asked before the editor does");

    await button.click();
    const flow = page.locator(`${panel} content-intelligence-page-flow`);
    await flow.locator("table.came-from tbody tr").first().waitFor();
    assert.deepEqual(calls.flow, ["?url=%2Fabout%2F&period=LastMonth"]);
    assert.equal((await flow.locator(".summary").textContent()).replace(/\s+/g, " ").trim(), "10 views: 4 started the visit here, 2 ended it here, 1 reload.");
    const rows = (table) => flow.locator(`table.${table} tbody tr`).evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((td) => td.textContent.trim())));
    assert.deepEqual(await rows("came-from"), [
      ["Page", "/home/", "3"], ["From outside", "Search engines", "3"], ["Site search", "pricing", "2"], ["Page", "Other pages", "1"], ["From outside", "Direct", "1"],
    ]);
    assert.deepEqual(await rows("went-next"), [["Page", "/contact/", "4"], ["Left", "Left the site", "2"], ["Link", "example.org", "1"]]);

    // Asked for once, it follows the period.
    await page.locator(`${panel} select`).selectOption("Last7Days");
    await until(page, () => calls.flow.length === 2);
    assert.equal(calls.flow[1], "?url=%2Fabout%2F&period=Last7Days");
  });

  await check(`${bundle} panel: devices and locations are those of the visits that viewed the page (US-1221)`, async (page) => {
    const calls = await mockPage(page, base, { audience: { ...audienceResponse, visits: 4 } });
    await openPanel(page, bundle, "/about/");
    const el = page.locator(`${panel} content-intelligence-audience`);
    await el.locator(".device-types li").first().waitFor();
    assert.equal((await el.locator(".total").textContent()).replace(/\s+/g, " ").trim(), "Share of 4 visits that viewed this page.");
    assert.deepEqual(calls.audience, ["?url=%2Fabout%2F&period=LastMonth"]);
  });

  await check(`${bundle} panel: no visits to the page says so, not zeros (US-1221)`, async (page) => {
    await mockPage(page, base, { audience: { visits: 0, deviceTypes: [], browsers: [], operatingSystems: [], countries: [], regions: [] } });
    await openPanel(page, bundle, "/about/");
    const none = page.locator(`${panel} content-intelligence-audience .no-visits`);
    await none.waitFor();
    assert.equal(await none.textContent(), "No visits viewed this page in this period.");
  });

  await check(`${bundle} panel: the page flow says when the page had no views (US-1220)`, async (page) => {
    await mockPage(page, base, { flow: { hasData: false } });
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .show-flow`).click();
    await page.locator(`${panel} content-intelligence-page-flow .no-flow`).waitFor();
  });

  await check(`${bundle} panel: the page flow explains a Matomo timeout (US-1220)`, async (page) => {
    await mockPage(page, base, { flowStatus: 503 });
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .show-flow`).click();
    const error = page.locator(`${panel} .flow-error`);
    await error.waitFor();
    assert.match(await error.textContent(), /Could not load the page flow: .*a shorter period may work/);
  });

  await check(`${bundle} panel: says so when Matomo has no data for the page`, async (page) => {
    await mockPage(page, base, { body: { ...pageFigures, hasData: false } });
    await openPanel(page, bundle, "/about/");
    await page.locator(`${panel} .no-data`).waitFor();
    assert.equal(await page.locator(`${panel} .stat`).count(), 0);
  });

  await check(`${bundle} panel: content without a URL asks to publish, and calls no API`, async (page) => {
    const calls = await mockPage(page, base);
    await openPanel(page, bundle, "");
    await page.locator(`${panel} .no-url`).waitFor();
    assert.equal((await page.locator(`${panel} .no-url`).textContent()).trim(), "Publish this page to see its analytics.");
    assert.deepEqual([...calls], []);
    assert.deepEqual(calls.visits, []);
    assert.deepEqual(calls.sources, []);
  });

  await check(`${bundle} panel: shows an error when /page returns 503`, async (page) => {
    await mockPage(page, base, { status: 503 });
    await openPanel(page, bundle, "/about/");
    const error = page.locator(`${panel} p.error`);
    await error.waitFor();
    assert.equal((await error.textContent()).trim(), "Could not load analytics: HTTP 503");
  });

  await check(`${bundle} panel: Matomo's time limit says what to try (US-1382)`, async (page) => {
    await mockPage(page, base);
    await page.route(`**${base}/page?*`, timeLimit);
    await openPanel(page, bundle, "/about/");
    const error = page.locator(`${panel} p.error`);
    await error.waitFor();
    assert.equal((await error.textContent()).trim(), `Could not load analytics: ${TIME_LIMIT_MESSAGE}`);
  });
}

await check("umbraco panel: with several sites, asks the document's site and uses it for every request (US-1213)", async (page) => {
  const calls = await mockPage(page, "/umbraco/api/content-intelligence", {
    sites: [{ key: "main", name: "Main site", isDefault: true }, { key: "careers", name: "Careers", isDefault: false }],
    documentSite: { site: "careers", name: "Careers" },
  });
  await openPanel(page, "umbraco", "/jobs/");
  await page.locator(`${panel} .stat`).first().waitFor();
  await until(page, () => calls.sources.length === 1 && calls.visits.length === 1);

  assert.deepEqual(calls.documentSite, ["?key=doc-1"]);
  assert.equal(await page.locator(`${panel} .site-name`).textContent(), "Site: Careers");
  assert.deepEqual(calls.map((c) => c.query), ["?url=%2Fjobs%2F&period=LastMonth&site=careers"], "one page request, for the right site");
  assert.deepEqual(calls.visits, ["?url=%2Fjobs%2F&period=LastMonth&site=careers"]);
  assert.deepEqual(calls.sources, ["?url=%2Fjobs%2F&period=LastMonth&site=careers"]);
});

await check("umbraco panel: with a single site, no site lookup and no site parameter (US-1213)", async (page) => {
  const calls = await mockPage(page, "/umbraco/api/content-intelligence", { sites: [{ key: "3", name: "3", isDefault: true }] });
  await openPanel(page, "umbraco", "/about/");
  await page.locator(`${panel} .stat`).first().waitFor();

  assert.deepEqual(calls.documentSite, []);
  assert.equal(await page.locator(`${panel} .site-name`).count(), 0);
  assert.deepEqual(calls.map((c) => c.query), ["?url=%2Fabout%2F&period=LastMonth"]);
});

await check("umbraco panel: uses the URL for the culture being edited, else the first URL", async (page) => {
  const calls = await mockPage(page, "/umbraco/api/content-intelligence");
  await openPanel(page, "umbraco", null, { urls: [{ culture: "en-US", url: "/en/about/" }, { culture: "sv", url: "/sv/om-oss/" }] });
  await page.locator(`${panel} .stat`).first().waitFor();
  assert.equal(await page.locator(`${panel} .page-url`).textContent(), "/sv/om-oss/");
  assert.deepEqual(calls.map((c) => c.query), ["?url=%2Fsv%2Fom-oss%2F&period=LastMonth"]);
});

await check("umbraco panel: re-resolves the URL after the document is published", async (page) => {
  const calls = await mockPage(page, "/umbraco/api/content-intelligence");
  await openPanel(page, "umbraco", "");
  await page.locator(`${panel} .no-url`).waitFor();

  await page.evaluate(async () => {
    window.__ci.urls = [{ culture: null, url: "/new-page/" }];
    const { UmbRequestReloadStructureForEntityEvent } = await import("@umbraco-cms/backoffice/entity-action");
    window.__ci.events.dispatchEvent(new UmbRequestReloadStructureForEntityEvent("doc-1"));
  });
  await page.locator(`${panel} .stat`).first().waitFor();
  assert.deepEqual(calls.map((c) => c.query), ["?url=%2Fnew-page%2F&period=LastMonth"]);
});

// US-1222: without Matomo settings, one setup message names what to set, instead of an error per section.
const notConfigured = { configured: false, problems: ["ContentIntelligence:Matomo:BaseUrl is missing.", "ContentIntelligence:Matomo:ApiToken is missing."] };
for (const [bundle, base] of [["umbraco", "/umbraco/api/content-intelligence"], ["standalone", "/content-intelligence/api"]]) {
  await check(`${bundle}: not configured shows one setup message naming the settings (US-1222)`, async (page) => {
    await mockApi(page, base, { analyticsStatus: 503, liveStatus: 503, visitsStatus: 503, sourcesStatus: 503, attentionStatus: 503,
      goalsStatus: 503, eventsStatus: 503, searchStatus: 503, audienceStatus: 503 });
    await page.route(`**${base}/setup`, (route) => route.fulfill({ json: notConfigured }));
    await page.goto(`${origin}/${bundle}.html`);

    const message = page.locator("content-intelligence-dashboard .not-configured");
    await message.waitFor();
    assert.equal(await message.locator("h2").textContent(), "Matomo is not configured");
    assert.deepEqual(await message.locator("li").allTextContents(), notConfigured.problems);
    assert.equal(await page.locator("content-intelligence-dashboard .stats, content-intelligence-dashboard .error, content-intelligence-dashboard select").count(), 0);
  });

  await check(`${bundle}: configured shows the dashboard, not the setup message (US-1222)`, async (page) => {
    await mockApi(page, base);
    let asked = false;
    await page.route(`**${base}/setup`, (route) => { asked = true; route.fulfill({ json: { configured: true, problems: [] } }); });
    await page.goto(`${origin}/${bundle}.html`);

    await page.locator("content-intelligence-dashboard .stats .stat").first().waitFor();
    await until(page, () => asked);
    assert.equal(await page.locator("content-intelligence-dashboard .not-configured").count(), 0);
  });

  await check(`${bundle}: a setup warning shows above a working dashboard, and none without warnings (US-1231)`, async (page) => {
    await mockApi(page, base);
    const warning = "The Matomo token for matomo.example.test has admin access to site 5, so it can change Matomo settings. A token from a user with view access is enough.";
    await page.route(`**${base}/setup`, (route) => route.fulfill({ json: { configured: true, problems: [], warnings: [warning] } }));
    await page.goto(`${origin}/${bundle}.html`);

    const notice = page.locator("content-intelligence-dashboard .setup-warning");
    await notice.waitFor();
    assert.equal(await notice.locator("p").first().textContent(), warning);
    await page.locator("content-intelligence-dashboard .stats .stat").first().waitFor();
    assert.equal(await page.locator("content-intelligence-dashboard .not-configured").count(), 0);

    await page.unroute(`**${base}/setup`);
    await page.route(`**${base}/setup`, (route) => route.fulfill({ json: { configured: true, problems: [], warnings: [] } }));
    await page.reload();
    await page.locator("content-intelligence-dashboard .stats .stat").first().waitFor();
    assert.equal(await page.locator("content-intelligence-dashboard .setup-warning").count(), 0);
  });

  await check(`${bundle} panel: not configured shows the setup message (US-1222)`, async (page) => {
    await mockPage(page, base, { status: 503 });
    await page.route(`**${base}/setup`, (route) => route.fulfill({ json: notConfigured }));
    await openPanel(page, bundle, "/about/");

    const message = page.locator(`${panel} .not-configured`);
    await message.waitFor();
    assert.deepEqual(await message.locator("li").allTextContents(), notConfigured.problems);
    assert.equal(await page.locator(`${panel} .stat, ${panel} .error`).count(), 0);
  });
}

// Report sections (Epic 1309, ADR-017): tabs, the editor-first report block and the settings screen.
for (const [bundle, base] of [["umbraco", "/umbraco/api/content-intelligence"], ["standalone", "/content-intelligence/api"]]) {
  const tab = (page, name) => page.locator(`content-intelligence-dashboard [role="tab"]`, { hasText: name });

  await check(`${bundle}: tabs: Overview first, then the site's sections, Settings last for administrators (US-1313)`, async (page) => {
    await mockApi(page, base, { catalog: catalogResponse });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Visitors").waitFor();
    const names = await page.locator(`content-intelligence-dashboard [role="tab"]`).allTextContents();
    assert.deepEqual(names.map((n) => n.trim()), ["Overview", "Visitors", "Behaviour", "Ecommerce", "Settings"]);
    assert.equal(await tab(page, "Overview").getAttribute("aria-selected"), "true");
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.locator("content-intelligence-dashboard .attention li").first().waitFor();
  });

  await check(`${bundle}: no Settings tab for editors (US-1316)`, async (page) => {
    await mockApi(page, base, { catalog: { ...catalogResponse, canEditSettings: false } });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Visitors").waitFor();
    assert.equal(await tab(page, "Settings").count(), 0);
  });

  await check(`${bundle}: Matomo is asked only for the open tab (US-1313)`, async (page) => {
    const calls = await mockApi(page, base, { catalog: catalogResponse });
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.locator("content-intelligence-dashboard .attention li").first().waitFor();
    assert.ok(!calls.some((c) => c.includes("/audience") || c.includes("/sources") || c.includes("/reports/report")), calls.join(", "));
    await tab(page, "Visitors").click();
    await page.locator("content-intelligence-dashboard content-intelligence-audience").waitFor();
    await until(page, () => calls.some((c) => c.includes("/reports/report?id=UserCountry.getCity")));
    assert.ok(!calls.some((c) => c.includes("Actions.getEntryPageUrls")), "other tabs' reports aren't fetched");
  });

  await check(`${bundle}: a section tab opens with a summary line, its own parts and Matomo's reports (US-1334)`, async (page) => {
    await mockApi(page, base, { catalog: catalogResponse });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Visitors").click();
    const section = page.locator("content-intelligence-dashboard content-intelligence-report-section");
    const summaryLine = section.locator(".summary");
    await summaryLine.waitFor();
    assert.equal((await summaryLine.textContent()).trim(),
      "Visits rose 20% to 1,200 compared with the previous period. Bounce Rate fell from 45% to 38%.");
    await section.locator("content-intelligence-audience").waitFor();
    const cities = section.locator("content-intelligence-report-block").nth(1);
    await cities.locator("table tbody tr").first().waitFor();
    assert.equal((await cities.locator("h4").textContent()).trim(), "Cities");
    assert.match(await cities.locator(".about").textContent(), /Which cities visitors came from\.\s+\(In Matomo: City\)/);
    assert.match(await cities.locator("tbody tr").first().textContent(), /Stockholm\s+600\s+\(50%\)\s+30%/);
    const tiles = section.locator("content-intelligence-report-block").first().locator(".tile");
    await tiles.first().waitFor();
    assert.match(await tiles.first().textContent(), /Visits\s+1,200\s+\+20% vs previous period/);
    assert.match(await tiles.nth(1).textContent(), /Bounce Rate\s+38%\s+-7 pts vs previous period/);
  });

  await check(`${bundle}: a report tab shows Matomo's time limit; other 503s keep their text (US-1382)`, async (page) => {
    await mockApi(page, base, { catalog: catalogResponse });
    await page.route(`**${base}/reports/report?*`, (route) =>
      new URL(route.request().url()).searchParams.get("id") === "UserCountry.getCity"
        ? timeLimit(route)
        : route.fulfill({ status: 503, json: { error: "Analytics unavailable" } }));
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Visitors").click();
    const blocks = page.locator("content-intelligence-dashboard content-intelligence-report-section content-intelligence-report-block");
    await blocks.nth(1).locator("p.error").waitFor();
    assert.equal((await blocks.nth(1).locator("p.error").textContent()).trim(), `Could not load this report: ${TIME_LIMIT_MESSAGE}`);
    assert.equal((await blocks.first().locator("p.error").textContent()).trim(), "Could not load this report: Matomo didn't answer in time");
  });

  await check(`${bundle}: Show more asks for up to 100 rows (US-1334)`, async (page) => {
    const calls = await mockApi(page, base, { catalog: catalogResponse });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Visitors").click();
    const cities = page.locator("content-intelligence-dashboard content-intelligence-report-block").nth(1);
    await cities.locator("button.more").click();
    await until(page, () => calls.some((c) => c.includes("id=UserCountry.getCity&limit=100")));
  });

  await check(`${bundle}: page rows link to the page and money shows the site's currency (US-1334)`, async (page) => {
    await mockApi(page, base, { catalog: catalogResponse });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Behaviour").click();
    const link = page.locator("content-intelligence-dashboard content-intelligence-report-block a", { hasText: "/about/" });
    await link.waitFor();
    assert.equal(await link.getAttribute("href"), "/edit/about");
    await tab(page, "Ecommerce").click();
    const row = page.locator("content-intelligence-dashboard content-intelligence-report-block tbody tr", { hasText: "Rain jacket" });
    await row.waitFor();
    assert.match(await row.textContent(), /Rain jacket\s+€1,500/);
  });

  await check(`${bundle}: the open tab is kept in the URL and restored on reload (US-1313)`, async (page) => {
    await mockApi(page, base, { catalog: catalogResponse });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Behaviour").click();
    assert.match(page.url(), /[?&]ci-tab=behaviour/);
    await page.reload();
    await tab(page, "Behaviour").waitFor();
    assert.equal(await tab(page, "Behaviour").getAttribute("aria-selected"), "true");
  });

  await check(`${bundle}: a link to a tab the site doesn't have opens Overview, and a period change reloads it (US-1352)`, async (page) => {
    const noShop = { ...catalogResponse, sections: catalogResponse.sections.filter((s) => s.id !== "ecommerce") };
    const calls = await mockApi(page, base, { catalog: noShop });
    await page.goto(`${origin}/${bundle}.html?ci-tab=ecommerce`);
    await tab(page, "Visitors").waitFor();
    assert.equal(await tab(page, "Overview").getAttribute("aria-selected"), "true");
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    await page.locator("content-intelligence-dashboard .attention li").first().waitFor();

    await page.locator("content-intelligence-dashboard select").selectOption("Last7Days");
    await until(page, () => ["analytics", "attention", "visits-over-time"].every((p) => calls.includes(`${base}/${p}?period=Last7Days`)));
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
    assert.doesNotMatch(await page.locator("content-intelligence-dashboard").textContent(), /Loading analytics/);
  });

  await check(`${bundle}: moved while loading, the dashboard loads again instead of showing errors (US-1357)`, async (page) => {
    const calls = await mockApi(page, base, { analyticsDelayMs: 1500 });
    await page.goto(`${origin}/${bundle}.html`);
    await until(page, () => calls.includes(`${base}/analytics?period=LastMonth`));
    // A host re-attaching the same element: the disconnect cancels the requests under way.
    await page.evaluate(() => {
      const el = document.querySelector("content-intelligence-dashboard");
      const parent = el.parentNode;
      parent.removeChild(el);
      parent.appendChild(el);
    });
    await until(page, () => calls.filter((c) => c === `${base}/analytics?period=LastMonth`).length === 2);
    await page.locator("content-intelligence-dashboard .stat .value").first().waitFor();
    assert.equal(await page.locator("content-intelligence-dashboard .stat .value").first().textContent(), "1,850");
    assert.doesNotMatch(await page.locator("content-intelligence-dashboard").textContent(), /Could not load|aborted/i);
  });

  await check(`${bundle}: a quiet page's chart counts in whole numbers (US-1357)`, async (page) => {
    const quiet = { interval: "hour", points: [
      { start: "2026-11-05T00:00", visits: 1, pageViews: 1 },
      { start: "2026-11-05T01:00", visits: 0, pageViews: 1 },
      { start: "2026-11-05T02:00", visits: 1, pageViews: 1 },
    ] };
    await mockApi(page, base, { visits: quiet });
    await page.goto(`${origin}/${bundle}.html`);
    const chart = page.locator("content-intelligence-dashboard content-intelligence-visits-chart");
    await chart.locator("svg").waitFor();
    assert.deepEqual(await chart.locator("text.axis-text[text-anchor=end]").allTextContents(), ["0", "1"]);
  });

  await check(`${bundle}: a link to Settings for an editor opens Overview with the period picker (US-1352)`, async (page) => {
    await mockApi(page, base, { catalog: { ...catalogResponse, canEditSettings: false } });
    await page.goto(`${origin}/${bundle}.html?ci-tab=settings`);
    await tab(page, "Visitors").waitFor();
    assert.equal(await tab(page, "Overview").getAttribute("aria-selected"), "true");
    assert.equal(await page.locator("content-intelligence-dashboard content-intelligence-report-settings").count(), 0);
    assert.ok(await page.locator("content-intelligence-dashboard select").isVisible(), "the period picker shows");
    await page.locator("content-intelligence-dashboard .stat").first().waitFor();
  });

  await check(`${bundle}: arrow keys move between tabs`, async (page) => {
    await mockApi(page, base, { catalog: catalogResponse });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Overview").focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await tab(page, "Visitors").getAttribute("aria-selected"), "true");
    await page.keyboard.press("End");
    assert.equal(await tab(page, "Settings").getAttribute("aria-selected"), "true");
  });

  await check(`${bundle}: without report sections the dashboard stays one page`, async (page) => {
    await mockApi(page, base);
    await page.goto(`${origin}/${bundle}.html`);
    await page.locator("content-intelligence-dashboard content-intelligence-sources .channel").first().waitFor();
    assert.equal(await page.locator(`content-intelligence-dashboard [role="tab"]`).count(), 0);
  });

  await check(`${bundle}: settings list every report with where its state comes from, and save only the changes made (US-1316)`, async (page) => {
    const saved = [];
    const calls = await mockApi(page, base, { catalog: catalogResponse, saved });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Settings").click();
    const settings = page.locator("content-intelligence-dashboard content-intelligence-report-settings");
    await settings.locator("fieldset").first().waitFor();
    assert.match(await settings.locator(".missing").textContent(), /Not available in this site's Matomo: Behaviour, Acquisition, Goals, Funnels, Forms, Media, A\/B Tests, Custom Reports, Crashes, AI Assistants/);
    const resolution = settings.locator("label", { hasText: "Screen sizes" });
    assert.match(await resolution.textContent(), /Default/);
    assert.match(await resolution.textContent(), /technical detail/);
    assert.match(await settings.locator("label", { hasText: "Show the Ecommerce tab" }).textContent(), /appsettings\.json/);
    assert.equal(await settings.locator("button", { hasText: "Save" }).isDisabled(), true);
    await resolution.locator("input").check();
    await settings.locator("button", { hasText: "Save" }).click();
    await until(page, () => saved.length === 1);
    assert.deepEqual(saved[0], { overrides: { "Resolution.getResolution": true } });
    await until(page, () => calls.filter((c) => c.includes("/reports/catalog")).length >= 2);
    assert.equal(await page.locator(`content-intelligence-dashboard .period-picker, content-intelligence-dashboard select[aria-label="Period"]`).count(), 0);
  });

  await check(`${bundle}: Reset to defaults removes the site's settings (US-1316)`, async (page) => {
    const calls = await mockApi(page, base, { catalog: catalogResponse });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Settings").click();
    const settings = page.locator("content-intelligence-dashboard content-intelligence-report-settings");
    await settings.locator("button", { hasText: "Reset to defaults" }).click();
    await until(page, () => calls.some((c) => c.startsWith("DELETE ")));
  });

  await check(`${bundle}: editors who open the settings URL see them read-only`, async (page) => {
    await mockApi(page, base, { catalog: catalogResponse, settings: { ...settingsResponse, canEdit: false } });
    await page.goto(`${origin}/${bundle}.html`);
    await tab(page, "Settings").click();
    const settings = page.locator("content-intelligence-dashboard content-intelligence-report-settings");
    await settings.locator("fieldset").first().waitFor();
    assert.match(await settings.locator(".intro").textContent(), /Only administrators can change them/);
    assert.equal(await settings.locator("input").first().isDisabled(), true);
  });
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
