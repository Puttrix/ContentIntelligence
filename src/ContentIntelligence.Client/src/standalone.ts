import { ContentIntelligenceDashboardElement } from "./content-intelligence-dashboard.js";
import { ContentIntelligencePageInsightsElement } from "./content-intelligence-page-insights.js";
import { ContentIntelligenceVisitsChartElement } from "./visits-chart.js";
import { ContentIntelligenceSourcesElement } from "./sources.js";
import { ContentIntelligenceGoalsElement } from "./goals.js";
import { ContentIntelligenceEventsElement } from "./events.js";
import { ContentIntelligenceSiteSearchElement } from "./site-search.js";
import { ContentIntelligencePageFlowElement } from "./page-flow.js";
import { ContentIntelligenceAudienceElement } from "./audience.js";

/**
 * Standalone entry (US-1104, US-1136) for hosts without a Lit import map, e.g. the
 * Optimizely CMS shell. Lit is bundled in; the host page sets `api-base`:
 *   <content-intelligence-dashboard api-base="/content-intelligence/api">
 *   <content-intelligence-page-insights api-base="/content-intelligence/api" page-url="/about/">
 */
if (!customElements.get("content-intelligence-visits-chart")) {
  customElements.define("content-intelligence-visits-chart", ContentIntelligenceVisitsChartElement);
}
if (!customElements.get("content-intelligence-sources")) {
  customElements.define("content-intelligence-sources", ContentIntelligenceSourcesElement);
}
if (!customElements.get("content-intelligence-goals")) {
  customElements.define("content-intelligence-goals", ContentIntelligenceGoalsElement);
}
if (!customElements.get("content-intelligence-events")) {
  customElements.define("content-intelligence-events", ContentIntelligenceEventsElement);
}
if (!customElements.get("content-intelligence-site-search")) {
  customElements.define("content-intelligence-site-search", ContentIntelligenceSiteSearchElement);
}
if (!customElements.get("content-intelligence-page-flow")) {
  customElements.define("content-intelligence-page-flow", ContentIntelligencePageFlowElement);
}
if (!customElements.get("content-intelligence-audience")) {
  customElements.define("content-intelligence-audience", ContentIntelligenceAudienceElement);
}
if (!customElements.get("content-intelligence-dashboard")) {
  customElements.define("content-intelligence-dashboard", ContentIntelligenceDashboardElement);
}
if (!customElements.get("content-intelligence-page-insights")) {
  customElements.define("content-intelligence-page-insights", ContentIntelligencePageInsightsElement);
}
