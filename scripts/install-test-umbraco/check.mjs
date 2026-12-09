// Install test (US-1222): log in to the empty site's backoffice and open the Content Intelligence dashboard.
//   EXPECT=unconfigured: one "Matomo is not configured" message naming the three settings.
//   EXPECT=configured:   six stat cards, Last 30 days visits equal to Matomo's, and no errors.
import assert from "node:assert/strict";
import { createConnection, createServer } from "node:net";
import { chromium } from "playwright";

const { TARGET, EXPECT, MATOMO_URL, MATOMO_SITE_ID, MATOMO_TOKEN, SCREENSHOT } = process.env;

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
page.on("pageerror", (e) => errors.push(e.message));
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
  await page.goto(`${base}/umbraco`);
  await page.locator("#username-input").fill("admin@example.com", { timeout: 120000 });
  await page.locator("#password-input").fill("InstallTest-1234");
  await page.locator("#umb-login-button").click();
  await page.locator("umb-backoffice-header").waitFor({ timeout: 120000 });
  await page.goto(`${base}/umbraco/section/content/dashboard/content-intelligence`);
  const dashboard = page.locator("content-intelligence-dashboard");
  await dashboard.waitFor({ timeout: 60000 });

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

    // Live page figures through the package's own API on this site, for Matomo's most viewed real page
    // (the sample pages may not exist in the Matomo site used for the test).
    const top = rows.filter((r) => r.label && !/Others/.test(r.label)).sort((a, b) => b.nb_hits - a.nb_hits)[0];
    const topPath = top.label.startsWith("/") ? top.label : `/${top.label}`;
    const api = await (await page.request.get(`${base}/umbraco/api/content-intelligence/page?url=${encodeURIComponent(topPath)}&period=Last30Days`, { headers: H })).json();
    assert.equal(api.pageViews, top.nb_hits, `page views of ${topPath} from the package's API`);
    console.log(`ok   - the package's page API returns live figures for ${topPath}: ${api.pageViews} page views in the last 30 days (Matomo agrees)`);
  }
  assert.deepEqual(errors, [], "no uncaught browser errors");
} finally {
  if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT, fullPage: true }).catch(() => {});
  await browser.close();
}
