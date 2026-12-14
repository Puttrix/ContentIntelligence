// Listing screenshots (US-1204): log in to a clean Umbraco site with the package and sample pages,
// answer the package's API with fictional sample figures (sample-data.mjs), and save the screens
// the Marketplace listing shows. Nothing here reads a real site's analytics.
import assert from "node:assert/strict";
import { createConnection, createServer } from "node:net";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import * as sample from "./sample-data.mjs";
import { reportData } from "./report-samples.mjs";

const { TARGET, OUT = "/out", CAPTURE } = process.env;
const base = "https://localhost:8090";
const api = "/umbraco/api/content-intelligence";
const [host, port] = TARGET.split(":");
const proxy = createServer((c) => { const s = createConnection(Number(port), host); c.pipe(s).pipe(c); c.on("error", () => s.destroy()); s.on("error", () => c.destroy()); });
await new Promise((r) => proxy.listen(8090, "127.0.0.1", r));
proxy.unref();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, ignoreHTTPSErrors: true, locale: "en-GB" });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(`${base}/umbraco`);
await page.locator("#username-input").fill("admin@example.com", { timeout: 120000 });
await page.locator("#password-input").fill("InstallTest-1234");
await page.locator("#umb-login-button").click();
await page.locator("umb-backoffice-header").waitFor({ timeout: 120000 });

const H = { Authorization: "Bearer [redacted]" };

// Capture mode: record the report list (names and descriptions, no figures) from the real Matomo.
if (CAPTURE) {
  const { writeFile } = await import("node:fs/promises");
  for (const name of ["catalog", "settings"]) {
    const res = await page.request.get(`${base}${api}/reports/${name}`, { headers: H, timeout: 120000 });
    assert.equal(res.status(), 200, `reports/${name}: ${res.status()}`);
    const body = await res.json();
    body.site = "";
    await writeFile(`${OUT}/${name}.json`, JSON.stringify(body, null, 2) + "\n");
    console.log(`saved ${name}.json`);
  }
  await browser.close();
  process.exit(0);
}

// The sample documents, by URL path, from Umbraco's own tree.
const tree = async (path) => (await (await page.request.get(`${base}/umbraco/management/api/v1/tree/document/${path}`, { headers: H })).json()).items ?? [];
const docs = {};
async function walk(items, prefix) {
  for (const item of items) {
    const name = item.variants?.[0]?.name ?? "";
    const path = prefix === null ? "/" : `${prefix}${name.toLowerCase().replace(/\s+/g, "-")}/`;
    docs[path] = item.id;
    if (item.hasChildren) await walk(await tree(`children?parentId=${item.id}&take=100`), path);
  }
}
await walk(await tree("root?take=100"), null);
assert.ok(docs["/products/rain-jackets/"], `sample content missing: ${JSON.stringify(Object.keys(docs))}`);
const editUrl = (path) => docs[path] ? `/umbraco/section/content/workspace/document/edit/${docs[path]}` : null;
const attention = { ...sample.attention, pages: sample.attention.pages.map((p) => ({ ...p, editUrl: editUrl(p.url) })) };

// The package's API, answered with the sample: page figures when a url is asked for, else the site's.
const forPage = { page: sample.pageFigures, "visits-over-time": sample.pageVisits, sources: sample.pageSources, goals: sample.pageGoals,
  events: sample.pageEvents, audience: sample.pageAudience, "page-flow": sample.pageFlow };
const forSite = { setup: { configured: true, problems: [] }, sites: [], live: sample.live, analytics: sample.summary, "top-pages": sample.topPages,
  "visits-over-time": sample.visitsOverTime, sources: sample.sources, goals: sample.goals, events: sample.events, "site-search": sample.search,
  audience: sample.audience, attention };
// The report tabs (Epic 1309): the recorded report list (names only) and fictional figures per report.
const catalog = JSON.parse(readFileSync(new URL("./catalog.json", import.meta.url)));
const settings = JSON.parse(readFileSync(new URL("./settings.json", import.meta.url)));
const reportsById = new Map(catalog.sections.flatMap((x) => x.reports).map((r) => [r.id, r]));
forSite["reports/catalog"] = catalog;
forSite["reports/settings"] = settings;
await page.route(`**${api}/**`, (route) => {
  const url = new URL(route.request().url());
  const name = url.pathname.slice(api.length + 1);
  if (name === "reports/report") {
    const info = reportsById.get(url.searchParams.get("id"));
    if (!info) return route.fulfill({ status: 404, json: { error: "Not found" } });
    return route.fulfill({ json: reportData(info, { limit: Number(url.searchParams.get("limit") ?? 10), compare: url.searchParams.get("compare") === "true" }, editUrl) });
  }
  const body = url.searchParams.has("url") ? forPage[name] : forSite[name];
  if (body === undefined) return route.fulfill({ status: 404, json: { error: `no sample for ${name}` } });
  return route.fulfill({ json: body });
});

/** Scrolls `locator` (with the heading just before it) to the top of the content area, then saves the window. */
async function shot(file, locator) {
  if (locator) await locator.evaluate((el) => {
    const prev = el.previousElementSibling;
    (prev && /^H[1-4]$/.test(prev.tagName) ? prev : el).scrollIntoView({ block: "start" });
  });
  // No focus ring on the document name or a button in the picture.
  await page.evaluate(() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; a?.blur?.(); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${file}` });
  console.log(`saved ${file}`);
}

await page.goto(`${base}/umbraco/section/content-intelligence/dashboard/overview`);
const dashboard = page.locator("content-intelligence-dashboard");
await dashboard.locator(".stat .value").first().waitFor({ timeout: 60000 });
await dashboard.locator("content-intelligence-visits-chart svg").first().waitFor();
await dashboard.locator("[role=tab]").first().waitFor();
await shot("dashboard.png");

/** Opens a tab and waits until its first report blocks have their figures. */
async function openTab(name) {
  await dashboard.locator("[role=tab]").filter({ hasText: name }).first().click();
  await page.waitForLoadState("networkidle");
  await dashboard.locator("content-intelligence-report-block").first().locator(".tile, tbody tr").first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  assert.equal(await dashboard.locator("content-intelligence-report-block .error").count(), 0, `no report errors in ${name}`);
}
await openTab("Acquisition");
await shot("traffic-sources.png");
await openTab("Ecommerce");
await shot("ecommerce.png");
await openTab("AI Assistants");
await shot("ai-assistants.png");
await dashboard.locator("[role=tab]").filter({ hasText: "Settings" }).first().click();
await dashboard.locator("content-intelligence-report-settings input[type=checkbox]").first().waitFor({ timeout: 30000 });
await page.waitForTimeout(500);
await shot("settings.png");

await page.goto(`${base}/umbraco/section/content/workspace/document/edit/${docs["/products/rain-jackets/"]}/invariant/view/insights`);
const panel = page.locator("content-intelligence-page-insights");
await panel.locator(".page-status").waitFor({ timeout: 60000 });
await panel.locator("content-intelligence-visits-chart svg").first().waitFor();
await shot("insights.png");
await panel.locator("button.show-flow").click();
const flow = panel.locator("content-intelligence-page-flow");
await flow.locator("li, tr").first().waitFor({ timeout: 30000 });
await shot("insights-page-flow.png", flow);

assert.equal(await page.locator(".error, .not-configured").count(), 0, "no error messages");
assert.deepEqual(errors, [], "no uncaught browser errors");
await browser.close();
