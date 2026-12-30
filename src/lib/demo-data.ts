import type { PublicReportData } from "@/lib/types";

// Fixed dummy data for the public /demo live sample report.
// No Supabase queries — everything below is hardcoded so the page
// renders fully static with zero auth.
export const DEMO_REPORT: PublicReportData & {
  dateRange: { from: string; to: string };
} = {
  client: {
    agency_id: undefined,
    name: "Northside Media",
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
    { name: "/services", views: 412 },
    { name: "/about", views: 356 },
    { name: "/", views: 298 },
    { name: "/contact", views: 187 },
  ],
  sections: [
    {
      title: "Campaign Performance",
      summary: "One campaign is bleeding money — pause it",
      content:
        "⚠️ Prospecting campaign spent $31.20 of the $44.92 total (70%) and produced only 2 conversions — $15.60 each, vs $2.29 on retargeting.\n→ Action: pause prospecting today and move that budget into the retargeting campaign.\n→ Expected: blended CPA drops back under $5 within a week.\nDec 24 also spent $5.80 with zero conversions — check the ad set before re-enabling it.\n→ Action: review that ad set's creative and audience; keep it off until it has a reason to run.\nMonday morning decision: kill prospecting, feed retargeting.",
    },
    {
      title: "Quiet Winner",
      summary: "Retargeting is your best earner — scale it",
      content:
        "Retargeting spent just $13.72 and drove 6 of 8 ad conversions — a $2.29 CPA, your cheapest by far.\n→ Action: increase retargeting budget by 50% and widen the audience window to 30 days.\n→ Expected: 3-4 extra conversions next week at the same CPA.\nDec 25 was the strongest day overall: 264 sessions, 3 conversions on $8.90 spend.\n→ Action: duplicate that day's creative and offer into a new ad set.\n→ Expected: repeat the spike pattern on the next promo day.\nMonday morning decision: scale retargeting before touching anything else.",
    },
    {
      title: "Traffic Quality",
      summary: "Clicks up, sessions flat — something's leaking",
      content:
        "Clicks rose to 111 (+22% vs last period) but site sessions only grew ~6% — roughly 30 clicks never reached the page.\n→ Action: check the ad destination URLs for redirects and UTM breakage.\n→ Expected: recover most of those lost sessions without spending more.\nConversion rate sits at 1.25% — down from 2.1% last period with no clear cause in the data.\n→ Action: compare landing pages week-over-week and inspect the checkout flow for friction.\n→ Expected: identify whether it's a page problem or a tracking gap.\nThe data does not show this — needs a manual funnel check.\nMonday morning decision: trace the missing clicks before scaling spend.",
    },
  ],
  lastUpdated: "2026-12-28T09:00:00.000Z",
  dateRange: { from: "2026-12-22", to: "2026-12-27" },
};
