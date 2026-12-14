import { UMB_ACTION_EVENT_CONTEXT } from "@umbraco-cms/backoffice/action";
import { UMB_AUTH_CONTEXT } from "@umbraco-cms/backoffice/auth";
import { UMB_DOCUMENT_WORKSPACE_CONTEXT, UmbDocumentUrlRepository } from "@umbraco-cms/backoffice/document";
import { UmbElementMixin } from "@umbraco-cms/backoffice/element-api";
import { UmbRequestReloadStructureForEntityEvent } from "@umbraco-cms/backoffice/entity-action";
import { UMB_PROPERTY_DATASET_CONTEXT } from "@umbraco-cms/backoffice/property";
import { ContentIntelligenceDashboardElement } from "./content-intelligence-dashboard.js";
import { ContentIntelligencePageInsightsElement } from "./content-intelligence-page-insights.js";
import type { ContentIntelligenceApiElement } from "./shared.js";
import { ContentIntelligenceVisitsChartElement } from "./visits-chart.js";
import { ContentIntelligenceSourcesElement } from "./sources.js";
import { ContentIntelligenceGoalsElement } from "./goals.js";
import { ContentIntelligenceEventsElement } from "./events.js";
import { ContentIntelligenceSiteSearchElement } from "./site-search.js";
import { ContentIntelligencePageFlowElement } from "./page-flow.js";
import { ContentIntelligenceAudienceElement } from "./audience.js";
import {
  ContentIntelligenceReportBlockElement,
  ContentIntelligenceReportSectionElement,
  ContentIntelligenceReportSettingsElement,
} from "./reports.js";

const API_BASE = "/umbraco/api/content-intelligence";

type ApiElementConstructor = new (...args: any[]) => ContentIntelligenceApiElement;

/**
 * The API requires the BackOfficeAccess policy (US-1114). The backoffice keeps the
 * access token in an httpOnly cookie, so the cookie is always sent. Umbraco 17 and 18
 * also expect an Authorization header with a placeholder token (the server swaps in the
 * cookie's token); Umbraco 19 removed getLatestToken() and its token() resolves to
 * undefined, so no header is sent there (US-1228). getOpenApiConfiguration() exists on
 * all three, so one code path covers them.
 */
function UmbracoApi<T extends ApiElementConstructor>(Base: T) {
  class UmbracoApiElement extends UmbElementMixin(Base) {
    #auth = this.getContext(UMB_AUTH_CONTEXT);

    constructor(...args: any[]) {
      super(...args);
      this.apiBase = API_BASE;
    }

    protected override async requestInit(): Promise<RequestInit> {
      const config = (await this.#auth)?.getOpenApiConfiguration();
      const token = await config?.token();
      return { credentials: "include", headers: token ? { Authorization: `Bearer ${token}` } : {} };
    }
  }
  return UmbracoApiElement;
}

/**
 * Umbraco backoffice dashboard (US-668/670). Registered as a dashboard in
 * Cms.Umbraco's Manifest/umbraco-package.json; routes match the Umbraco adapter's
 * AnalyticsDashboardController.
 */
export class UmbracoContentIntelligenceDashboardElement extends UmbracoApi(ContentIntelligenceDashboardElement) {}

/**
 * Insights workspace view on a document (US-671). Resolves the document's URL
 * the way Umbraco's own "Links" info app does, for the culture being edited
 * (falling back to the first URL), and re-resolves after a publish. With several analytics sites
 * (US-1213, ADR-012) it also asks which site the document belongs to, before setting the URL so
 * the panel fetches once, for the right site.
 */
export class UmbracoContentIntelligencePageInsightsElement extends UmbracoApi(ContentIntelligencePageInsightsElement) {
  #urlRepository = new UmbDocumentUrlRepository(this);
  #unique: string | undefined;
  #culture: string | null = null;

  constructor() {
    super();
    this.consumeContext(UMB_PROPERTY_DATASET_CONTEXT, (dataset) => {
      this.#culture = dataset?.getVariantId().culture ?? null;
      this.#resolveUrl();
    });
    this.consumeContext(UMB_DOCUMENT_WORKSPACE_CONTEXT, (workspace) => {
      this.observe(workspace?.unique, (unique) => {
        this.#unique = unique ?? undefined;
        this.#resolveUrl();
      }, "observeUnique");
    });
    this.consumeContext(UMB_ACTION_EVENT_CONTEXT, (events) => {
      events?.addEventListener(UmbRequestReloadStructureForEntityEvent.TYPE, (e) => {
        if ((e as UmbRequestReloadStructureForEntityEvent).getUnique() === this.#unique) this.#resolveUrl();
      });
    });
  }

  async #resolveUrl() {
    const unique = this.#unique;
    if (!unique) return;
    const [{ data }, site] = await Promise.all([this.#urlRepository.requestItems([unique]), this.#siteOf(unique)]);
    if (unique !== this.#unique) return;
    const urls = (data?.[0]?.urls ?? []).filter((u) => u.url);
    this.site = site?.site;
    this.siteName = site?.name;
    this.pageUrl = (urls.find((u) => u.culture === this.#culture) ?? urls[0])?.url ?? "";
  }

  #sites: Promise<unknown[]> | undefined;

  /** The document's analytics site, or undefined with a single site (nothing to choose, nothing to show). */
  async #siteOf(unique: string): Promise<{ site: string; name: string } | undefined> {
    this.#sites ??= this.apiGet("/sites").then((r) => (r.ok ? r.json() : []), () => []);
    if ((await this.#sites).length < 2) return undefined;
    const res = await this.apiGet(`/document-site?key=${encodeURIComponent(unique)}`).catch(() => undefined);
    return res?.ok ? ((await res.json()) as { site: string; name: string }) : undefined;
  }
}

customElements.define("content-intelligence-visits-chart", ContentIntelligenceVisitsChartElement);
customElements.define("content-intelligence-sources", ContentIntelligenceSourcesElement);
customElements.define("content-intelligence-goals", ContentIntelligenceGoalsElement);
customElements.define("content-intelligence-events", ContentIntelligenceEventsElement);
customElements.define("content-intelligence-site-search", ContentIntelligenceSiteSearchElement);
customElements.define("content-intelligence-page-flow", ContentIntelligencePageFlowElement);
customElements.define("content-intelligence-audience", ContentIntelligenceAudienceElement);
customElements.define("content-intelligence-report-block", ContentIntelligenceReportBlockElement);
customElements.define("content-intelligence-report-section", ContentIntelligenceReportSectionElement);
customElements.define("content-intelligence-report-settings", ContentIntelligenceReportSettingsElement);
customElements.define("content-intelligence-dashboard", UmbracoContentIntelligenceDashboardElement);
customElements.define("content-intelligence-page-insights", UmbracoContentIntelligencePageInsightsElement);
