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

// US-1381: the dashboard opens on Last month: Matomo's period=month for a day in the previous calendar
// month. The 1st of last month in UTC, which is the site's last month except in the first hours of a month.
const now = new Date();
const LAST_MONTH = { period: "month", date: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 10) };

try {
  const anonymous = await page.request.get(`${base}/content-intelligence/api/analytics`, { maxRedirects: 0 });
  assert.ok([401, 302].includes(anonymous.status()), `anonymous API request: expected 401/302, got ${anonymous.status()}`);
  console.log(`ok   - the package's API is mapped without MapControllers() and refuses anonymous requests (${anonymous.status()})`);

  // The users are seeded just after startup; retry the login briefly.
  const login = async (p, user) => {
    for (let attempt = 1; ; attempt++) {
      await p.goto(`${base}/Util/Login`);
      await p.fill("#UserName", user);
      await p.fill("#Password", INSTALL_TEST_PASSWORD);
      await Promise.all([p.waitForLoadState("networkidle"), p.click("#Submit")]);
      if (!p.url().includes("/Util/Login")) return;
      assert.ok(attempt < 10, `${user} still on the login page after ${attempt} attempts`);
      await p.waitForTimeout(3000);
    }
  };
  await login(page, INSTALL_TEST_USER);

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
    assert.equal(await dashboard.locator("select").first().inputValue(), "LastMonth", "the dashboard opens on Last month (US-1381)");
    const lastMonth = await matomo({ method: "VisitsSummary.get", ...LAST_MONTH });
    assert.equal(visits, lastMonth.nb_visits, "Last month visits");
    const m = await matomo({ method: "VisitsSummary.get" });
    // Top pages are on the Behaviour tab since Epic 1309 (the one-page layout when there are no tabs).
    const behaviour = dashboard.locator("[role=tab]", { hasText: "Behaviour" });
    if (await behaviour.count()) await behaviour.first().click();
    await dashboard.locator("table.top-pages tbody tr").first().waitFor({ timeout: 60000 });
    assert.equal(await dashboard.locator(".error, .not-configured").count(), 0, "no errors");
    console.log(`ok   - with three settings, the dashboard opens on Last month with live data: ${visits} visits (Matomo agrees)`);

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

    // US-1374: the Mark add-on, set up with the two lines from its readme.
    const discovery = await (await page.request.get(`${base}/opal/discovery`)).json();
    const ours = discovery.functions.filter((f) => f.name.startsWith("ci_"));
    assert.deepEqual(ours.map((f) => f.name).sort(),
      ["ci_page_insights", "ci_pages_needing_attention", "ci_site_overview", "ci_top_pages", "ci_traffic_sources"], "the five Mark tools");
    for (const f of ours) {
      assert.deepEqual(f.auth_requirements, [{ provider: "OptiID", scope_bundle: "default", required: true }], `${f.name} requires Opti ID`);
      assert.equal(f.endpoint, `/tools/${f.name.replaceAll("_", "-")}`, `${f.name} endpoint`);
    }
    console.log(`ok   - /opal/discovery lists the five Mark tools, each requiring Opti ID (${discovery.functions.length} tools in all)`);

    const callTool = (token) => page.request.post(`${base}/opal/tools/ci-site-overview`, {
      headers: { "Content-Type": "application/json" },
      data: { parameters: { Period: "last 30 days" }, environment: { execution_mode: "interactive" },
        ...(token ? { auth: { provider: "OptiID", credentials: { instance_id: "install-test", access_token: token } } } : {}) },
    });
    for (const [label, token] of [["no token", null], ["a forged token", "eyJhbGciOiJIUzI1NiJ9.e30.forged"]]) { // gitleaks:allow (a fake token the tools must refuse)
      const res = await callTool(token);
      const body = await res.text();
      assert.equal(res.status(), 400, `Mark tool call with ${label}: ${res.status()} ${body.slice(0, 200)}`);
      assert.match(body, /Authorization failed/, `refusal with ${label}`);
      assert.doesNotMatch(body, /Visits/, `no figures with ${label}`);
    }
    console.log("ok   - Mark tool calls with no token or a forged token are refused by Optimizely's Opti ID check (400, no figures)");

    const tool = async (id, params = {}) => {
      const res = await page.request.get(`${base}/install-test/mark?${new URLSearchParams({ tool: id, period: "last 30 days", ...params })}`);
      assert.equal(res.status(), 200, `${id} in the site: ${res.status()}`);
      return res.text();
    };
    const figure = (text, label) => {
      const match = text.match(new RegExp(`^${label}: ([\\d,]+)`, "m"));
      assert.ok(match, `"${label}" in: ${text.slice(0, 300)}`);
      return Number(match[1].replaceAll(",", ""));
    };
    const overview = await tool("ci_site_overview");
    assert.equal(figure(overview, "Visits"), m.nb_visits, "site overview visits from the Mark tool");
    const siteName = (await matomo({ method: "SitesManager.getSiteFromId" })).name;
    assert.ok(overview.includes(`"${siteName}"`), `the answer names the site "${siteName}": ${overview.split("\n")[0]}`);
    const pageAnswer = await tool("ci_page_insights", { url: topPath });
    assert.equal(figure(pageAnswer, "Page views"), api.pageViews, `page views of ${topPath} from the Mark tool`);
    const topAnswer = await tool("ci_top_pages");
    assert.match(topAnswer, /Top \d+ pages by page views:\n1\. /, `top pages answer: ${topAnswer.slice(0, 200)}`);
    console.log(`ok   - the Mark tools' figures match the dashboard API: ${m.nb_visits} visits, ${api.pageViews} page views of ${topPath}`);

    const siteList = await (await page.request.get(`${base}/content-intelligence/api/sites`)).json();
    const matomoSite = await matomo({ method: "SitesManager.getSiteFromId" });
    assert.equal(siteList[0].name, matomoSite.name, "site name from Matomo");
    console.log(`ok   - the site is named after its Matomo site: "${siteList[0].name}"`);

    // Epic 1309: report sections from Matomo's report metadata, and the per-site settings (ADR-017).
    const R = `${base}/content-intelligence/api/reports`;
    const catalog = async () => (await page.request.get(`${R}/catalog`)).json();
    const before = await catalog();
    const ids = before.sections.map((x) => x.id);
    assert.equal(before.canEditSettings, true, "a WebAdmins user (mapped to CmsAdmins) may change the report settings");
    for (const id of ["visitors", "behaviour", "acquisition"]) assert.ok(ids.includes(id), `section ${id} in ${ids.join(", ")}`);
    console.log(`ok   - the report sections come from this Matomo: ${before.sections.map((x) => `${x.name} (${x.reports.length})`).join(", ")}`);
    const summary = await (await page.request.get(`${R}/report?id=VisitsSummary.get&period=Last30Days`)).json();
    assert.equal(summary.totals.nb_visits, m.nb_visits, "VisitsSummary.get through the report API");
    console.log(`ok   - the Visits overview report shows ${summary.totals.nb_visits} visits in the last 30 days (Matomo agrees)`);

    await page.goto(`${base}/content-intelligence/dashboard`);
    const tabs = dashboard.locator("[role=tab]");
    await tabs.first().waitFor({ timeout: 60000 });
    const tabNames = (await tabs.allTextContents()).map((t) => t.trim());
    assert.ok(tabNames.includes("Overview") && tabNames.includes("Settings"), `tabs: ${tabNames.join(", ")}`);
    await tabs.filter({ hasText: "Visitors" }).first().click();
    await dashboard.locator("content-intelligence-report-block").first().locator(".tile, tbody tr, .empty").first().waitFor({ timeout: 120000 });
    assert.equal(await dashboard.locator(".error").count(), 0, "no errors in the Visitors tab");
    if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT.replace(/\.png$/, "-visitors.png"), fullPage: true }).catch(() => {});
    console.log(`ok   - the dashboard has tabs (${tabNames.join(", ")}) and the Visitors tab loads its reports`);

    // Hiding a section is stored in Optimizely's Dynamic Data Store and applies to the API and the tabs.
    const put = await page.request.put(`${R}/settings`, { headers: { "Content-Type": "application/json" }, data: { overrides: { acquisition: false } } });
    assert.equal(put.status(), 200, `save settings: ${put.status()} ${await put.text()}`);
    assert.ok(!(await catalog()).sections.some((x) => x.id === "acquisition"), "acquisition hidden");
    const hiddenReport = before.sections.find((x) => x.id === "acquisition").reports[0].id;
    assert.equal((await page.request.get(`${R}/report?id=${encodeURIComponent(hiddenReport)}&period=Last30Days`)).status(), 404, "a hidden report can't be fetched");
    await page.reload();
    await tabs.first().waitFor({ timeout: 60000 });
    assert.ok(!(await tabs.allTextContents()).some((t) => t.trim() === "Acquisition"), "no Acquisition tab");
    assert.equal((await page.request.delete(`${R}/settings`)).status(), 200);
    assert.ok((await catalog()).sections.some((x) => x.id === "acquisition"), "acquisition back");
    console.log("ok   - hiding Acquisition in the settings removes its tab and its reports (404), and resetting brings it back");

    // Only CmsAdmins may change the settings (ADR-017): an ordinary editor (WebEditors) gets 403.
    const editorPage = await (await browser.newContext()).newPage();
    await login(editorPage, `${INSTALL_TEST_USER}-editor`);
    const editorCatalog = await editorPage.request.get(`${R}/catalog`);
    if (editorCatalog.status() === 200) assert.equal((await editorCatalog.json()).canEditSettings, false, "an editor may not change the report settings");
    const editorPut = await editorPage.request.put(`${R}/settings`, { headers: { "Content-Type": "application/json" }, data: { overrides: { acquisition: false } } });
    assert.equal(editorPut.status(), 403, `editor saving settings: ${editorPut.status()}`);
    assert.ok((await catalog()).sections.some((x) => x.id === "acquisition"), "the editor's attempt changed nothing");
    await editorPage.context().close();
    console.log(`ok   - an editor outside CmsAdmins can't change the settings (catalog ${editorCatalog.status()}${editorCatalog.status() === 200 ? ", canEditSettings false" : ""}; saving: 403)`);

    // Every report this Matomo offers (B1–B7), hidden-by-default ones shown for a moment: each loads.
    const all = (await (await page.request.get(`${R}/settings`)).json()).sections.flatMap((x) => x.reports.map((r) => r.id));
    const showAll = Object.fromEntries(all.map((id) => [id, true]));
    assert.equal((await page.request.put(`${R}/settings`, { headers: { "Content-Type": "application/json" }, data: { overrides: showAll } })).status(), 200);
    const failed = [], empty = [];
    for (const id of all) {
      const res = await page.request.get(`${R}/report?id=${encodeURIComponent(id)}&period=Last30Days&compare=true`, { timeout: 120000 }); // large sites: Matomo can take a while
      if (res.status() !== 200) { failed.push(`${id}: ${res.status()} ${(await res.text()).slice(0, 160)}`); continue; }
      const body = await res.json();
      if (!body.rows.length && !Object.keys(body.totals ?? {}).length) empty.push(id);
    }
    assert.equal((await page.request.delete(`${R}/settings`)).status(), 200);
    assert.deepEqual(failed, [], "every report loads");
    console.log(`ok   - all ${all.length} reports load from this Matomo (${empty.length} with no data in the last 30 days${empty.length ? `: ${empty.join(", ")}` : ""})`);
  }

  // The Insights gadget's page. The empty site has no pages, so the root ("1") is "not a page".
  const insights = await page.goto(`${base}/content-intelligence/insights?id=1`);
  assert.equal(insights.status(), 200, "Insights gadget page");
  await page.locator(".not-a-page").waitFor({ timeout: 30000 });
  console.log("ok   - the Insights gadget page loads (the root is not a page, as expected on an empty site)");

  // US-1350: the Insights page only for content the user may read. ci-restricted: WebAdmins only.
  let seeded;
  for (let i = 0; i < 60 && !seeded; i++) {
    const res = await page.request.get(`${base}/install-test/pages`);
    if (res.status() === 200) seeded = await res.json();
    else await new Promise((r) => setTimeout(r, 2000));
  }
  assert.ok(seeded?.["ci-open"] && seeded?.["ci-restricted"], "the install test pages were seeded");
  const insightsFor = async (p, id) => {
    const res = await p.goto(`${base}/content-intelligence/insights?id=${id}`);
    return { status: res.status(), pageUrl: await p.locator("content-intelligence-page-insights").getAttribute("page-url", { timeout: 5000 }).catch(() => null) };
  };
  const adminRestricted = await insightsFor(page, seeded["ci-restricted"]);
  assert.equal(adminRestricted.status, 200, "an administrator may see a page only WebAdmins can read");
  const editor = await (await browser.newContext()).newPage();
  await login(editor, `${INSTALL_TEST_USER}-editor`);
  const editorRestricted = await insightsFor(editor, seeded["ci-restricted"]);
  assert.equal(editorRestricted.status, 403, `an editor's Insights for a page they may not read: ${editorRestricted.status}`);
  const editorOpen = await insightsFor(editor, seeded["ci-open"]);
  assert.equal(editorOpen.status, 200, "an editor's Insights for a page they may read");
  assert.ok(editorOpen.pageUrl, "the readable page has its public URL");
  await editor.context().close();
  console.log(`ok   - Insights only for pages the user may read: editor 403 on ci-restricted, 200 on ci-open (${editorOpen.pageUrl}); admin 200 on ci-restricted`);

  assert.deepEqual(errors, [], "no uncaught browser errors");
} catch (e) {
  console.error("failed calls to the package API:", failedCalls);
  console.error("browser console errors:", consoleErrors.slice(0, 15));
  throw e;
} finally {
  if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT, fullPage: true }).catch(() => {});
  await browser.close();
}
