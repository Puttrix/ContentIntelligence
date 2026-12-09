// Fictional sample figures for the listing screenshots (US-1204): an imaginary outdoor-gear shop,
// shaped like the package's API responses. No real site's analytics are published.

/** "YYYY-MM-DDT00:00" for `daysAgo` days before today, the API's wall-clock format. */
function dayStart(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00`;
}

/** One point per day for the last `days` days up to yesterday; quieter at weekends, a gentle rise. */
function daily(days, base, ratio) {
  return Array.from({ length: days }, (_, i) => {
    const daysAgo = days - i;
    const weekday = new Date(Date.now() - daysAgo * 864e5).getDay();
    const weekend = weekday === 0 || weekday === 6 ? 0.72 : 1;
    const wobble = 1 + 0.06 * Math.sin(i * 1.7);
    const visits = Math.round(base * weekend * wobble * (0.92 + i * 0.006));
    return { start: dayStart(daysAgo), visits, pageViews: Math.round(visits * ratio) };
  });
}

export const summary = {
  visits: 48213, pageViews: 171904, uniqueVisitors: 39870, bounceRate: 38.6, avgTimeOnSiteSeconds: 194, goalsConverted: 1284,
  previous: { visits: 44102, pageViews: 160377, uniqueVisitors: 36950, bounceRate: 41.2, avgTimeOnSiteSeconds: 181, goalsConverted: 1137 },
};

export const live = { visitors: 42, lastMinutes: 30 };

export const visitsOverTime = { interval: "day", points: daily(30, 1650, 3.6) };

export const topPages = [
  { url: "/", pageViews: 38120, uniqueVisitors: 29544, bounceRate: 31.2 },
  { url: "/products/trail-running-shoes/", pageViews: 21407, uniqueVisitors: 15880, bounceRate: 36.9 },
  { url: "/guides/spring-hiking-checklist/", pageViews: 17233, uniqueVisitors: 14102, bounceRate: 58.4 },
  { url: "/products/hiking-boots/", pageViews: 15981, uniqueVisitors: 12077, bounceRate: 34.1 },
  { url: "/pricing/", pageViews: 11764, uniqueVisitors: 9310, bounceRate: 47.3 },
  { url: "/products/", pageViews: 10592, uniqueVisitors: 8641, bounceRate: 22.8 },
  { url: "/guides/choosing-a-tent/", pageViews: 8317, uniqueVisitors: 7206, bounceRate: 61.5 },
  { url: "/products/rain-jackets/", pageViews: 7449, uniqueVisitors: 5983, bounceRate: 39.0 },
  { url: "/contact/", pageViews: 4120, uniqueVisitors: 3508, bounceRate: 44.7 },
  { url: "/about-us/", pageViews: 2861, uniqueVisitors: 2490, bounceRate: 52.6 },
];

export const attention = {
  covered: 40,
  pages: [
    { url: "/products/rain-jackets/", visits: 2104, previousVisits: 3612, editUrl: null,
      status: { level: "needsAttention", reasons: [
        { code: "visits-down", level: "needsAttention", text: "Visits down 42% vs the previous 30 days." },
        { code: "bounce-rate", level: "watch", text: "Bounce rate 51% is 12 points above the site's 39%." },
      ] } },
    { url: "/guides/choosing-a-tent/", visits: 3954, previousVisits: 3810, editUrl: null,
      status: { level: "watch", reasons: [
        { code: "bounce-rate", level: "watch", text: "Bounce rate 62% is 23 points above the site's 39%." },
        { code: "visits-steady", level: "healthy", text: "Visits steady vs the previous 30 days (+4%)." },
      ] } },
    { url: "/pricing/", visits: 6411, previousVisits: 7020, editUrl: null,
      status: { level: "watch", reasons: [
        { code: "exit-rate", level: "watch", text: "Exit rate 46% is 14 points above the site's 32%." },
        { code: "visits-steady", level: "healthy", text: "Visits steady vs the previous 30 days (-9%)." },
      ] } },
  ],
};

export const sources = {
  totalVisits: 48213,
  channels: [
    { channel: "search", visits: 21696, share: 45.0 },
    { channel: "direct", visits: 12053, share: 25.0 },
    { channel: "websites", visits: 5786, share: 12.0 },
    { channel: "social", visits: 4339, share: 9.0 },
    { channel: "aiassistants", visits: 2411, share: 5.0 },
    { channel: "campaigns", visits: 1928, share: 4.0 },
  ],
  websites: [
    { name: "trailforum.example", visits: 1840 }, { name: "outdoorreviews.example", visits: 1322 },
    { name: "hikingclub.example", visits: 904 }, { name: "gearblog.example", visits: 611 },
  ],
  campaigns: [{ name: "spring-sale", visits: 1210 }, { name: "newsletter-april", visits: 718 }],
  aiAssistants: [{ name: "ChatGPT", visits: 1388 }, { name: "Perplexity", visits: 512 }, { name: "Copilot", visits: 309 }, { name: "Gemini", visits: 202 }],
  aiAssistantsAvailable: true,
};

export const goals = {
  configured: true, conversions: 1284, conversionRate: 2.66, revenue: 0,
  goals: [
    { id: "1", name: "Newsletter signup", conversions: 702, conversionRate: 1.46, revenue: 0, previousConversions: 611 },
    { id: "2", name: "Contact form sent", conversions: 341, conversionRate: 0.71, revenue: 0, previousConversions: 322 },
    { id: "3", name: "Size guide download", conversions: 241, conversionRate: 0.5, revenue: 0, previousConversions: 204 },
  ],
  previous: { conversions: 1137, conversionRate: 2.58, revenue: 0 },
};

export const events = {
  total: 18342, highlightCategories: ["Form"], highlightedEvents: 1196,
  events: [
    { category: "Product", action: "Add to wishlist", events: 5210, visits: 3904, value: 0, highlighted: false, previousEvents: 4630 },
    { category: "Video", action: "Play", events: 4118, visits: 3377, value: 0, highlighted: false, previousEvents: 4302 },
    { category: "Guide", action: "Print", events: 2960, visits: 2511, value: 0, highlighted: false, previousEvents: 2402 },
    { category: "Navigation", action: "Size guide open", events: 2804, visits: 2390, value: 0, highlighted: false, previousEvents: 2755 },
    { category: "Form", action: "Submit", events: 1196, visits: 1102, value: 0, highlighted: true, previousEvents: 1040 },
  ],
  names: [{ name: "Trail running shoes video", events: 2210 }, { name: "Spring checklist PDF", events: 1630 }],
  previous: { total: 16904, highlightedEvents: 1040 },
};

export const search = {
  enabled: true, searches: 6120,
  keywords: [
    { keyword: "rain jacket", searches: 812, exitRate: 18.2 }, { keyword: "sizes", searches: 640, exitRate: 22.5 },
    { keyword: "tent", searches: 533, exitRate: 15.0 }, { keyword: "return policy", searches: 401, exitRate: 35.4 },
  ],
  noResultSearches: 488,
  noResultKeywords: [{ keyword: "gift card", searches: 211, exitRate: 48.3 }, { keyword: "kids boots", searches: 139, exitRate: 41.7 }],
  pagesAfterSearch: [{ title: "Rain Jackets", visits: 702 }, { title: "Size guide", visits: 588 }, { title: "Choosing a Tent", visits: 455 }],
  previous: { searches: 5510, noResultSearches: 602 },
};

export const audience = {
  visits: 48213,
  deviceTypes: [{ label: "Smartphone", visits: 27482, share: 57.0 }, { label: "Desktop", visits: 18321, share: 38.0 }, { label: "Tablet", visits: 2410, share: 5.0 }],
  browsers: [{ label: "Chrome", visits: 24106, share: 50.0 }, { label: "Safari", visits: 15428, share: 32.0 }, { label: "Firefox", visits: 4339, share: 9.0 }],
  operatingSystems: [{ label: "iOS", visits: 16392, share: 34.0 }, { label: "Android", visits: 11090, share: 23.0 }, { label: "Windows", visits: 13017, share: 27.0 }],
  countries: [
    { code: "se", name: "Sweden", visits: 21696, share: 45.0 }, { code: "no", name: "Norway", visits: 9643, share: 20.0 },
    { code: "fi", name: "Finland", visits: 6268, share: 13.0 }, { code: "dk", name: "Denmark", visits: 4821, share: 10.0 },
  ],
  regions: [{ label: "Stockholm, Sweden", visits: 9161, share: 19.0 }, { label: "Oslo, Norway", visits: 4339, share: 9.0 }],
};

// --- One page: the Insights tab of /products/rain-jackets/ ---------------------------------

export const pageFigures = {
  url: "/products/rain-jackets/", hasData: true, pageViews: 3721, visits: 2104, bounceRate: 51.0, avgTimeOnPageSeconds: 71, exitRate: 38.4,
  previous: { pageViews: 6155, visits: 3612, bounceRate: 40.2, avgTimeOnPageSeconds: 84, exitRate: 30.1 },
  status: attention.pages[0].status,
};

export const pageVisits = { interval: "day", points: daily(30, 92, 1.75).map((p, i) => ({
  ...p, visits: Math.round(p.visits * (1.35 - i * 0.028)), pageViews: Math.round(p.pageViews * (1.35 - i * 0.028)),
})) };

export const pageSources = {
  totalVisits: 1388,
  channels: [
    { channel: "search", visits: 819, share: 59.0 }, { channel: "direct", visits: 208, share: 15.0 },
    { channel: "social", visits: 167, share: 12.0 }, { channel: "aiassistants", visits: 125, share: 9.0 },
    { channel: "websites", visits: 69, share: 5.0 },
  ],
  websites: [{ name: "outdoorreviews.example", visits: 41 }], campaigns: [],
  aiAssistants: [{ name: "ChatGPT", visits: 88 }, { name: "Perplexity", visits: 37 }], aiAssistantsAvailable: true,
};

export const pageGoals = {
  configured: true, conversions: 64, conversionRate: 3.04, revenue: 0,
  goals: [
    { id: "1", name: "Newsletter signup", conversions: 39, conversionRate: 1.85, revenue: 0, previousConversions: 71 },
    { id: "3", name: "Size guide download", conversions: 25, conversionRate: 1.19, revenue: 0, previousConversions: 40 },
  ],
  previous: { conversions: 111, conversionRate: 3.07, revenue: 0 },
};

export const pageEvents = {
  total: 512, highlightCategories: ["Form"], highlightedEvents: 0,
  events: [
    { category: "Product", action: "Add to wishlist", events: 344, visits: 290, value: 0, highlighted: false, previousEvents: 602 },
    { category: "Navigation", action: "Size guide open", events: 168, visits: 151, value: 0, highlighted: false, previousEvents: 230 },
  ],
  names: [], previous: { total: 832, highlightedEvents: 0 },
};

export const pageFlow = {
  hasData: true, pageViews: 3721, entries: 1388, exits: 1429, loops: 96,
  previousPages: [{ label: "/products/", count: 1104 }, { label: "/", count: 512 }, { label: "/guides/spring-hiking-checklist/", count: 233 }],
  entrySources: [{ channel: "search", visits: 819 }, { channel: "direct", visits: 208 }, { channel: "social", visits: 167 }, { channel: "aiassistants", visits: 125 }],
  previousSiteSearches: [{ label: "rain jacket", count: 402 }],
  followingPages: [{ label: "/products/hiking-boots/", count: 611 }, { label: "/pricing/", count: 388 }, { label: "/contact/", count: 164 }],
  followingSiteSearches: [{ label: "sizes", count: 120 }],
  outlinks: [{ label: "outdoorreviews.example", count: 23 }],
  downloads: [{ label: "rain-jacket-size-guide.pdf", count: 74 }],
};

export const pageAudience = {
  visits: 2104,
  deviceTypes: [{ label: "Smartphone", visits: 1325, share: 63.0 }, { label: "Desktop", visits: 694, share: 33.0 }, { label: "Tablet", visits: 85, share: 4.0 }],
  browsers: [{ label: "Chrome", visits: 947, share: 45.0 }, { label: "Safari", visits: 863, share: 41.0 }],
  operatingSystems: [{ label: "iOS", visits: 799, share: 38.0 }, { label: "Android", visits: 526, share: 25.0 }],
  countries: [{ code: "no", name: "Norway", visits: 820, share: 39.0 }, { code: "se", name: "Sweden", visits: 715, share: 34.0 }],
  regions: [],
};
