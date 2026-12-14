// Fictional report figures for the listing screenshots' tabs (Epic 1309): the same imaginary
// outdoor-gear shop as sample-data.mjs, shaped like the package's reports/report responses.
// Report names come from catalog.json (recorded from a real Matomo's report list, no figures).

/** The headline figures of the at-a-glance reports: [this period, previous period]. */
const TOTALS = {
  "VisitsSummary.get": { nb_visits: [48213, 44102], nb_actions: [171904, 160377], nb_actions_per_visit: [3.6, 3.6],
    avg_time_on_site: [194, 181], bounce_rate: [0.386, 0.412] },
  "Actions.get": { nb_pageviews: [171904, 160377], nb_uniq_pageviews: [128455, 120310], nb_downloads: [2210, 1980],
    nb_outlinks: [3954, 3720], nb_searches: [6120, 5430] },
  "VisitFrequency.get": { nb_visits_new: [30120, 28010], nb_visits_returning: [18093, 16092], avg_time_on_site_new: [151, 146],
    avg_time_on_site_returning: [266, 248], bounce_rate_new: [0.44, 0.47], bounce_rate_returning: [0.29, 0.31] },
  "PagePerformance.get": { avg_page_load_time: [2, 3], avg_time_network: [0, 0], avg_time_server: [1, 1], avg_time_dom_completion: [1, 2] },
  // As sample-data.mjs's sources and goals, so the tab's own parts and its reports agree.
  "Referrers.get": { Referrers_visitorsFromSearchEngines: [21696, 20310], Referrers_visitorsFromDirectEntry: [12053, 11630],
    Referrers_visitorsFromWebsites: [5786, 5120], Referrers_visitorsFromSocialNetworks: [4339, 4011],
    Referrers_visitorsFromAIAssistants: [2411, 1380], Referrers_visitorsFromCampaigns: [1928, 1651] },
  "Goals.get": { nb_conversions: [1284, 1137], conversion_rate: [0.0266, 0.0258], revenue: [0, 0], nb_visits_converted: [1201, 1066] },
  "Goals.get?idGoal=ecommerceOrder": { nb_conversions: [612, 540], conversion_rate: [0.0127, 0.0122], revenue: [71240, 63350],
    nb_visits_converted: [598, 531] },
  "Goals.get?idGoal=ecommerceAbandonedCart": { nb_conversions: [1530, 1612], conversion_rate: [0.031, 0.036], revenue: [118900, 124300] },
  "BotTracking.get": { BotTracking_AIChatbotsRequests: [38420, 26110], BotTracking_AIChatbotsAcquiredVisits: [2411, 1380],
    BotTracking_AIChatbotsUniquePageUrls: [412, 388], BotTracking_AIChatbotsNotFoundRequests: [37, 52],
    BotTracking_AIChatbotsUniqueChatbots: [9, 8], BotTracking_AIChatbotsUniqueDocumentUrls: [21, 18] },
  "AIAgents.get": { nb_visits_ai_agent: [318, 141], nb_visits_human: [47895, 43961], avg_time_on_site_ai_agent: [41, 38],
    avg_time_on_site_human: [195, 182] },
};

const PAGES = ["/", "/products/trail-running-shoes/", "/guides/spring-hiking-checklist/", "/products/hiking-boots/", "/pricing/",
  "/products/", "/guides/choosing-a-tent/", "/products/rain-jackets/", "/contact/", "/about-us/", "/guides/", "/products/tents/"];
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const PRODUCTS = ["Trail running shoes", "Rain jacket Storm", "Hiking boots Ridge", "Tent Fjäll 2", "Backpack 35 l", "Merino base layer",
  "Sleeping bag -5°", "Trekking poles", "Headlamp 400", "Water bottle 1 l"];

