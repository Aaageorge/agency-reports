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

function hasAnyData(report: PublicReportData): boolean {
  const t = report.totals;
  if (t.sessions > 0 || t.users > 0 || t.conversions > 0 || t.revenue > 0) {
    return true;
  }
  return (report.platforms ?? []).some((p) =>
    Object.values(p.totals).some((v) => v !== 0)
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

  if (!hasAnyData(report)) {
    return {
      ...base,
      empty: true,
      resultHeadline: "No data captured this week.",
      resultContext: [
        "Tracking not installed — no data to report this week.",
      ],
      spendLine: null,
      decisions: [
        "Monday decision: install GA4 and the Meta pixel before any budget moves.",
      ],
      nextWhat: "Tracking installed and first sync completed",
      nextBy: null,
      contingency: "If tracking is not live by then, pause all spend until it is.",
      checklist: EMPTY_SIGNAL_CHECKLIST,
    };
  }

  const t = report.totals;
  const platforms = report.platforms ?? [];

  // Total paid spend across platforms (fall back to legacy ads block).
  const spend =
    platforms.reduce(
      (s, p) => s + (Number(p.totals.spend) || 0),
      0
    ) || (report.ads?.spend ?? 0);

  // Top platform by spend drives the RESULT line.
  const top = [...platforms].sort(
    (a, b) => (Number(b.totals.spend) || 0) - (Number(a.totals.spend) || 0)
  )[0];

  const topSpend = top ? Number(top.totals.spend) || 0 : spend;
  const topConv = top ? Number(top.totals.conversions) || 0 : 0;
  const cpa = topConv > 0 ? topSpend / topConv : null;

  // Best vs worst traffic day for the "why it moved" context.
  const days = [...(report.trafficOverTime ?? [])].sort(
    (a, b) => a.date.localeCompare(b.date)
  );
  const best = days.reduce<(typeof days)[number] | null>(
    (a, b) => (!a || b.sessions > a.sessions ? b : a),
    null
  );
  const worst = days.reduce<(typeof days)[number] | null>(
    (a, b) => (!a || b.sessions < a.sessions ? b : a),
    null
  );
  const bestLabel = best ? fmtDate(best.date) : null;
  const worstLabel = worst ? fmtDate(worst.date) : null;

  const resultHeadline = top
    ? `${top.label}: ${fmtMoney(topSpend)} spend, ${topConv} conversions${cpa ? ` (${fmtMoney(cpa)} CPA)` : ""}`
    : `${t.sessions.toLocaleString()} sessions → ${t.conversions} conversions (${t.revenue > 0 ? `${fmtMoney(t.revenue)} revenue` : "no revenue tracked"})`;

  const resultContext: string[] = [];
  if (best && worst && best !== worst && bestLabel && worstLabel) {
    resultContext.push(
      `${bestLabel} was the strongest day (${best.sessions.toLocaleString()} sessions) vs ${worstLabel} (${worst.sessions.toLocaleString()}) — the gap is where the decision is.`
    );
  }
  if (t.sessions > 0 && t.conversions > 0) {
    resultContext.push(
      `Site-wide: ${t.sessions.toLocaleString()} sessions, ${t.conversionRate.toFixed(2)}% conversion rate.`
    );
  }
  // NOTE: spend is rendered once via spendLine below — do NOT also push
  // it into resultContext or the PDF shows "Spend held at" twice.

  // DECISION = exactly ONE action ("one result, one decision, one date").
  // Prefer the first AI-extracted action — section order puts the
  // bleeding campaign first. Fallback: a single heuristic action aimed
  // at the biggest spend inefficiency (highest-CPA platform).
  let decision: string | null = extractActions(report)[0] ?? null;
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
    spendLine: spend > 0 ? `Spend held at ${fmtMoney(spend)}.` : null,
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
