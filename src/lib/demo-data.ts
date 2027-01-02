import type { PublicReportData } from "@/lib/types";

// Fixed dummy data for the public /demo live sample report.
// No Supabase queries — everything below is hardcoded so the page
// renders fully static with zero auth.
export const DEMO_REPORT: PublicReportData & {
  dateRange: { from: string; to: string };
} = {
  client: {
    agency_id: undefined,
    agency_name: "Sample Agency",
    name: "Northside Media",
    slug: "demo-live",
    logo_url: null,
    primary_color: "#1e40af",
    secondary_color: "#64748b",
  },
  totals: {
    sessions: 1284,
    users: 966,
    conversions: 58,
    revenue: 26400,
    conversionRate: 4.52,
  },
  platforms: [
    {
      platform: "meta_ads",
      label: "Meta Ads",
      totals: {
        spend: 4482,
        impressions: 440000,
        clicks: 4884,
        reach: 320000,
        conversions: 40,
        ctr: 1.11,
        cpm: 10.19,
        landing_page_views: 3900,
      },
      overTime: [
        { date: "2026-12-22", metrics: { spend: 610, impressions: 62000, clicks: 616, reach: 46400, conversions: 5 } },
        { date: "2026-12-23", metrics: { spend: 740, impressions: 80400, clicks: 836, reach: 60800, conversions: 10 } },
        { date: "2026-12-24", metrics: { spend: 580, impressions: 57600, clicks: 528, reach: 41600, conversions: 0 } },
        { date: "2026-12-25", metrics: { spend: 890, impressions: 102200, clicks: 1056, reach: 75200, conversions: 15 } },
        { date: "2026-12-26", metrics: { spend: 670, impressions: 71200, clicks: 792, reach: 52800, conversions: 5 } },
        { date: "2026-12-27", metrics: { spend: 992, impressions: 66600, clicks: 1056, reach: 43200, conversions: 5 } },
      ],
    },
  ],
  campaigns: [
    { name: "Retargeting", spend: 1398, conversions: 28 },
    { name: "Prospecting", spend: 3084, conversions: 12 },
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
      summary: "One campaign is bleeding money — pause it first",
      content:
        "⚠️ Prospecting campaign burned $3,084 of the $4,482 total spend (69%) and produced just 12 conversions — $257 each, vs $50 on retargeting.\n→ Action: pause prospecting today and move that budget into retargeting.\n→ Worth testing: blended CPA could come back under $150 — no guarantee it holds at scale, but the signal is there.\nDec 24 also spent $580 and produced zero conversions — keep that ad set off until there's a reason to run it.\n→ Action: review its creative and audience before re-enabling.\nMonday morning decision: pause this first, before anything else — the 9am move.",
    },
    {
      title: "Quiet Winner",
      summary: "Retargeting is your best earner — scale it second",
      content:
        "Retargeting spent $1,398 and drove 28 of 40 ad conversions — a $50 CPA, your cheapest by a mile.\n→ Action: raise retargeting budget ~50% and widen the window to 30 days.\n→ Could unlock: a few extra conversions next week at a similar CPA — worth testing; no guarantee it holds at scale, but the signal is there.\nDec 25 was the strongest day: 264 sessions and 15 ad conversions on $890 spend. Note: Dec 25 is Christmas — holiday traffic may be inflating these numbers; compare against Dec 18 (also a Wednesday) for a cleaner baseline.\n→ Action: if Dec 18 confirms the pattern, duplicate that day's creative into a new ad set.\n→ Could unlock: another spike on the next promo day.\nMonday morning decision: then scale this — the 11am move, once the bleed stops.",
    },
    {
      title: "Website Analytics",
      summary: "Clicks up, sessions flat — something's leaking",
      content:
        "Clicks hit 4,884 this period but only 1,284 sessions landed on site — roughly 3,600 clicks never arrived. Sessions include organic, direct, and referral traffic — not just paid — which is why the two numbers will never match exactly; this gap is still too wide.\n→ Action: check ad destination URLs for redirects, broken UTMs, and slow mobile load times.\n→ Worth testing: could recover a chunk of those lost visits without spending more — no guarantee, but the leak is real.\nThe data does not show which channel drove the 58 conversions — needs a manual funnel check.\n→ Action: compare landing pages week-over-week and inspect checkout friction before the next spend increase.\nMonday morning decision: then investigate this — the 2pm move, after the pause and the scale.",
    },
  ],
  lastUpdated: "2026-12-28T09:00:00.000Z",
  dateRange: { from: "2026-12-22", to: "2026-12-27" },
};