/** Row labels per report, in display order; `ordered` keeps that order instead of sorting by size. */
const LABELS = {
  "UserCountry.getContinent": ["Europe", "North America", "Asia", "Oceania", "South America", "Africa"],
  "UserLanguage.getLanguage": ["English", "Swedish", "German", "Norwegian", "Danish", "Finnish", "French", "Dutch", "Spanish", "Polish", "Italian", "Japanese"],
  "UserCountry.getCity": ["Stockholm", "Gothenburg", "Oslo", "Copenhagen", "Helsinki", "Malmö", "Berlin", "London", "Uppsala", "Bergen", "Aarhus", "Hamburg"],
  "VisitTime.getVisitInformationPerLocalTime": { ordered: true, labels: range(24, (h) => `${h}h`), curve: (i) => hourCurve(i) },
  "VisitTime.getVisitInformationPerServerTime": { ordered: true, labels: range(24, (h) => `${h}h`), curve: (i) => hourCurve(i) },
  "VisitTime.getByDayOfWeek": { ordered: true, labels: days, curve: (i) => (i < 5 ? 1 - i * 0.03 : 0.72) },
  "Actions.getPageTitles": ["Outdoor gear for every trail", "Trail running shoes", "Spring hiking checklist", "Hiking boots", "Pricing", "All products",
    "Choosing a tent", "Rain jackets", "Contact us", "About us", "Guides", "Tents"],
  "Actions.getEntryPageUrls": PAGES,
  "Actions.getEntryPageTitles": ["Outdoor gear for every trail", "Spring hiking checklist", "Trail running shoes", "Choosing a tent", "Hiking boots", "Rain jackets"],
  "Actions.getExitPageUrls": ["/", "/guides/spring-hiking-checklist/", "/pricing/", "/products/trail-running-shoes/", "/contact/", "/guides/choosing-a-tent/",
    "/products/rain-jackets/", "/about-us/"],
  "Actions.getExitPageTitles": ["Outdoor gear for every trail", "Spring hiking checklist", "Pricing", "Trail running shoes", "Contact us", "Choosing a tent"],
  "Actions.getPageUrlsFollowingSiteSearch": ["/products/rain-jackets/", "/products/trail-running-shoes/", "/products/tents/", "/products/hiking-boots/",
    "/guides/choosing-a-tent/", "/pricing/"],
  "Actions.getSiteSearchCategories": ["Products", "Guides", "Help"],
  "Actions.getOutlinks": ["www.youtube.com", "www.instagram.com", "trailmaps.example.org", "www.facebook.com", "weather.example.com", "nationalparks.example.org"],
  "Actions.getDownloads": ["/media/size-guide.pdf", "/media/spring-catalogue-2026.pdf", "/media/tent-setup-instructions.pdf", "/media/care-guide-jackets.pdf",
    "/media/returns-form.pdf"],
  "Contents.getContentNames": ["Spring sale banner", "Newsletter signup", "Free delivery promo", "Hiking guide teaser", "New arrivals carousel"],
  "VisitorInterest.getNumberOfVisitsPerVisitDuration": { ordered: true, labels: ["0-10s", "11-30s", "31-60s", "1-2 min", "2-4 min", "4-7 min", "7-10 min",
    "10-15 min", "15-30 min", "30+ min"], curve: (i) => [0.26, 0.1, 0.11, 0.14, 0.13, 0.1, 0.06, 0.05, 0.04, 0.01][i] },
  "VisitorInterest.getNumberOfVisitsPerPage": { ordered: true, labels: ["1 page", "2 pages", "3 pages", "4 pages", "5 pages", "6-7 pages", "8-10 pages",
    "11-14 pages", "15-20 pages", "20+ pages"], curve: (i) => [0.39, 0.17, 0.12, 0.09, 0.07, 0.07, 0.05, 0.02, 0.015, 0.005][i] },
  "VisitorInterest.getNumberOfVisitsByVisitCount": { ordered: true, labels: ["1 visit", "2 visits", "3 visits", "4 visits", "5 visits", "6-8 visits",
    "9-14 visits", "15-25 visits", "26-50 visits", "51+ visits"], curve: (i) => [0.62, 0.14, 0.07, 0.04, 0.03, 0.04, 0.03, 0.02, 0.008, 0.002][i] },
  "Referrers.getAll": ["Google", "Direct entry", "Facebook", "trailforum.example", "Bing", "ChatGPT", "outdoorreviews.example", "spring-sale",
    "Instagram", "hikingclub.example", "newsletter-april", "Perplexity"],
  "Referrers.getKeywords": ["Keyword not defined", "rain jacket", "trail running shoes", "hiking boots women", "tent for 2", "spring hiking checklist",
    "waterproof jacket", "lightweight tent"],
  "Referrers.getSearchEngines": ["Google", "Bing", "DuckDuckGo", "Ecosia", "Yahoo!"],
  "Referrers.getSocials": ["Facebook", "Instagram", "Pinterest", "YouTube", "Reddit", "LinkedIn"],
  "Goals.getVisitsUntilConversion": { ordered: true, labels: ["1 visit", "2 visits", "3 visits", "4 visits", "5 visits", "6-10 visits", "11+ visits"],
    curve: (i) => [0.48, 0.2, 0.11, 0.07, 0.05, 0.06, 0.03][i] },
  "Goals.getDaysToConversion": { ordered: true, labels: ["Same day", "1 day", "2 days", "3 days", "4 days", "5 days", "6-7 days", "8-14 days", "15-30 days"],
    curve: (i) => [0.55, 0.12, 0.07, 0.05, 0.04, 0.03, 0.04, 0.06, 0.04][i] },
  "Goals.getItemsName": PRODUCTS,
  "Goals.getItemsCategory": ["Footwear", "Jackets", "Tents", "Backpacks", "Clothing", "Sleeping bags", "Accessories"],
  "BotTracking.getAIChatbotRequests": ["ChatGPT", "Perplexity", "Copilot", "Gemini", "Claude", "Meta AI"],
  "BotTracking.getAIChatbotContentPages": ["/guides/choosing-a-tent/", "/guides/spring-hiking-checklist/", "/products/rain-jackets/",
    "/products/trail-running-shoes/", "/pricing/", "/products/hiking-boots/", "/about-us/"],
  "BotTracking.getAIChatbotContentDocuments": ["/media/size-guide.pdf", "/media/tent-setup-instructions.pdf", "/media/care-guide-jackets.pdf"],
  "BotTracking.getAIChatbotBrokenContent": ["/products/winter-sale/", "/old-catalogue/2023/", "/guides/ski-touring-basics/"],
  "BotTracking.getAIChatbotHumanFavouredPages": ["/", "/products/trail-running-shoes/", "/products/hiking-boots/", "/pricing/", "/products/rain-jackets/"],
  "BotTracking.getAIChatbotAIFavouredPages": ["/guides/choosing-a-tent/", "/guides/spring-hiking-checklist/", "/about-us/", "/guides/", "/contact/"],
};
// Per-goal and per-item reports share the plain report's labels.
for (const id of Object.keys(LABELS)) for (const goal of ["ecommerceOrder", "ecommerceAbandonedCart"]) LABELS[`${id}?idGoal=${goal}`] ??= LABELS[id];

