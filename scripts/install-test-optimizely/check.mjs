// Install test (US-1238): log in to the empty Optimizely site and open Content Intelligence.
//   EXPECT=unconfigured: the dashboard says "Matomo is not configured" and names the three settings.
//   EXPECT=configured:   six stat cards, Last 30 days visits equal to Matomo's, page API equal to
//                        Matomo, the Insights gadget page loads, and no errors.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const { TARGET, EXPECT, INSTALL_TEST_USER, INSTALL_TEST_PASSWORD, MATOMO_URL, MATOMO_SITE_ID, MATOMO_TOKEN, SCREENSHOT } = process.env;
const base = `http://${TARGET}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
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
  const anonymous = await page.request.get(`${base}/content-intelligence/api/analytics`, { maxRedirects: 0 });
  assert.ok([401, 302].includes(anonymous.status()), `anonymous API request: expected 401/302, got ${anonymous.status()}`);
  console.log(`ok   - the package's API is mapped without MapControllers() and refuses anonymous requests (${anonymous.status()})`);

  // The editor is seeded just after startup; retry the login briefly.
  for (let attempt = 1; ; attempt++) {
    await page.goto(`${base}/Util/Login`);
    await page.fill("#UserName", INSTALL_TEST_USER);
    await page.fill("#Password", INSTALL_TEST_PASSWORD);
    await Promise.all([page.waitForLoadState("networkidle"), page.click("#Submit")]);
    if (!page.url().includes("/Util/Login")) break;
    assert.ok(attempt < 10, `still on the login page after ${attempt} attempts`);
    await page.waitForTimeout(3000);
  }

  await page.goto(`${base}/content-intelligence/dashboard`);
  const item = page.locator('a.oui-sidebar-menu-item__link[href$="/content-intelligence/dashboard"]');
  await item.waitFor({ timeout: 60000 });
  assert.equal((await item.textContent()).trim(), "Content Intelligence");
  console.log("ok   - the CMS menu has a Content Intelligence item linking to the dashboard");

  const script = await page.request.get(`${base}/_content/ContentIntelligence.Optimizely/content-intelligence/dashboard.js`);
  assert.equal(script.status(), 200, "dashboard script");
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

    // Live page figures through the package's API, for Matomo's most viewed page without a query
    // string: the sum of its URL forms ("/x", "/x/", "/x/index"), merged by default (US-1233).
    const formKey = (u) => {
      const url = new URL(u);
      let path = url.pathname.endsWith("/index") ? url.pathname.slice(0, -5) : url.pathname;
      path = path.replace(/\/+$/, "") || "/";
      return url.host.toLowerCase() + path + url.search;
    };
    const rows = (await matomo({ method: "Actions.getPageUrls", flat: "1", filter_limit: "-1" })).filter((r) => r.url);
    const groups = new Map();
    for (const r of rows) groups.set(formKey(r.url), (groups.get(formKey(r.url)) ?? 0) + r.nb_hits);
    const top = rows.filter((r) => !new URL(r.url).search).sort((a, b) => b.nb_hits - a.nb_hits)[0];
    const topPath = new URL(top.url).pathname;
    const api = await (await page.request.get(`${base}/content-intelligence/api/page?url=${encodeURIComponent(topPath)}&period=Last30Days`)).json();
    assert.equal(api.pageViews, groups.get(formKey(top.url)), `page views of ${topPath} from the package's API`);
    console.log(`ok   - the package's page API returns live figures for ${topPath}: ${api.pageViews} page views in the last 30 days (Matomo agrees)`);

    const siteList = await (await page.request.get(`${base}/content-intelligence/api/sites`)).json();
    const matomoSite = await matomo({ method: "SitesManager.getSiteFromId" });
    assert.equal(siteList[0].name, matomoSite.name, "site name from Matomo");
    console.log(`ok   - the site is named after its Matomo site: "${siteList[0].name}"`);
  }

  // The Insights gadget's page. The empty site has no pages, so the root ("1") is "not a page".
  const insights = await page.goto(`${base}/content-intelligence/insights?id=1`);
  assert.equal(insights.status(), 200, "Insights gadget page");
  await page.locator(".not-a-page").waitFor({ timeout: 30000 });
  console.log("ok   - the Insights gadget page loads (the root is not a page, as expected on an empty site)");

  assert.deepEqual(errors, [], "no uncaught browser errors");
} catch (e) {
  console.error("failed calls to the package API:", failedCalls);
  console.error("browser console errors:", consoleErrors.slice(0, 15));
  throw e;
} finally {
  if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT, fullPage: true }).catch(() => {});
  await browser.close();
}
