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
    const res = await fetch(`${MATOMO_URL.replace(/\/$/, "")}/index.php`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ module: "API", method: "VisitsSummary.get", idSite: MATOMO_SITE_ID, period: "range",
        date: "previous30", format: "JSON", token_auth: MATOMO_TOKEN }),
    });
    const m = await res.json();
    assert.equal(visits, m.nb_visits, "Last 30 days visits");
    await dashboard.locator("table.top-pages tbody tr").first().waitFor({ timeout: 60000 });
    assert.equal(await dashboard.locator(".error, .not-configured").count(), 0, "no errors");
    console.log(`ok   - with three settings, the dashboard shows live data: ${visits} visits in the last 30 days (Matomo agrees)`);
  }
  assert.deepEqual(errors, [], "no uncaught browser errors");
} finally {
  if (SCREENSHOT) await page.screenshot({ path: SCREENSHOT, fullPage: true }).catch(() => {});
  await browser.close();
}
