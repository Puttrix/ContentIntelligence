// Install test (US-1222): log in to the empty site's backoffice and open the Content Intelligence dashboard.
//   EXPECT=unconfigured: one "Matomo is not configured" message naming the three settings.
//   EXPECT=configured:   six stat cards, Last 30 days visits equal to Matomo's, and no errors.
import assert from "node:assert/strict";
import { createConnection, createServer } from "node:net";
import { chromium } from "playwright";

const { TARGET, EXPECT, PACKAGE_VERSION, MATOMO_URL, MATOMO_SITE_ID, MATOMO_TOKEN, SCREENSHOT } = process.env;

// The site serves https with a development certificate (Umbraco's login refuses plain http); browse
// it as localhost through a forward to its container, and accept that certificate.
const base = "https://localhost:8090";
const [host, port] = TARGET.split(":");
const proxy = createServer((c) => { const s = createConnection(Number(port), host); c.pipe(s).pipe(c); c.on("error", () => s.destroy()); s.on("error", () => c.destroy()); });
await new Promise((r) => proxy.listen(8090, "127.0.0.1", r));
proxy.unref();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, ignoreHTTPSErrors: true });
// Live Matomo builds a range the first time it is asked each day, which can take over 30 seconds,
// so waits and API requests allow 120 seconds, as the slowest checks here already did.
page.context().setDefaultTimeout(120000);
const errors = [];
const errorDetails = [];
page.on("pageerror", (e) => { errors.push(e.message); errorDetails.push(`${e.message} at ${page.url()}\n${(e.stack ?? "").split("\n").slice(1, 4).join("\n")}`); });
// Failed calls to the package's API and console errors, printed if a check fails.
const failedCalls = [], consoleErrors = [];
page.on("response", (r) => { if (/content-intelligence/.test(r.url()) && r.status() >= 400) failedCalls.push(`${r.status()} ${r.url()}`); });
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
/**
 * POSTs a Matomo Reporting API call (token in the body) for the last 30 days up to yesterday.
 * While Matomo builds a range it can answer with its HTML error page instead of JSON (a proxy
 * timeout), so that is tried again, up to three times.
 */