function hourCurve(h) {
  return Math.max(0.05, Math.exp(-((h - 11) ** 2) / 18) * 0.8 + Math.exp(-((h - 20) ** 2) / 8) * 0.6 + 0.04);
}

/** The size of a table report's first figure, before shares: visits-like reports around the site's 48,213 visits. */
function scale(id) {
  if (id.startsWith("Goals.getItems")) return 690;
  if (id.startsWith("Goals.")) return id.includes("Abandoned") ? 1530 : id.includes("ecommerceOrder") ? 612 : 1284;
  if (id.startsWith("BotTracking.")) return id.includes("Broken") ? 37 : id.includes("Documents") ? 860 : 38420;
  if (id === "Actions.getPageTitles") return 171904;
  if (id === "Actions.getOutlinks") return 3954;
  if (id === "Actions.getDownloads") return 2210;
  if (id === "Actions.getPageUrlsFollowingSiteSearch" || id === "Actions.getSiteSearchCategories") return 6120;
  if (id === "Contents.getContentNames") return 92400;
  if (id === "Referrers.getKeywords" || id === "Referrers.getSearchEngines") return 21696;
  if (id === "Referrers.getSocials") return 4339;
  return 48213;
}

/** A gentle, repeatable wobble per row and figure, so neighbouring rows don't look generated. */
const wobble = (i, salt) => 1 + 0.08 * Math.sin(i * 2.3 + salt * 1.1);

