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
const errors = [];
const errorDetails = [];
page.on("pageerror", (e) => { errors.push(e.message); errorDetails.push(`${e.message} at ${page.url()}\n${(e.stack ?? "").split("\n").slice(1, 4).join("\n")}`); });
// Failed calls to the package's API and console errors, printed if a check fails.
const failedCalls = [], consoleErrors = [];
page.on("response", (r) => { if (/content-intelligence/.test(r.url()) && r.status() >= 400) failedCalls.push(`${r.status()} ${r.url()}`); });
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
/** POSTs a Matomo Reporting API call (token in the body) for the last 30 days up to yesterday. */
async function matomo(params) {
  const res = await fetch(`${MATOMO_URL.replace(/\/$/, "")}/index.php`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ module: "API", idSite: MATOMO_SITE_ID, period: "range", date: "previous30", format: "JSON",
      token_auth: MATOMO_TOKEN, ...params }),
  });
  return res.json();
}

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
    const m = await matomo({ method: "VisitsSummary.get" });
    assert.equal(visits, m.nb_visits, "Last 30 days visits");
    await dashboard.locator("table.top-pages tbody tr").first().waitFor({ timeout: 60000 });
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
    console.log(`ok   - with three settings, the dashboard shows live data: ${visits} visits in the last 30 days (Matomo agrees)`);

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
    const rows = await matomo({ method: "Actions.getPageUrls", flat: "1", filter_limit: "-1" });
    const row = rows.find((r) => norm(r.label ?? "") === norm(path));
    if (row) {
      const shown = Number((await panel.locator(".stat .value").first().textContent()).replace(/\D/g, ""));
      assert.equal(shown, row.nb_hits, `page views of ${path}`);
      console.log(`ok   - the Insights tab of ${path} shows its live figures: ${shown} page views in the last 30 days (Matomo agrees)`);
    } else {
      assert.equal(await panel.locator(".no-data").count(), 1, `Matomo has no row for ${path}, so the tab must say so`);
      console.log(`ok   - the Insights tab of ${path} loads and says it has no analytics, as Matomo has no row for it in the last 30 days`);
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
    const topPages = await (await page.request.get(`${base}/umbraco/api/content-intelligence/top-pages?from=${from90}&to=${to90}&count=50`, { headers: H })).json();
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
