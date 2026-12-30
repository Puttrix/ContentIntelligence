# Content Intelligence for Umbraco AI

Lets Umbraco AI's agents and the Agent Copilot read Content Intelligence's Matomo figures, so an editor can ask "how is this site doing?" and get an answer built on real numbers.

An add-on to [ContentIntelligence.Umbraco](https://www.nuget.org/packages/ContentIntelligence.Umbraco), which it installs at the same version.

## Tools

Five read-only tools, listed in Umbraco AI under the **content-read** scope:

| Tool | What it answers |
|---|---|
| Content Intelligence: page figures (`ci_page_insights`) | A page's visits, page views, bounce rate, time on page and exit rate, compared with the previous period, and its status (Healthy, Watch, Needs attention) with the reasons |
| Content Intelligence: site overview (`ci_site_overview`) | The site's key figures, compared with the previous period |
| Content Intelligence: pages needing attention (`ci_pages_needing_attention`) | The pages that need attention or are worth watching, with the reasons |
| Content Intelligence: top pages (`ci_top_pages`) | The most viewed pages, with page views, unique visitors and bounce rate |
| Content Intelligence: traffic sources (`ci_traffic_sources`) | Where visitors came from, for the site or one page |

Each answer names its site and period. The default period is last month.

In the Copilot, the tools know which document the editor has open: "How is this page doing?" gets that page's figures, for the language being edited, from the site the page belongs to. A page that isn't published yet has no figures, and the answer says so. Outside the Copilot, give a URL path such as `/about`, or a document's key.

## Requirements

- ContentIntelligence.Umbraco, configured with a Matomo site (see its readme)
- Umbraco AI with an agent: Umbraco.AI 17.11 or later on Umbraco 17, 18.x on Umbraco 18, 19.x on Umbraco 19, plus Umbraco.AI.Agent

Tested on Umbraco 17.8, 18.3 and 19.0, with Umbraco.AI 17.11, 18.11 and 19.2 and the Agent Copilot.

## Setup

1. Install the package: `dotnet add package ContentIntelligence.Umbraco.AI`
2. In Umbraco AI, enable the tools on an agent, one by one or through the content-read scope. An agent offers its model only the tools enabled on it.

Tools answer as the signed-in user. Users whose user group doesn't have the Content Intelligence section get "no access" instead of figures, as they would on the dashboard.

## The Content Intelligence assistant

A ready-made agent for the Copilot: instructions that keep the model to the figures the tools return, and two starter prompts that editors can click. The package doesn't create it, because an agent needs a chat profile from your own AI provider. An administrator sets it up once:

1. In the **AI** section, under **Agents**, create an agent named `Content Intelligence assistant`.
2. On the **Settings** tab, choose an AI profile, or leave it empty for the default chat profile, and paste these instructions:

<!-- agent-instructions -->
```text
You help editors improve the content of their website with Content Intelligence's figures from Matomo.

- Before you answer a question about how a page, the site or its traffic is doing, call a Content Intelligence tool. For "this page", call the page figures tool without a URL: it uses the page the editor has open.
- Use only the figures the tools return. Never estimate, round or invent a number. If a tool returns no figures, or "no access", tell the editor so and don't guess.
- Whenever you use figures, say which site and period they are for, and that they come from Content Intelligence (Matomo).
- Tie each suggestion to a figure, such as a high bounce rate, few visits, or a falling trend, and keep to what an editor can change: text, headings, links, images and calls to action.
- Answer in the language the editor writes in.
```
<!-- /agent-instructions -->

3. Still on the **Settings** tab, add these starter prompts:

<!-- starter-prompts -->
- Suggest improvements for this page, based on its figures.
- Which pages need attention? Give one suggestion for each.
<!-- /starter-prompts -->

4. On the **Availability** tab, add the **Copilot** surface.
5. On the **Governance** tab, enable the five Content Intelligence tools. Enabling the **Content (Read)** scope instead also gives the agent Umbraco's own tools for reading content.
6. Save. Editors can now pick the agent in the Copilot and click a starter prompt. Users without the Content Intelligence section get "no access" from the tools.

![The Content Intelligence assistant in the Copilot, with its two starter prompts](https://raw.githubusercontent.com/Puttrix/ContentIntelligence/HEAD/docs/package/umbraco-ai/screenshots/copilot-starter-prompts.png)

## Privacy

The tools return totals and rates per page or site, never data about individual visitors. Those figures are sent to the AI provider configured in Umbraco AI, as part of the conversation. Umbraco AI's Copilot also sends that provider the open document's content and the signed-in user's name.
