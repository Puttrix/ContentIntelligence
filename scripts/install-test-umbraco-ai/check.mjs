// Umbraco AI add-on install test (US-1365): sign in, then use Umbraco AI's management API as the
// signed-in administrator.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { chromium } from "playwright";

const base = "https://localhost:8090";
const [host, port] = process.env.TARGET.split(":");
const proxy = createServer((c) => { const s = createConnection(Number(port), host); c.pipe(s).pipe(c); c.on("error", () => s.destroy()); s.on("error", () => c.destroy()); });
await new Promise((r) => proxy.listen(8090, "127.0.0.1", r));
proxy.unref();
const TOOLS = ["ci_page_insights", "ci_site_overview", "ci_pages_needing_attention", "ci_top_pages", "ci_traffic_sources"];
const SECTION = "ContentIntelligence.Section";
// The Content Intelligence assistant as the add-on's readme describes it (US-1367): the test sets it up
// from the readme's own text, so the documented agent is the one tested.
const readme = readFileSync("/check/README.md", "utf8");
const between = (name) => readme.match(new RegExp(`<!-- ${name} -->\\n([\\s\\S]*?)\\n<!-- /${name} -->`))?.[1];
const INSTRUCTIONS = between("agent-instructions")?.replace(/^```text\n|\n```$/g, "");
const STARTERS = between("starter-prompts")?.split("\n").map((l) => l.replace(/^- /, "").trim()).filter(Boolean) ?? [];
assert.ok(INSTRUCTIONS?.includes("Never estimate, round or invent a number"), "the readme has no agent instructions");
assert.equal(STARTERS.length, 2, `the readme should have two starter prompts: ${STARTERS}`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
const page = await ctx.newPage();
page.context().setDefaultTimeout(120000);
let token;
page.on("request", (r) => { const a = r.headers()["authorization"]; if (a?.startsWith("Bearer ") && r.url().includes("/management/api")) token = a; });
const call = async (method, path, body) => {
  const r = await ctx.request.fetch(`${base}/umbraco${path}`, { method, timeout: 120000,
    headers: { ...(token ? { authorization: token } : {}), "content-type": "application/json" }, data: body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let json; try { json = JSON.parse(text); } catch {}
  if (r.status() >= 400) throw new Error(`${method} ${path}: HTTP ${r.status()} ${text.slice(0, 600)}`);
  return { json, text, location: r.headers()["location"] };
};
const ai = (method, path, body) => call(method, `/ai/management/api/v1${path}`, body);
const items = (r) => r.json?.items ?? r.json ?? [];

try {
  await page.goto(`${base}/umbraco`);
  await page.locator("#username-input").fill("admin@example.com", { timeout: 120000 });
  await page.locator("#password-input").fill("InstallTest-1234");
  await page.locator("#umb-login-button").click();
  await page.locator("umb-backoffice-header").waitFor({ timeout: 120000 });
  // Umbraco 17 and 18 send a bearer token; 19 signs the backoffice in with a cookie, which these requests share.
  for (let i = 0; i < 20 && !token; i++) await page.waitForTimeout(500);

  // 1. The five tools are listed, each under content-read.
  const tools = items(await ai("GET", "/tools"));
  for (const id of TOOLS) {
    const tool = tools.find((t) => t.id === id);
    assert.ok(tool, `tool ${id} not listed (listed: ${tools.map((t) => t.id).join(", ")})`);
    assert.equal(tool.scopeId, "content-read", `${id}: ${JSON.stringify(tool)}`);
  }
  console.log(`ok   - Umbraco AI lists the five tools under content-read: ${TOOLS.join(", ")}`);

  // 2. An agent with two of them enabled, on the scripted model (it calls ci_site_overview).
  await ai("POST", "/connections", { alias: "scripted", name: "Scripted", providerId: "scripted", isActive: true, settings: { tool: "ci_site_overview" } });
  const connectionId = items(await ai("GET", "/connections")).find((c) => c.alias === "scripted")?.id;
  await ai("POST", "/profiles", { alias: "scripted-chat", name: "Scripted chat", capability: "Chat", model: { providerId: "scripted", modelId: "scripted" },
    connectionId, settings: { $type: "chat", contextIds: [], guardrailIds: [] }, tags: [] });
  const profileId = items(await ai("GET", "/profiles")).find((p) => p.alias === "scripted-chat")?.id;
  // The Copilot gets the readme's agent below; this one is on every other surface.
  const surfaces = items(await ai("GET", "/agents/surfaces")).map((s) => s.id ?? s.alias).filter(Boolean);
  const copilotSurfaces = surfaces.filter((s) => /copilot/i.test(s));
  assert.ok(copilotSurfaces.length, `no Copilot surface (surfaces: ${surfaces})`);
  const surfaceIds = surfaces.filter((s) => !copilotSurfaces.includes(s));
  await ai("POST", "/agents", { alias: "ci-test", name: "CI test", agentType: "standard", profileId, surfaceIds, guardrailIds: [], allowedUserGroupIds: [], starterPrompts: [],
    config: { $type: "standard", instructions: "Answer with Content Intelligence's figures.", allowedToolIds: ["ci_site_overview", "ci_page_insights"],
      allowedToolScopeIds: [], contextIds: [], memoryMode: "None", includePersonalContext: false } });
  // The run's messages, decoded (the raw JSON escapes apostrophes as \u0027).
  const ask = async () => {
    const r = await ai("POST", "/agents/ci-test/run", { messages: [{ role: "user", content: "How is the site doing?" }] });
    return r.json ? JSON.stringify(r.json) : r.text;
  };

  const answer = await ask();
  assert.match(answer, /Source: Matomo, via Content Intelligence/, `no figures in the answer: ${answer.slice(0, 800)}`);
  assert.match(answer, /visits/i, `no visits in the answer: ${answer.slice(0, 800)}`);
  assert.doesNotMatch(answer, /couldn't get figures|No access/, answer.slice(0, 800));
  console.log("ok   - the agent's model called ci_site_overview and got Matomo's figures");

  // 2b. Each tool through Umbraco AI, with arguments, against the dashboard's API for the same period
  //     (US-1368). The scripted model calls the tool the question names with the JSON after "args:".
  await ai("POST", "/agents", { alias: "ci-all", name: "CI all tools", agentType: "standard", profileId, surfaceIds, guardrailIds: [], allowedUserGroupIds: [], starterPrompts: [],
    config: { $type: "standard", instructions: "Answer with Content Intelligence's figures.", allowedToolIds: TOOLS, allowedToolScopeIds: [], contextIds: [], memoryMode: "None", includePersonalContext: false } });
  const tool = async (id, args = {}) => {
    const r = await ai("POST", "/agents/ci-all/run", { messages: [{ role: "user", content: `${id} args:${JSON.stringify(args)}` }] });
    // The run's JSON, or its stream's data lines: the answer is the string the scripted model wrote.
    const found = [];
    const walk = (v) => { if (typeof v === "string") { if (v.startsWith("Scripted answer: ")) found.push(v.slice(17)); } else if (v && typeof v === "object") Object.values(v).forEach(walk); };
    if (r.json) walk(r.json);
    else for (const line of r.text.split("\n")) { try { walk(JSON.parse(line.replace(/^data:\s*/, ""))); } catch {} }
    const text = found.sort((a, b) => b.length - a.length)[0];
    assert.ok(text, `${id}: no answer in the run: ${r.text.slice(0, 600)}`);
    assert.doesNotMatch(text, /couldn't get figures|No access|Unknown/, `${id}: ${text}`);
    return text;
  };
  const dashboard = async (path) => (await call("GET", `/api/content-intelligence/${path}`)).json;
  const figure = (text, label) => {
    const m = text.match(new RegExp(`${label}: ([\\d,]+)`));
    assert.ok(m, `no "${label}" in: ${text}`);
    return Number(m[1].replaceAll(",", ""));
  };
  const site = await dashboard("analytics?period=LastMonth");
  const overview = await tool("ci_site_overview");
  assert.match(overview, /period last month/, overview);
  assert.equal(figure(overview, "Visits"), site.visits, `visits: ${overview}`);
  assert.equal(figure(overview, "Page views"), site.pageViews, `page views: ${overview}`);
  console.log(`ok   - ci_site_overview: ${site.visits} visits and ${site.pageViews} page views, as on the dashboard`);

  const top = await dashboard("top-pages?period=LastMonth&count=5");
  assert.ok(top.length > 0, "the dashboard lists no top pages for last month");
  const topText = await tool("ci_top_pages", { count: 5 });
  top.forEach((p, i) => assert.ok(topText.includes(`${i + 1}. ${p.url}: ${p.pageViews.toLocaleString("en-US")} page views`), `top page ${i + 1} (${p.url}, ${p.pageViews}): ${topText}`));
  console.log(`ok   - ci_top_pages with count 5: the dashboard's five pages, in order, with their page views`);

  const pageData = await dashboard(`page?period=LastMonth&url=${encodeURIComponent(top[0].url)}`);
  const pageText = await tool("ci_page_insights", { url: top[0].url });
  assert.equal(figure(pageText, "Visits"), pageData.visits, `visits of ${top[0].url}: ${pageText}`);
  assert.equal(figure(pageText, "Page views"), pageData.pageViews, `page views of ${top[0].url}: ${pageText}`);
  console.log(`ok   - ci_page_insights for ${top[0].url}: ${pageData.visits} visits, as on the dashboard`);

  const sources = await dashboard("sources?period=LastMonth");
  const sourcesText = await tool("ci_traffic_sources");
  assert.ok(sourcesText.includes(`(${sources.totalVisits.toLocaleString("en-US")} visits)`), `total ${sources.totalVisits}: ${sourcesText}`);
  console.log(`ok   - ci_traffic_sources: ${sources.totalVisits} visits by channel, as on the dashboard`);
  // US-1484: the attention list has a time budget for its day-by-day lookups (20 s), so it's compared too.
  const attention = await dashboard("attention?period=LastMonth");
  const attentionText = await tool("ci_pages_needing_attention");
  assert.ok(attentionText.includes(`Judged the ${attention.covered} most visited pages.`), `covered ${attention.covered}: ${attentionText}`);
  console.log(`ok   - ci_pages_needing_attention: judged the ${attention.covered} most visited pages, as on the dashboard (${attention.leftOut} left out on the dashboard's load)`);

  // 3. The readme's Content Intelligence assistant, in the Copilot (US-1367), on the open page (US-1366):
  //    the tools get that page without a URL being given. The scripted model calls the tool the question
  //    names, or the one its wording points to.
  await ai("POST", "/agents", { alias: "content-intelligence-assistant", name: "Content Intelligence assistant", agentType: "standard", profileId,
    surfaceIds: copilotSurfaces, guardrailIds: [], allowedUserGroupIds: [], starterPrompts: STARTERS.map((prompt) => ({ prompt })),
    config: { $type: "standard", instructions: INSTRUCTIONS, allowedToolIds: TOOLS, allowedToolScopeIds: [], contextIds: [], memoryMode: "None", includePersonalContext: false } });
  console.log("ok   - created the readme's Content Intelligence assistant: its instructions, five tools and two starter prompts");
  if (process.env.SCREENSHOTS) {
    // The agent in the backoffice, for the readme's steps.
    await page.getByRole("link", { name: "AI", exact: true }).or(page.getByRole("tab", { name: "AI", exact: true })).first().click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${process.env.SCREENSHOTS}/ai-section.png` });
    await page.getByText("Content Intelligence assistant").first().click().catch(async () => {
      await page.getByText("Agents", { exact: true }).first().click();
      await page.waitForTimeout(2000);
      await page.getByText("Content Intelligence assistant").first().click();
    });
    await page.waitForTimeout(3000);
    console.log(`     (agent page: ${page.url()})`);
    await page.screenshot({ path: `${process.env.SCREENSHOTS}/agent.png`, fullPage: true });
    for (const tab of ["Availability", "Governance"]) {
      await page.getByRole("tab", { name: tab }).or(page.getByText(tab, { exact: true })).first().click().catch(() => {});
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${process.env.SCREENSHOTS}/agent-${tab.toLowerCase()}.png`, fullPage: true });
    }
  }
  const tree = async (path) => items(await call("GET", `/management/api/v1/tree/document/${path}`));
  const named = (list, name) => list.find((d) => d.variants?.some((v) => v.name === name));
  const home = named(await tree("root?skip=0&take=50"), "Home");
  assert.ok(home, "sample page Home not found");
  const draft = named(await tree(`children?parentId=${home.id}&skip=0&take=50`), "Draft Plans");
  assert.ok(draft, "sample page Draft Plans not found");
  const sidebar = page.locator("uai-copilot-sidebar");
  const open = async (doc) => {
    await page.goto(`${base}/umbraco/section/content/workspace/document/edit/${doc.id}`);
    await page.getByRole("button", { name: "AI Assistant" }).click();
    await sidebar.locator("textarea, uui-textarea, [contenteditable=true]").first().waitFor();
  };
  // question: text to type, or { starter } to click one of the agent's starter prompts.
  const copilot = async (doc, question, expected, shot) => {
    await open(doc);
    if (question.starter) {
      const starter = sidebar.getByText(question.starter, { exact: true }).first();
      // Starter prompts show in an empty chat: clear the earlier question's chat first.
      if (!(await starter.waitFor({ timeout: 5000 }).then(() => true, () => false))) {
        const buttons = await sidebar.getByRole("button").evaluateAll((bs) => bs.map((b) => b.getAttribute("label") || b.getAttribute("title") || b.getAttribute("aria-label") || b.textContent.trim()));
        console.log(`     (clearing the chat; sidebar buttons: ${JSON.stringify(buttons)})`);
        await sidebar.getByRole("button", { name: /clear|new|delete|reset/i }).first().click();
        const confirm = page.locator("umb-confirm-modal, uui-dialog").getByRole("button", { name: /clear|delete|confirm|yes|ok/i }).first();
        if (await confirm.waitFor({ timeout: 3000 }).then(() => true, () => false)) await confirm.click();
      }
      const shown = await starter.waitFor({ timeout: 30000 }).then(() => true, () => false);
      await page.waitForTimeout(1000);
      if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${shot}-starters.png` });
      assert.ok(shown, `the Copilot doesn't show the starter prompt ${JSON.stringify(question.starter)}`);
      await starter.click();
    } else {
      await sidebar.locator("textarea, uui-textarea, [contenteditable=true]").first().click();
      await page.keyboard.type(question);
      await page.keyboard.press("Enter");
    }
    // The answer is in the sidebar's shadow DOM, which Playwright's text locator reads.
    const answer = sidebar.getByText(expected).first();
    const started = Date.now();
    const found = await answer.waitFor({ timeout: 60000 }).then(() => true, () => false);
    console.log(`     (shown after ${Math.round((Date.now() - started) / 1000)} s)`);
    await page.waitForTimeout(1000);
    if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${shot}.png` });
    assert.ok(found, `the Copilot shows no answer with ${JSON.stringify(expected)}`);
    // Close the sidebar for the next question.
    await page.getByRole("button", { name: "AI Assistant" }).click().catch(() => {});
  };
  await copilot(home, { starter: STARTERS[0] }, 'Page "Home" (/)', "copilot-improve");
  console.log(`ok   - in the Copilot on Home, the starter prompt "${STARTERS[0]}" got Home's figures, with no URL given`);
  // The answer itself (US-1484): the list is back within its time budget, even on a busy Matomo.
  await copilot(home, { starter: STARTERS[1] }, "most visited pages", "copilot-attention");
  console.log(`ok   - the starter prompt "${STARTERS[1]}" got the pages needing attention`);
  await copilot(home, "How is this page doing? ci_page_insights", 'Page "Home" (/)', "copilot-home");
  console.log("ok   - in the Copilot, \"How is this page doing?\" on Home got Home's figures, with no URL given");
  await copilot(draft, "How is this page doing? ci_page_insights", '"Draft Plans" has no public URL yet', "copilot-draft");
  console.log("ok   - on the unpublished page Draft Plans, the Copilot says it has no public URL yet");

  // Optional live check (US-1368): with LIVE_MODEL_ENDPOINT, the readme's agent on a real model (any
  // OpenAI-compatible endpoint, e.g. a local Ollama) gets one Copilot question; only a tool call is checked.
  if (process.env.LIVE_MODEL_ENDPOINT) {
    await ai("POST", "/connections", { alias: "live", name: "Live model", providerId: "openai", isActive: true,
      settings: { apiKey: process.env.LIVE_MODEL_KEY || "none", endpoint: process.env.LIVE_MODEL_ENDPOINT } });
    const liveConnection = items(await ai("GET", "/connections")).find((c) => c.alias === "live")?.id;
    await ai("POST", "/profiles", { alias: "live-chat", name: "Live chat", capability: "Chat", model: { providerId: "openai", modelId: process.env.LIVE_MODEL },
      connectionId: liveConnection, settings: { $type: "chat", contextIds: [], guardrailIds: [] }, tags: [] });
    const liveProfile = items(await ai("GET", "/profiles")).find((p) => p.alias === "live-chat")?.id;
    const agent = items(await ai("GET", "/agents")).find((a) => a.alias === "content-intelligence-assistant");
    const current = (await ai("GET", `/agents/${agent.id}`)).json;
    await ai("PUT", `/agents/${agent.id}`, { ...current, profileId: liveProfile });
    await open(home);
    await sidebar.getByRole("button", { name: "Clear chat" }).click({ timeout: 5000 }).catch(() => {});
    await sidebar.locator("textarea, uui-textarea, [contenteditable=true]").first().click();
    await page.keyboard.type("How is this page doing?");
    await page.keyboard.press("Enter");
    const called = sidebar.getByText(/^ci_[a-z_]+$/).first();
    const ok = await called.waitFor({ timeout: 300000 }).then(() => true, () => false);
    await page.waitForTimeout(ok ? 20000 : 0);
    if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/copilot-live.png` });
    assert.ok(ok, `the live model (${process.env.LIVE_MODEL}) called no Content Intelligence tool within 5 minutes`);
    console.log(`ok   - live: ${process.env.LIVE_MODEL} called ${await called.textContent()} for "How is this page doing?"`);
  } else {
    console.log("skip - live model check (set LIVE_MODEL_ENDPOINT and LIVE_MODEL to run it)");
  }

  // 4. Without the Content Intelligence section, the tool answers "No access".
  const groups = items(await call("GET", "/management/api/v1/user-group?skip=0&take=100"));
  const admin = groups.find((g) => g.alias === "admin");
  assert.ok(admin?.sections.includes(SECTION), `Administrators group lacks ${SECTION}: ${admin?.sections}`);
  const { id, ...model } = admin;
  await call("PUT", `/management/api/v1/user-group/${id}`, { ...model, sections: admin.sections.filter((s) => s !== SECTION) });
  const denied = await ask();
  assert.match(denied, /No access: Content Intelligence's figures are for users with access to the Content Intelligence section/, denied.slice(0, 800));
  assert.doesNotMatch(denied, /Source: Matomo/, denied.slice(0, 800));
  console.log("ok   - without the Content Intelligence section, the tool answers \"No access\"");
} finally {
  await browser.close();
}
