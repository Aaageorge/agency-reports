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

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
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
        const text = m[1].trim().replace(/\.*$/, "");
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
    ? `${top.label}: ${fmtMoney(topSpend)} spend → ${topConv} conversions${cpa ? ` (${fmtMoney(cpa)} CPA)` : ""}`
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
  if (spend > 0) {
    resultContext.push(`Spend held at ${fmtMoney(spend)}.`);
  }

  // Decisions: prefer the AI section actions, fall back to heuristics.
  let decisions = extractActions(report).slice(0, 3);
  if (decisions.length === 0) {
    decisions = [];
    if (cpa !== null && topConv > 0) {
      decisions.push(
        `Review ${top.label} CPA (${fmtMoney(cpa)}) — shift budget toward the cheapest-converting channel if it stays above 2× blended CPA.`
      );
    }
    if (bestLabel) {
      decisions.push(
        `Repeat what worked on ${bestLabel} — brief creative on that day's offer and audience.`
      );
    }
    decisions.push(
      "Confirm tracking fires on every conversion event before the next spend increase."
    );
  }
  decisions = decisions.slice(0, 3);

  // Next date: confirm the top-line trend one week out.
  const confirmTarget =
    top && topConv > 0
      ? `${top.label} CPA and conversion volume`
      : "conversion rate and lead volume";
  const nextBy = report.dateRange?.to
    ? `by ${new Date(`${addDays(report.dateRange.to, 7)}T00:00:00`).toLocaleDateString(
        undefined,
        { weekday: "long", month: "short", day: "numeric" }
      )}`
    : null;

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
