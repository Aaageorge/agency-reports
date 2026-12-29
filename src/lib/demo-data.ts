import type { PublicReportData } from "@/lib/types";

// Fixed dummy data for the public /demo live sample report.
// No Supabase queries — everything below is hardcoded so the page
// renders fully static with zero auth.
export const DEMO_REPORT: PublicReportData & {
  dateRange: { from: string; to: string };
} = {
  client: {
    agency_id: undefined,
    name: "Northwind Roasters",
    slug: "demo-live",
    logo_url: null,
    primary_color: "#1e40af",
    secondary_color: "#64748b",
  },
  totals: {
    sessions: 1284,
    users: 966,
    conversions: 16,
    revenue: 2380,
    conversionRate: 1.25,
  },
  platforms: [
    {
      platform: "meta_ads",
      label: "Meta Ads",
      totals: {
        spend: 44.92,
        impressions: 2200,
        clicks: 111,
        reach: 2000,
        conversions: 8,
      },
      overTime: [
        { date: "2026-12-22", metrics: { spend: 6.1, impressions: 310, clicks: 14, reach: 290, conversions: 1 } },
        { date: "2026-12-23", metrics: { spend: 7.4, impressions: 402, clicks: 19, reach: 380, conversions: 2 } },
        { date: "2026-12-24", metrics: { spend: 5.8, impressions: 288, clicks: 12, reach: 260, conversions: 0 } },
        { date: "2026-12-25", metrics: { spend: 8.9, impressions: 511, clicks: 24, reach: 470, conversions: 3 } },
        { date: "2026-12-26", metrics: { spend: 6.7, impressions: 356, clicks: 18, reach: 330, conversions: 1 } },
        { date: "2026-12-27", metrics: { spend: 9.92, impressions: 333, clicks: 24, reach: 270, conversions: 1 } },
      ],
    },
  ],
  trafficOverTime: [
    { date: "2026-12-22", sessions: 172, users: 131 },
    { date: "2026-12-23", sessions: 205, users: 158 },
    { date: "2026-12-24", sessions: 148, users: 112 },
    { date: "2026-12-25", sessions: 264, users: 201 },
    { date: "2026-12-26", sessions: 231, users: 178 },
    { date: "2026-12-27", sessions: 264, users: 186 },
  ],
  trafficSources: [
    { name: "Meta Ads", value: 486 },
    { name: "Organic search", value: 342 },
    { name: "Direct", value: 289 },
    { name: "Instagram", value: 167 },
  ],
  topPages: [
    { name: "/collections/coffee", views: 412 },
    { name: "/products/ethiopia-yirgacheffe", views: 356 },
    { name: "/", views: 298 },
    { name: "/pages/subscription", views: 187 },
  ],
  sections: [
    {
      title: "Tracking & Data Health",
      summary: "Tracking gaps are blocking real analysis",
      content:
        "⚠️ No sessions, conversions, or revenue recorded on the store side — the pixel isn't firing on checkout.\n→ Fix: install full e-commerce tracking (Meta pixel + purchase event on the thank-you page).\n→ Until then, every report is flying blind.\nMonday morning decision: prioritize tracking setup before reviewing any metrics.",
    },
    {
      title: "Ad Spend Efficiency",
      summary: "Spend is up, conversions are flat",
      content:
        "Spend hit $44.92 this period but only 8 conversions came through — that's ~$5.60 per conversion, above your usual range.\n→ Action: pause the two weakest ad sets and shift budget to the top performer from Dec 25.\n→ Expected: CPA drops toward $4 within a week.\nMonday morning decision: kill the bottom 2 ad sets before spending another dollar.",
    },
    {
      title: "Traffic & Content",
      summary: "Dec 25 spike is your best day — double down",
      content:
        "Dec 25 was the strongest day: 264 sessions and 3 conversions on $8.90 spend.\n→ Action: replicate that day's creative and offer angle into next week's ads.\n→ Expected: another 2-3 conversions if the pattern holds.\nMonday morning decision: brief your designer on the Dec 25 creative today.",
    },
  ],
  lastUpdated: "2026-12-28T09:00:00.000Z",
  dateRange: { from: "2026-12-22", to: "2026-12-27" },
};