function value(metric, i, weight, total, salt) {
  switch (metric.kind) {
    case "percent":
      if (metric.id === "conversion_rate") return Math.round(0.027 * wobble(i, salt) * 1000) / 1000;
      if (metric.id === "exit_rate") return Math.round((0.32 + 0.05 * (i % 4)) * wobble(i, salt) * 1000) / 1000;
      return Math.round((0.3 + 0.04 * (i % 5)) * wobble(i, salt) * 1000) / 1000;
    case "duration":
      return Math.round((metric.id === "avg_time_on_page" ? 70 : 150) * wobble(i, salt + 2) + 8 * (i % 3));
    case "money":
      return Math.round(total * weight * 104 * wobble(i, salt));
    default: {
      const ratio = { entry_bounce_count: 0.38, exit_nb_visits: 0.9, quantity: 1.4, orders: 0.9, page_not_found_404_requests: 0.002,
        unique_human_pageviews: 1, ai_chatbot_requests: 1 }[metric.id] ?? (salt === 0 ? 1 : 0.92);
      return Math.max(1, Math.round(total * weight * ratio * (salt === 0 ? 1 : wobble(i, salt))));
    }
  }
}

/**
 * The reports/report answer for `info` (a catalogue entry): totals for at-a-glance reports, rows for the rest.
 * `editUrl(path)` links page rows to the CMS.
 */
export function reportData(info, { limit = 10, compare = false } = {}, editUrl = () => null) {
  const base = { report: info, currency: "EUR", hasMore: false, previousTotals: null, rows: [] };
  if (info.single) {
    const t = TOTALS[info.id] ?? {};
    const pick = (k) => Object.fromEntries(info.metrics.map((m) => [m.id, t[m.id]?.[k] ?? null]));
    return { ...base, totals: pick(0), previousTotals: compare ? pick(1) : null };
  }
  const spec = LABELS[info.id] ?? range(8, (i) => `Item ${i + 1}`);
  const { labels, ordered = false, curve } = Array.isArray(spec) ? { labels: spec } : spec;
  const raw = labels.map((_, i) => (curve ? curve(i) : 1 / (i + 1.6) ** 1.15));
  const sum = raw.reduce((a, b) => a + b, 0);
  const total = scale(info.id);
  const main = info.metrics[0];
  let rows = labels.map((label, i) => {
    const weight = raw[i] / sum;
    const values = Object.fromEntries(info.metrics.map((m, k) => [m.id, value(m, i, weight, total, k)]));
    return { label, values, share: main && main.kind !== "percent" ? values[main.id] / total : null, editUrl: info.linksToPages ? editUrl(label) : null };
  });
  if (!ordered) rows.sort((a, b) => (b.values[main.id] ?? 0) - (a.values[main.id] ?? 0));
  const totals = main ? { [main.id]: total } : {};
  return { ...base, hasMore: rows.length > limit, rows: rows.slice(0, limit), totals,
    previousTotals: compare && main ? { [main.id]: Math.round(total * 0.92) } : null };
}
