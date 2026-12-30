// Optimizely package screenshots (US-1240): log in to the empty Optimizely site with sample pages,
// answer the package's API with the fictional sample figures (../listing-screenshots/sample-data.mjs)
// and save the dashboard and the Insights gadget. Nothing here reads a real site's analytics.
import assert from "node:assert/strict";
import { createConnection, createServer } from "node:net";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import * as sample from "./sample-data.mjs";
import { reportData } from "./report-samples.mjs";

const { TARGET, OUT = "/out", PAGE_ID, INSTALL_TEST_USER, INSTALL_TEST_PASSWORD } = process.env;
// Browse the site as localhost:8090, its site URL, through a forward to its container.
const base = "http://localhost:8090";
const api = "/content-intelligence/api";
const [host, port] = TARGET.split(":");
const proxy = createServer((c) => { const s = createConnection(Number(port), host); c.pipe(s).pipe(c); c.on("error", () => s.destroy()); s.on("error", () => c.destroy()); });
await new Promise((r) => proxy.listen(8090, "127.0.0.1", r));
proxy.unref();

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "en-GB" });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

// The package's API, answered with the sample: page figures when a url is asked for, else the site's.
const attention = { ...sample.attention, pages: sample.attention.pages.map((p) => ({ ...p, editUrl: null })) };
const forPage = { page: sample.pageFigures, "visits-over-time": sample.pageVisits, sources: sample.pageSources, goals: sample.pageGoals,
  events: sample.pageEvents, audience: sample.pageAudience, "page-flow": sample.pageFlow };
const forSite = { setup: { configured: true, problems: [], warnings: [] }, sites: [], live: sample.live, analytics: sample.summary, "top-pages": sample.topPages,
  "visits-over-time": sample.visitsOverTime, sources: sample.sources, goals: sample.goals, events: sample.events, "site-search": sample.search,
  audience: sample.audience, attention };
// The report tabs (Epic 1309): the recorded report list (names only) and fictional figures per report.
const catalog = JSON.parse(readFileSync(new URL("./catalog.json", import.meta.url)));
forSite["reports/catalog"] = catalog;
forSite["reports/settings"] = JSON.parse(readFileSync(new URL("./settings.json", import.meta.url)));
const reportsById = new Map(catalog.sections.flatMap((x) => x.reports).map((r) => [r.id, r]));
// The context, so requests from the gadget's iframe are answered too.
await context.route(`**${api}/**`, (route) => {
  const url = new URL(route.request().url());
  const name = url.pathname.slice(url.pathname.indexOf(api) + api.length + 1);
  if (name === "reports/report") {
    const info = reportsById.get(url.searchParams.get("id"));
    if (!info) return route.fulfill({ status: 404, json: { error: "Not found" } });
    return route.fulfill({ json: reportData(info, { limit: Number(url.searchParams.get("limit") ?? 10), compare: url.searchParams.get("compare") === "true" }) });
  }
  const body = url.searchParams.has("url") ? forPage[name] : forSite[name];
  if (body === undefined) return route.fulfill({ status: 404, json: { error: `no sample for ${name}` } });
  return route.fulfill({ json: body });
});

for (let attempt = 1; ; attempt++) {
  await page.goto(`${base}/Util/Login`);
  await page.fill("#UserName", INSTALL_TEST_USER);
  await page.fill("#Password", INSTALL_TEST_PASSWORD);
  await Promise.all([page.waitForLoadState("networkidle"), page.click("#Submit")]);
  if (!page.url().includes("/Util/Login")) break;
  assert.ok(attempt < 10, "could not log in");
  await page.waitForTimeout(3000);
}

async function shot(file) {
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${file}` });
  console.log(`saved ${file}`);
}

await page.goto(`${base}/content-intelligence/dashboard`);
const dashboard = page.locator("content-intelligence-dashboard");
await dashboard.locator(".stat .value").first().waitFor({ timeout: 60000 });
await dashboard.locator("content-intelligence-visits-chart svg").first().waitFor();
await dashboard.locator("[role=tab]").first().waitFor();
await shot("dashboard.png");

// The edit view of the Rain jackets page, with the assets pane (where the gadget lives) opened.
await page.goto(`${base}/Optimizely/CMS/#context=epi.cms.contentdata:///${PAGE_ID}`);
await page.locator('[title="Toggle assets pane"]').first().waitFor({ timeout: 120000 });
const gadgetFrame = async () => {
  for (let i = 0; i < 60; i++) {
    const f = page.frames().find((x) => x.url().includes("content-intelligence/insights"));
    if (f) return f;
    await page.waitForTimeout(1000);
  }
  throw new Error("no Insights gadget frame");
};
let gadget = await gadgetFrame();
if (!(await (await gadget.frameElement()).boundingBox())) await page.locator('[title="Toggle assets pane"]').first().click();
gadget = await gadgetFrame();
await gadget.locator("content-intelligence-page-insights .stat .value, .stat .value").first().waitFor({ timeout: 60000 });
// Wait for Optimizely's own preview spinner to go before the shot.
await page.waitForFunction(() => ![...document.querySelectorAll(".dijitContentPaneLoading, .epi-loadingIndicator, [class*=loading]")]
  .some((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).display !== "none"), null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(8000);
await shot("insights-gadget.png");
assert.equal(await gadget.locator(".error, .not-configured").count(), 0, "no error messages in the gadget");
// US-1487: the pane's heading for the gadget is the short title.
const shellText = await page.locator("body").innerText();
assert.ok(!shellText.includes("Content Intelligence Insights"), "the old gadget title is gone from the shell");
assert.ok(await page.getByText("Insights", { exact: true }).first().isVisible(), "the gadget is headed Insights");

// A close-up of the gadget: its own page at the assets pane's width.
const gadgetUrl = gadget.url();
const panel = await context.newPage({ viewport: { width: 460, height: 900 } });
panel.on("pageerror", (e) => errors.push(e.message));
await panel.setViewportSize({ width: 460, height: 900 });
await panel.goto(gadgetUrl);
await panel.locator(".stat .value").first().waitFor({ timeout: 60000 });
await panel.waitForLoadState("networkidle");
await panel.waitForTimeout(2000);
assert.equal(await panel.locator(".error, .not-configured").count(), 0, "no error messages in the gadget page");
// Down to the end of "Where visitors came from": status, figures, the chart and the sources.
const sourcesEnd = await panel.evaluate(() => {
  // The headings live in the components' shadow roots.
  const all = (root) => [...root.querySelectorAll("*")].flatMap((e) => [e, ...(e.shadowRoot ? all(e.shadowRoot) : [])]);
  const h = all(document).find((e) => /^H[23]$/.test(e.tagName) && /^Goals/.test(e.textContent.trim()));
  if (!h) throw new Error("no Goals heading in the gadget");
  return Math.floor(h.getBoundingClientRect().top + window.scrollY - 16);
});
await panel.screenshot({ path: `${OUT}/insights-panel.png`, fullPage: true, clip: { x: 0, y: 0, width: 460, height: sourcesEnd } });
console.log(`saved insights-panel.png (${sourcesEnd}px)`);
await panel.close();

assert.equal(await page.locator(".error, .not-configured").count(), 0, "no error messages");
// Optimizely's own edit UI throws an uncaught "_315" while loading in this empty site; anything else fails the run.
assert.deepEqual(errors.filter((m) => m !== "_315"), [], "no uncaught browser errors");
await browser.close();