async function matomo(params) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${MATOMO_URL.replace(/\/$/, "")}/index.php`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ module: "API", idSite: MATOMO_SITE_ID, period: "range", date: "previous30", format: "JSON",
        token_auth: MATOMO_TOKEN, ...params }),
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch (e) {
      if (attempt === 3) throw new Error(`Matomo ${params.method}: no JSON after 3 tries (HTTP ${res.status})`);
      await new Promise((r) => setTimeout(r, 10000));
    }
  }
}
// US-1381: the dashboard and the Insights tab open on Last month: Matomo's period=month for a day
// in the previous calendar month. The 1st of last month in UTC, which is the site's last month
// except in the first hours of a month.
const now = new Date();
const LAST_MONTH = { period: "month", date: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 10) };

try {
  // The backoffice loads the package manifests itself after login; keep those answers.
  const manifests = [];
  page.on("response", async (r) => {
    if (!/\/management\/api\/v1\/manifest\/manifest/.test(r.url()) || r.status() !== 200) return;
    try { manifests.push(...(await r.json())); } catch {}
  });
  await page.goto(`${base}/umbraco`);
  await page.locator("#username-input").fill("admin@example.com", { timeout: 120000 });
  await page.locator("#password-input").fill("InstallTest-1234");
  await page.locator("#umb-login-button").click();
  await page.locator("umb-backoffice-header").waitFor({ timeout: 120000 });

  // GitHub issue #1: the backoffice manifest carries the NuGet package version, shown in the Packages section.
  await page.goto(`${base}/umbraco/section/packages/view/installed`);
  await page.getByText("Content Intelligence").first().waitFor({ timeout: 60000 });
  await page.getByText(PACKAGE_VERSION, { exact: false }).first().waitFor({ timeout: 30000 });
  const ours = manifests.filter((m) => m.name === "Content Intelligence");
  assert.equal(ours.length > 0, true, `Content Intelligence manifest not loaded (manifests seen: ${manifests.map((m) => m.name).join(", ")})`);
  assert.ok(ours.every((m) => m.version === PACKAGE_VERSION), `manifest version: ${ours.map((m) => m.version)}`);
  console.log(`ok   - the Packages section lists Content Intelligence ${PACKAGE_VERSION}`);

  // Let a section finish loading before leaving it: Umbraco 19's backoffice throws "Tree context is
  // not set" and similar errors when a section is left mid-load, between any two sections.
  const settle = async () => { await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(1000); };
  // US-1308: the dashboard has its own section in the top menu, which an administrator sees right
  // after install (the package's migration grants it), and appears in no other section.
  await page.goto(`${base}/umbraco/section/content`);
  const header = page.locator("umb-backoffice-header-sections");
  await header.getByText("Content Intelligence", { exact: true }).waitFor({ timeout: 60000 });
  const sections = await header.locator("[href]").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  const others = [...new Set(sections.filter((h) => h && !h.includes("content-intelligence")))];
  assert.ok(others.length >= 3, `sections in the top menu: ${sections.join(", ")}`);
  for (const href of others) {
    await page.goto(new URL(href, `${base}/umbraco/`).href);
    await page.locator("umb-backoffice-header").waitFor({ timeout: 60000 });
    await settle();
    assert.equal(await page.locator("content-intelligence-dashboard").count(), 0, `dashboard shown in ${href}`);
    assert.equal(await page.getByRole("tab", { name: "Overview", exact: true }).count(), 0, `Overview tab in ${href}`);
  }
  console.log(`ok   - the dashboard is in no other section (${others.length} checked)`);
  await page.goto(`${base}/umbraco/section/content`);
  await settle();
  await header.getByText("Content Intelligence", { exact: true }).click();
  const dashboard = page.locator("content-intelligence-dashboard");
  await dashboard.waitFor({ timeout: 60000 });
  console.log("ok   - an administrator sees the Content Intelligence section in the top menu, and it opens the dashboard");

  if (EXPECT === "unconfigured") {
    const message = dashboard.locator(".not-configured");
    await message.waitFor({ timeout: 60000 });
    assert.equal(await message.locator("h2").textContent(), "Matomo is not configured");
    assert.deepEqual(await message.locator("li").allTextContents(), [
      "ContentIntelligence:Matomo:BaseUrl is missing.",
      "ContentIntelligence:Matomo:ApiToken is missing.",
      "ContentIntelligence:Matomo:SiteId is missing or not a positive number.",
    ]);
    assert.equal(await dashboard.locator(".stats, .error").count(), 0);
    console.log("ok   - without settings, the dashboard says Matomo is not configured and names the three settings");
  } else {
    const values = dashboard.locator(".stat .value");
    await values.first().waitFor({ timeout: 120000 });
    assert.equal(await values.count(), 6);
    const visits = Number((await values.first().textContent()).replace(/\D/g, ""));
    assert.equal(await dashboard.locator("select").first().inputValue(), "LastMonth", "the dashboard opens on Last month (US-1381)");
    const m = await matomo({ method: "VisitsSummary.get", ...LAST_MONTH });
    assert.equal(visits, m.nb_visits, "Last month visits");
    // Top pages are on the Behaviour tab since Epic 1309 (the one-page layout when there are no tabs).
    const behaviour = dashboard.locator("[role=tab]", { hasText: "Behaviour" });
    if (await behaviour.count()) await behaviour.first().click();
    await dashboard.locator("table.top-pages tbody tr").first().waitFor({ timeout: 120000 });
    assert.equal(await dashboard.locator(".error, .not-configured").count(), 0, "no errors");
    // US-1231: a notice only when the token can do more than view (EXPECT_TOKEN_WARNING=1).
    if (process.env.EXPECT_TOKEN_WARNING === "1") {
      await dashboard.locator(".setup-warning").waitFor({ timeout: 30000 });
      console.log(`ok   - the dashboard warns about the token: ${(await dashboard.locator(".setup-warning p").first().textContent()).trim()}`);
    } else {
      await page.waitForTimeout(2000);
      assert.equal(await dashboard.locator(".setup-warning").count(), 0, "no token warning for a view-only token");
      console.log("ok   - no token warning on the dashboard (view-only token)");
    }
    console.log(`ok   - with three settings, the dashboard opens on Last month and shows live data: ${visits} visits in ${LAST_MONTH.date.slice(0, 7)} (Matomo agrees)`);

    // US-1381: Last week through the package's API is Matomo's previous Monday-Sunday week.
    const week = await (await page.request.get(`${base}/umbraco/api/content-intelligence/analytics?period=LastWeek`, { headers: { Authorization: "Bearer [redacted]" } })).json();
    const mWeek = await matomo({ method: "VisitsSummary.get", period: "week", date: "lastWeek" });
    assert.equal(week.visits, mWeek.nb_visits, "Last week visits");
    assert.equal(week.uniqueVisitors, mWeek.nb_uniq_visitors ?? null, "Last week unique visitors");
    console.log(`ok   - Last week through the API: ${week.visits} visits, ${week.uniqueVisitors} unique visitors (Matomo agrees)`);

    // The Insights tab of the sample site's home page ("/"), with that page's live Matomo figures.
    const H = { Authorization: "Bearer [redacted]" };
    const roots = (await (await page.request.get(`${base}/umbraco/management/api/v1/tree/document/root?take=10`, { headers: H })).json()).items ?? [];
    assert.ok(roots.length > 0, "sample content missing: no root document");
    await page.goto(`${base}/umbraco/section/content/workspace/document/edit/${roots[0].id}/invariant/view/insights`);
    const panel = page.locator("content-intelligence-page-insights");
    await panel.locator(".stat .value, .no-data").first().waitFor({ timeout: 120000 });
    assert.equal(await panel.locator(".error, .not-configured").count(), 0, "no errors in the Insights tab");
    if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT.replace(/\.png$/, "-insights.png"), fullPage: true }).catch(() => {});
    // Matomo's own answer for the same page and period: a row labelled with the path, or none.
    const path = (await panel.locator(".page-url").textContent()).trim();
    const norm = (p) => (p.replace(/\/$/, "") || "/");
    const rows = await matomo({ method: "Actions.getPageUrls", flat: "1", filter_limit: "-1", ...LAST_MONTH });
    const row = rows.find((r) => norm(r.label ?? "") === norm(path));
    if (row) {
      const shown = Number((await panel.locator(".stat .value").first().textContent()).replace(/\D/g, ""));
      assert.equal(shown, row.nb_hits, `page views of ${path}`);
      console.log(`ok   - the Insights tab of ${path} shows its live figures: ${shown} page views last month (Matomo agrees)`);
    } else {
      assert.equal(await panel.locator(".no-data").count(), 1, `Matomo has no row for ${path}, so the tab must say so`);
      console.log(`ok   - the Insights tab of ${path} loads and says it has no analytics, as Matomo has no row for it last month`);
    }

    // US-1233: top pages merges "/x", "/x/" and "/x/index" on one host; each row is the sum of its
    // forms in Matomo (query strings and hosts stay apart).
    const formKey = (u) => {
      const url = new URL(u);
      let path = url.pathname.endsWith("/index") ? url.pathname.slice(0, -5) : url.pathname;
      path = path.replace(/\/+$/, "") || "/";
      return url.host.toLowerCase() + path + url.search;
    };
    // Over an explicit 90-day range, the same for the package and Matomo: more chance of several forms.
    const day = (offset) => new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
    const [from90, to90] = [day(91), day(2)];
    const rows90 = (await matomo({ method: "Actions.getPageUrls", flat: "1", filter_limit: "-1", date: `${from90},${to90}` })).filter((r) => r.url);
    const groups90 = new Map();
    for (const r of rows90) groups90.set(formKey(r.url), (groups90.get(formKey(r.url)) ?? 0) + r.nb_hits);
    const topPages = await (await page.request.get(`${base}/umbraco/api/content-intelligence/top-pages?from=${from90}&to=${to90}&count=50`, { headers: H, timeout: 120000 })).json();
    for (const row of topPages) assert.equal(row.pageViews, groups90.get(formKey(row.url)), `top pages: ${row.url}`);
    assert.equal(new Set(topPages.map((r) => formKey(r.url))).size, topPages.length, "one row per page");
    console.log(`ok   - top pages ${from90}..${to90}: ${topPages.length} rows, each the sum of its URL forms in Matomo (${rows90.length - groups90.size} Matomo rows were extra forms of a page)`);

    // The same for the last 30 days, which the page API check below uses.
    const allRows = (await matomo({ method: "Actions.getPageUrls", flat: "1", filter_limit: "-1" })).filter((r) => r.url);
    const groups = new Map();
    for (const r of allRows) groups.set(formKey(r.url), (groups.get(formKey(r.url)) ?? 0) + r.nb_hits);

    // Live page figures through the package's own API on this site, for Matomo's most viewed real page
    // (the sample pages may not exist in the Matomo site used for the test): the sum of the page's
    // URL forms ("/x", "/x/", "/x/index"), as the package merges them by default (US-1233).
    const top = allRows.filter((r) => !new URL(r.url).search).sort((a, b) => b.nb_hits - a.nb_hits)[0];
    const topPath = new URL(top.url).pathname;
    const api = await (await page.request.get(`${base}/umbraco/api/content-intelligence/page?url=${encodeURIComponent(topPath)}&period=Last30Days`, { headers: H })).json();
    assert.equal(api.pageViews, groups.get(formKey(top.url)), `page views of ${topPath} from the package's API`);
    console.log(`ok   - the package's page API returns live figures for ${topPath}: ${api.pageViews} page views in the last 30 days (Matomo agrees)`);

    // US-1232: with no Name in the settings, the site is named after its Matomo site.
    const siteList = await (await page.request.get(`${base}/umbraco/api/content-intelligence/sites`, { headers: H })).json();
    const matomoSite = await matomo({ method: "SitesManager.getSiteFromId" });
    assert.equal(siteList[0].name, matomoSite.name, "site name from Matomo");
    console.log(`ok   - the site is named after its Matomo site: "${siteList[0].name}"`);

    // Epic 1309: report sections from Matomo's report metadata, and the per-site settings (ADR-017).
    const R = `${base}/umbraco/api/content-intelligence/reports`;
    const catalog = async () => (await page.request.get(`${R}/catalog`, { headers: H })).json();
    const before = await catalog();
    const ids = before.sections.map((x) => x.id);
    assert.equal(before.canEditSettings, true, "an administrator may change the report settings");
    for (const id of ["visitors", "behaviour", "acquisition"]) assert.ok(ids.includes(id), `section ${id} in ${ids.join(", ")}`);
    assert.ok(!ids.some((id) => /heatmap|recording/i.test(id)), "no heatmaps or session recordings");
    console.log(`ok   - the report sections come from this Matomo: ${before.sections.map((x) => `${x.name} (${x.reports.length})`).join(", ")}`);
    const summary = await (await page.request.get(`${R}/report?id=VisitsSummary.get&period=Last30Days&compare=true`, { headers: H })).json();
    const m30 = await matomo({ method: "VisitsSummary.get" });
    assert.equal(summary.totals.nb_visits, m30.nb_visits, "VisitsSummary.get through the report API");
    console.log(`ok   - the Visits overview report shows ${summary.totals.nb_visits} visits in the last 30 days (Matomo agrees), with the earlier period for comparison`);

    // The tabs: one per section, plus Settings for an administrator; a section's reports load in it.
    await page.goto(`${base}/umbraco/section/content-intelligence`);
    const tabs = dashboard.locator("[role=tab]");
    await tabs.first().waitFor({ timeout: 60000 });
    const tabNames = (await tabs.allTextContents()).map((t) => t.trim());
    assert.ok(tabNames.includes("Overview") && tabNames.includes("Settings"), `tabs: ${tabNames.join(", ")}`);
    await tabs.filter({ hasText: "Visitors" }).first().click();
    const block = dashboard.locator("content-intelligence-report-block");
    await block.first().locator(".tile, tbody tr, .empty").first().waitFor({ timeout: 120000 });
    assert.equal(await dashboard.locator(".error").count(), 0, "no errors in the Visitors tab");
    if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT.replace(/\.png$/, "-visitors.png"), fullPage: true }).catch(() => {});
    console.log(`ok   - the dashboard has tabs (${tabNames.join(", ")}) and the Visitors tab loads its reports`);

    // Hiding a section is stored in Umbraco (key-value store) and applies to the API and the tabs.
    const put = await page.request.put(`${R}/settings`, { headers: { ...H, "Content-Type": "application/json" }, data: { overrides: { acquisition: false } } });
    assert.equal(put.status(), 200, `save settings: ${put.status()}`);
    assert.ok(!(await catalog()).sections.some((x) => x.id === "acquisition"), "acquisition hidden");
    const hiddenReport = before.sections.find((x) => x.id === "acquisition").reports[0].id;
    assert.equal((await page.request.get(`${R}/report?id=${encodeURIComponent(hiddenReport)}&period=Last30Days`, { headers: H })).status(), 404, "a hidden report can't be fetched");
    await page.reload();
    await tabs.first().waitFor({ timeout: 60000 });
    assert.ok(!(await tabs.allTextContents()).some((t) => t.trim() === "Acquisition"), "no Acquisition tab");
    const del = await page.request.delete(`${R}/settings`, { headers: H });
    assert.equal(del.status(), 200);
    assert.ok((await catalog()).sections.some((x) => x.id === "acquisition"), "acquisition back");
    console.log("ok   - hiding Acquisition in the settings removes its tab and its reports (404), and resetting brings it back");

    // Every report this Matomo offers (B1–B7), hidden-by-default ones shown for a moment: each loads.
    const all = (await (await page.request.get(`${R}/settings`, { headers: H })).json()).sections.flatMap((x) => x.reports.map((r) => r.id));
    const showAll = Object.fromEntries(all.map((id) => [id, true]));
    // US-1354: one override per report is far longer than 255 characters; on SQL Server a short column would refuse it.
    assert.equal((await page.request.put(`${R}/settings`, { headers: { ...H, "Content-Type": "application/json" }, data: { overrides: showAll } })).status(), 200,
      `save ${all.length} overrides (${JSON.stringify(showAll).length} characters)`);
    const savedAll = await (await page.request.get(`${R}/catalog`, { headers: H })).json();
    assert.equal(savedAll.sections.flatMap((x) => x.reports).length, all.length, "every report is shown after saving them all");
    console.log(`ok   - saving an override for each of the ${all.length} reports (${JSON.stringify(showAll).length} characters of settings) works and is read back`);
    const failed = [], empty = [], timedOut = [];
    for (const id of all) {
      const res = await page.request.get(`${R}/report?id=${encodeURIComponent(id)}&period=Last30Days&compare=true`, { headers: H, timeout: 120000 }); // large sites: Matomo can take a while
      // US-1382: Matomo's own time limit is the Matomo server's limit, not a package failure.
      if (res.status() === 503 && (await res.json().catch(() => ({}))).code === "matomoTimeLimit") { timedOut.push(id); continue; }
      if (res.status() !== 200) { failed.push(`${id}: ${res.status()} ${(await res.text()).slice(0, 160)}`); continue; }
      const body = await res.json();
      if (!body.rows.length && !Object.keys(body.totals ?? {}).length) empty.push(id);
    }
    // A slow Matomo can make the loop outlast the backoffice login; reloading the backoffice renews it.
    await page.goto(`${base}/umbraco`);
    await page.locator("umb-backoffice-header").waitFor();
    assert.equal((await page.request.delete(`${R}/settings`, { headers: H })).status(), 200);
    assert.deepEqual(failed, [], "every report loads");
    if (timedOut.length)
      console.log(`warn - Matomo ran out of time building ${timedOut.length} report(s) for the last 30 days: ${timedOut.join(", ")} (cron archiving avoids this; the dashboard says so)`);
    console.log(`ok   - all ${all.length} reports load from this Matomo (${empty.length} with no data in the last 30 days${empty.length ? `: ${empty.join(", ")}` : ""})`);

    // Screenshots of every tab (for the PR), with a tall window so each tab fits.
    if (SCREENSHOT) {
      await page.setViewportSize({ width: 1400, height: 3400 });
      await page.goto(`${base}/umbraco/section/content-intelligence`);
      await tabs.first().waitFor({ timeout: 60000 });
      for (const name of (await tabs.allTextContents()).map((t) => t.trim())) {
        await tabs.filter({ hasText: name }).first().click();
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForFunction(() => !/Loading/.test(document.querySelector("content-intelligence-dashboard")?.shadowRoot?.textContent ?? ""), null, { timeout: 60000 }).catch(() => {});
        await page.waitForTimeout(1500);
        await page.screenshot({ path: SCREENSHOT.replace(/\.png$/, `-tab-${name.toLowerCase().replace(/[^a-z]+/g, "-")}.png`) }).catch(() => {});
      }
      await page.setViewportSize({ width: 1400, height: 900 });
    }
  }
  assert.deepEqual(errors, [], "no uncaught browser errors");
} catch (e) {
  console.error("failed calls to the package API:", failedCalls);
  console.error("browser errors:", errorDetails);
  console.error("browser console errors:", consoleErrors.slice(0, 15));
  throw e;
} finally {
  if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT, fullPage: true }).catch(() => {});
  await browser.close();
}
