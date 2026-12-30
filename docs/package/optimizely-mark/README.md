# Content Intelligence for Optimizely Mark

Lets Optimizely's AI assistant, Mark (formerly Opal), answer editors' questions with Content Intelligence's Matomo figures: how a page is doing, how the site did last month, which pages need attention, the top pages and where visits came from.

The tools run inside your CMS site, next to Optimizely's own CMS tools for Mark, and Mark calls them with the signed-in editor's Opti ID. They are read-only and return aggregated figures only, never data about individual visitors.

![Mark answering "How did the site do last month?" with Content Intelligence's figures](https://raw.githubusercontent.com/Puttrix/ContentIntelligence/HEAD/docs/package/optimizely-mark/screenshots/mark-answer-with-figures.png)

## Requirements

- Optimizely CMS 13.5 or later with `ContentIntelligence.Optimizely` installed and Matomo configured. This package installs the same version of it.
- Editors who sign in with Opti ID, and Mark set up for your organization. Mark only calls tools with the editor's Opti ID, so the site needs Optimizely's `EPiServer.OptimizelyIdentity` package. Without it, every call is refused with a message saying so.
- The site reachable from the internet, so Mark can call it.

Tested on Optimizely CMS 13.5 with `Optimizely.Cms.Opal.Tools` 13.4.1 and `EPiServer.OptimizelyIdentity` 13.5, and with Mark in December 2026, in plain Mark chat and through the agent below, in the CMS edit view.

## Setup

1. Install the package:

   ```
   dotnet add package ContentIntelligence.Optimizely.Mark
   ```

   It comes with `Optimizely.Cms.Opal.Tools` from Optimizely's NuGet feed, which a CMS 13 site already uses.

   It also needs `Optimizely.Opal.Tools`, which Optimizely publishes on nuget.org rather than on its own feed. If your `nuget.config` uses package source mapping and sends `Optimizely.*` to Optimizely's feed, add this exact id under nuget.org, or the restore fails with NU1101:

   ```xml
   <packageSource key="nuget.org">
     <package pattern="*" />
     <package pattern="Optimizely.Opal.Tools" />
   </packageSource>
   ```

2. In `Startup.cs`, register the tools and map them. If the site already has Optimizely's CMS tools for Mark, only the first line is new:

   ```csharp
   services.AddContentIntelligenceMarkTools();   // in ConfigureServices
   // services.AddCmsOpalTools();                 // Optimizely's own CMS tools, optional

   endpoints.MapOpalTools("/opal/");              // in UseEndpoints
   ```

   Content Intelligence's tools and Optimizely's share one discovery document, `https://<your site>/opal/discovery`. Check that it lists the five `ci_` tools.

3. In Mark, go to **Connectors > Registries > Add tool registry**. Enter a name and the discovery URL, and leave the bearer token empty: the tools use the editor's Opti ID. Then switch the registry on for the instance and for **Chat** under **Connectors > Tools**. If the site's `/opal/discovery` is already registered for Optimizely's CMS tools, Mark picks up the new tools from that registry.

## The Content Intelligence agent

Editors can use the tools from any Mark chat once the registry is on. A Mark agent adds instructions that keep Mark to the figures the tools return, plus a starter prompt. The package doesn't create the agent, because agents live in Mark. Someone with the Mark Administrator or Agent Builder role sets it up once:

1. In Mark, go to **Agents > Your Agents > Add Agent > Specialized Agent**.
2. Set **Name** to `Content Intelligence assistant` and **Id** to `content_intelligence` (or another free id; Mark shows it without the `@`, and editors mention it as `@content_intelligence`). Set **Description** to "Helps editors improve pages with Content Intelligence's Matomo figures." Switch on **Support multi-turn conversation**, so editors can ask follow-up questions, and leave **Trigger from Chat** on.
3. Paste these instructions into **Prompt Template**:

<!-- agent-instructions -->
```text
You help editors improve the content of their website with Content Intelligence's figures from Matomo.

- Before you answer a question about how a page, the site or its traffic is doing, call a Content Intelligence tool: `ci_page_insights`, `ci_site_overview`, `ci_pages_needing_attention`, `ci_top_pages` or `ci_traffic_sources`.
- Page tools need the page's URL. Pass the page's public URL, or its CMS preview URL if the editor is in the edit view. For "this page" in the edit view, use the open page's URL. If you don't know which page the editor means, ask for its URL.
- Use only the figures the tools return. Never estimate, round or invent a number. If a tool returns no figures, "no access" or "try again", tell the editor so and don't guess.
- Whenever you use figures, say which site and period they are for, and that they come from Content Intelligence (Matomo).
- Tie each suggestion to a figure, such as a high bounce rate, few visits or a falling trend, and keep to what an editor can change: text, headings, links, images and calls to action.
- Answer in the language the editor writes in.

The editor's request: [[request]]
```
<!-- /agent-instructions -->

   The last line passes the editor's message to the agent; step 5 adds the `request` variable it names.

4. Under **Starter prompt**, paste the first prompt below. Mark puts it in the chat box when an editor picks the agent, and the editor fills in the brackets.

<!-- starter-prompts -->
- Suggest improvements for the page [page URL], based on its figures.
- Which pages need attention? Give one suggestion for each.
<!-- /starter-prompts -->

   Mark has room for one starter prompt per agent. Editors can type the second one, or any question of their own.
5. Under **Variables**, click **Add Variable**. Set the type to **String**, the name to `request` and the description to "The editor's question or request, exactly as written, including any page URL or period they mention.", tick **Required** and save the variable. Without it the agent gets its instructions but not the editor's question. With it, picking the agent asks for the request.
6. Under **Tools**, click **Add tool** and add the five `ci_` tools from your registry. Mark also adds its own file tools (`read_file`, `list_files` and so on); leave them. Leave other tools out unless the agent should use them too; for example, Optimizely's CMS tools would let it read page content.
7. Save, and use **Test Run** to ask "How did the site do last month?"
8. To let all editors use the agent, open it, click **Share** and under **General access** choose **Anyone in your organization** with **Can view**.

Editors start the agent from Mark chat with **Mention Agent** or by typing `@content_intelligence`, also in the CMS edit view. In the edit view, Mark knows the open page, so "How is this page doing?" works without a URL. The starter prompt's `[page URL]` still has to be filled in; left blank, the agent asks for a URL. The agent answers in the language the editor writes in. An answer usually takes a minute or so, as Mark calls several tools.

![The Content Intelligence assistant picked in Mark chat, with its starter prompt](https://raw.githubusercontent.com/Puttrix/ContentIntelligence/HEAD/docs/package/optimizely-mark/screenshots/mark-agent-starter-prompt.png) Calls still run as the editor, so the access rules below apply.

## The tools

| Tool | What it answers |
|---|---|
| `ci_page_insights` | One page's visits, page views, bounce rate, time on page and exit rate, compared with the earlier period, and its status with reasons. Takes the page's URL. |
| `ci_site_overview` | The site's visits, page views, unique visitors, bounce rate, time on site and goal conversions. |
| `ci_pages_needing_attention` | The most visited pages that need attention or are worth watching, with the reasons. |
| `ci_top_pages` | The most viewed pages. |
| `ci_traffic_sources` | Where visits came from, for the site or for one page. |

Every answer names its period and the site, with the site's name and URL.

**Pages.** Mark doesn't pass the open page to the tools as data; its model writes the page's URL into the tool call (in the CMS edit view, the open page's URL). Any form works: a full URL or a path, with or without the language prefix or the trailing slash, or the CMS preview URL. The tool finds the CMS page and reports on the page's own public URL, the same figures as the Insights gadget, and says which page it matched. A URL with no CMS page is looked up in Matomo as given, and the answer says so. Pages are matched by path, so figures recorded under another host (for example a staging address) count too. Visits that arrived with a query string, such as campaign tags (`?pk_medium=email`), are separate rows in Matomo and aren't included in the page's figures.

## Access

- A call without a valid Opti ID token gets no figures (HTTP 400, "Authorization failed"), as with Optimizely's own CMS tools.
- The editor needs CMS edit access, as for the Content Intelligence dashboard and the Insights gadget. With Opti ID that means the **Content Editors** or **Content Admins** role on this CMS instance in Opti ID; the CMS maps them to its CmsEditors and CmsAdmins roles. A Super Admin without one of those instance roles isn't enough, because the token carries the instance's roles only. Other users get "No access".
- Page figures follow the editor's read access: a page they may not read gets no figures.
- Each editor may make 60 tool calls a minute; one question to Mark usually takes 1 to 4. Over the limit, the answer says when to try again and Matomo isn't asked. Change the limit with `ContentIntelligence:Mark:CallsPerMinute` in appsettings (0 turns it off). Each CMS instance counts its own calls.
- The tools return aggregated figures only (visits, pageviews, sources and the like), never visitor-level data.

## Privacy

- The tools return totals and rates per page or site, never data about individual visitors.
- Mark calls the tools from Optimizely's cloud. The figures become part of the Mark conversation and are handled by Mark like the rest of it, under your organization's Optimizely agreement.
- The site talks only to your own Matomo. The Matomo token stays on the server and is never sent to Mark.
- The tools store nothing. There's no shared secret to configure: each call carries the editor's Opti ID token.

## More

Content Intelligence for Optimizely: [ContentIntelligence.Optimizely](https://www.nuget.org/packages/ContentIntelligence.Optimizely)

Documentation and the source code: <https://github.com/Puttrix/ContentIntelligence>

## License

MIT
