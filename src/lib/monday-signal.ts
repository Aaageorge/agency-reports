import type { PublicReportData } from "@/lib/types";

// "Monday Signal" — the one-page client-facing output.
// One result, one decision, one date. Derived deterministically
// from the full report data (no AI call needed at export time).

export interface MondaySignal {
  clientName: string;
  agencyName: string | null;
  weekLabel: string | null;
  empty: boolean;
  resultHeadline: string;
  resultContext: string[];
  spendLine: string | null;
  decisions: string[];
  nextWhat: string;
  nextBy: string | null;
  contingency: string | null;
  checklist: string[];
}

export const EMPTY_SIGNAL_CHECKLIST = [
  "Install the Meta pixel on the site",
  "Fire a test purchase/lead event to confirm it tracks",
  "Install GA4 (or your analytics tool) and link it to the report",
  "Reconnect the ad account and run the first sync",
];

function fmtMoney(n: number): string {
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function fmtDate(d: string): string {
  return new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

// Monday Signal cadence: the signal lands the Monday after the report
// week, and the confirmation checkpoint is the Thursday of that week —
// i.e. the next Thursday at least 7 days after the period end.
// Dec 27 (Sun) → Jan 3 + 4 days → Thursday, Jan 7.
function nextThursday(afterIso: string): string {
  const d = new Date(`${afterIso.slice(0, 10)}T00:00:00`);
  d.setDate(d.getDate() + 7);
  while (d.getDay() !== 4) d.setDate(d.getDate() + 1);
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

function weekLabel(range?: { from: string; to: string } | null): string | null {
  if (!range?.from || !range?.to) return null;
  return `Week of ${fmtDate(range.from)} – ${new Date(
    `${range.to.slice(0, 10)}T00:00:00`
  ).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
}

// Empty = no traffic AND no conversions AND negligible spend. Checked
// before any campaign logic so a dataless report emits ONE tracking
// decision instead of one per section.
function isEmpty(report: PublicReportData, spend: number): boolean {
  return (
    report.totals.sessions === 0 &&
    report.totals.conversions === 0 &&
    spend < 1
  );
}

// Pull "→ Action: ..." style lines out of AI section content so the
// Monday Signal reuses the insights already written for the deep dive.
function extractActions(report: PublicReportData): string[] {
  const actions: string[] = [];
  for (const s of report.sections ?? []) {
    for (const line of (s.content ?? "").split("\n")) {
      const m = line.match(/→\s*Action:\s*(.+)/i);
      if (m) {
        let text = m[1].trim();
        if (text) text = text[0].toUpperCase() + text.slice(1);
        if (text && !actions.includes(text)) actions.push(text);
      }
    }
  }
  return actions;
}

export function buildMondaySignal(report: PublicReportData): MondaySignal {
  const base = {
    clientName: report.client.name,
    agencyName: report.client.agency_name ?? null,
    weekLabel: weekLabel(report.dateRange),
    checklist: [] as string[],
  };

  const t = report.totals;
  const platforms = report.platforms ?? [];

  // Total paid spend across platforms (fall back to legacy ads block).
  const spend =
    platforms.reduce(
      (s, p) => s + (Number(p.totals.spend) || 0),
      0
    ) || (report.ads?.spend ?? 0);

  if (isEmpty(report, spend)) {
    return {
      ...base,
      empty: true,
      resultHeadline: "No data captured this week.",
      resultContext: [],
      spendLine: null,
      decisions: [
        "Install GA4 and the Meta pixel before any budget moves.",
      ],
      nextWhat: "Confirm tracking fires on every conversion event",
      nextBy: `by ${nextThursday(
        report.dateRange?.to ?? new Date().toISOString()
      )}`,
      contingency:
        "If it doesn't fire, no spend decisions can be made — tracking comes first.",
      checklist: EMPTY_SIGNAL_CHECKLIST,
    };
  }

  // Top platform by spend drives the RESULT line.
  const top = [...platforms].sort(
    (a, b) => (Number(b.totals.spend) || 0) - (Number(a.totals.spend) || 0)
  )[0];

  const topSpend = top ? Number(top.totals.spend) || 0 : spend;
  const topConv = top ? Number(top.totals.conversions) || 0 : 0;
  const cpa = topConv > 0 ? topSpend / topConv : null;

  // RESULT = one headline line + optional campaign breakdown
  // ("retargeting cheap, prospecting bleeding" — generated from data).
  const resultHeadline =
    top && topConv > 0 && cpa !== null
      ? `${topConv} ad conversions at ${fmtMoney(cpa)} CPA against ${fmtMoney(spend)} spend.`
      : top
        ? `${top.label}: ${fmtMoney(topSpend)} spend, ${topConv} conversions.`
        : `${t.sessions.toLocaleString()} sessions, ${t.conversions} conversions (${t.conversionRate.toFixed(2)}% conversion rate).`;

  // Campaign breakdown: cheapest CPA vs most expensive CPA (the bleeder).
  // Two campaigns → show both; more → best + worst only.
  const campaigns = (report.campaigns ?? [])
    .map((c) => ({
      name: c.name,
      spend: Number(c.spend) || 0,
      conv: Number(c.conversions) || 0,
      cpa: Number(c.conversions) > 0 ? (Number(c.spend) || 0) / Number(c.conversions) : Infinity,
    }))
    .filter((c) => c.spend > 0 && Number.isFinite(c.cpa));
  const bestCamp = [...campaigns].sort((a, b) => a.cpa - b.cpa)[0];
  const bleeder =
    campaigns.length > 1
      ? [...campaigns].sort((a, b) => b.cpa - a.cpa)[0]
      : undefined;

  const resultContext: string[] = [];
  if (bestCamp && bleeder && bestCamp !== bleeder) {
    resultContext.push(
      `${bestCamp.name}: ${fmtMoney(bestCamp.cpa)} CPA (${bestCamp.conv} conversions). ${bleeder.name}: ${fmtMoney(bleeder.cpa)} CPA (${bleeder.conv} conversions).`
    );
  } else if (bestCamp) {
    resultContext.push(
      `${bestCamp.name}: ${fmtMoney(bestCamp.cpa)} CPA (${bestCamp.conv} conversions).`
    );
  }
  const spendLine: string | null = null;

  // DECISION = exactly ONE action ("one result, one decision, one date").
  // Prefer the first AI-extracted action — but it MUST reference the same
  // bleeder campaign named in RESULT. If it doesn't (or none exists),
  // generate one aimed at the biggest spend inefficiency.
  let decision: string | null = extractActions(report)[0] ?? null;
  if (bleeder) {
    const mentionsBleeder =
      decision != null &&
      bleeder.name &&
      decision.toLowerCase().includes(bleeder.name.toLowerCase());
    if (!mentionsBleeder) {
      decision = `Pause ${bleeder.name} today and move its budget (${fmtMoney(bleeder.spend)} spend, ${fmtMoney(bleeder.cpa)} CPA) into ${bestCamp && bestCamp !== bleeder ? bestCamp.name : "the cheapest-converting campaign"} before the next spend cycle.`;
    }
  }
  if (!decision) {
    const cpaByPlatform = platforms
      .map((p) => ({
        label: p.label,
        spend: Number(p.totals.spend) || 0,
        conv: Number(p.totals.conversions) || 0,
      }))
      .filter((p) => p.spend > 0)
      .map((p) => ({ ...p, cpa: p.conv > 0 ? p.spend / p.conv : Infinity }));
    const bleeding = cpaByPlatform.sort((a, b) => b.cpa - a.cpa)[0];
    const bestCpa = Math.min(
      ...cpaByPlatform.filter((p) => p.conv > 0).map((p) => p.cpa),
      Infinity
    );
    if (bleeding && bleeding.cpa > bestCpa * 1.5) {
      decision = `Pause the weakest ${bleeding.label} campaign and shift its budget (${fmtMoney(bleeding.spend)}) toward the cheapest-converting channel.`;
    } else if (bleeding) {
      decision = `Review ${bleeding.label} spend (${fmtMoney(bleeding.spend)}) and reallocate toward what converted this week.`;
    } else {
      decision = "Confirm tracking fires on every conversion event before the next spend increase.";
    }
  }
  const decisions = [decision];

  // Next date: confirm the top-line trend one week out.
  const confirmTarget =
    top && topConv > 0
      ? `${top.label} CPA and conversion volume`
      : "conversion rate and lead volume";
  const nextBy = report.dateRange?.to ? `by ${nextThursday(report.dateRange.to)}` : null;

  return {
    ...base,
    empty: false,
    resultHeadline,
    resultContext,
    spendLine,
    decisions,
    nextWhat: `Confirm whether ${confirmTarget} holds`,
    nextBy,
    contingency:
      "If it doesn't hold, revert the budget shift and re-check tracking before spending more.",
    checklist: [],
  };
}

/** Filesystem-safe slug for download filenames: "Northside Media" → "northside-media". */
export function fileSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "client"
  );
}
