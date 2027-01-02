"use client";

import PptxGenJS from "pptxgenjs";
import type { PublicReportData } from "@/lib/types";
import { fileSlug } from "@/lib/monday-signal";

function fmt(n: number, digits = 0): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function kpiEntries(report: PublicReportData): [string, string][] {
  const t = report.totals;
  const rows: [string, string][] = [
    ["Sessions", fmt(t.sessions)],
    ["Users", fmt(t.users)],
    ["Conversions", fmt(t.conversions)],
    ["Revenue", `$${fmt(t.revenue, 2)}`],
    ["Conv. rate", `${t.conversionRate.toFixed(2)}%`],
  ];
  if (report.ads) {
    rows.push(
      ["Spend", `$${fmt(report.ads.spend, 2)}`],
      ["Impressions", fmt(report.ads.impressions)],
      ["Clicks", fmt(report.ads.clicks)],
      ["Reach", fmt(report.ads.reach)]
    );
  }
  return rows;
}

export async function generateReportPPTX(report: PublicReportData): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.author = "Agency Reports";
  pptx.title = `${report.client.name} — Performance Report`;

  // Title slide
  const title = pptx.addSlide();
  title.background = { color: "F8FAFC" };
  title.addText(`${report.client.name}`, {
    x: 0.6, y: 2.2, w: 8.8, h: 1, fontSize: 36, bold: true, color: "0F172A", align: "center",
  });
  title.addText("Performance Report", {
    x: 0.6, y: 3.3, w: 8.8, h: 0.6, fontSize: 20, color: "64748B", align: "center",
  });
  const period = report.dateRange
    ? `${new Date(report.dateRange.from).toLocaleDateString()} – ${new Date(report.dateRange.to).toLocaleDateString()}`
    : `Generated ${new Date(report.lastUpdated).toLocaleDateString()}`;
  title.addText(period, {
    x: 0.6, y: 4.0, w: 8.8, h: 0.4, fontSize: 14, color: "94A3B8", align: "center",
  });

  // KPI slide — 2 rows of big numbers
  const kpis = pptx.addSlide();
  kpis.addText("Key metrics", { x: 0.6, y: 0.4, w: 8, h: 0.6, fontSize: 24, bold: true, color: "0F172A" });
  const entries = kpiEntries(report);
  const cols = 3;
  const cellW = 2.9;
  entries.forEach(([label, value], i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 0.6 + col * (cellW + 0.2);
    const y = 1.3 + row * 1.7;
    kpis.addShape(pptx.ShapeType.rect, { x, y, w: cellW, h: 1.4, fill: { color: "F1F5F9" }, line: { color: "E2E8F0" } });
    kpis.addText(value, { x, y: y + 0.25, w: cellW, h: 0.7, fontSize: 26, bold: true, color: "1E40AF", align: "center" });
    kpis.addText(label, { x, y: y + 0.95, w: cellW, h: 0.35, fontSize: 12, color: "64748B", align: "center" });
  });

  // One slide per platform
  for (const p of report.platforms ?? []) {
    const slide = pptx.addSlide();
    slide.addText(p.label, { x: 0.6, y: 0.4, w: 8, h: 0.6, fontSize: 24, bold: true, color: "0F172A" });
    const rows = Object.entries(p.totals)
      .slice(0, 10)
      .map(([k, v]) => [k, fmt(v, 2)]);
    if (rows.length === 0) {
      slide.addText("No metrics for this platform.", { x: 0.6, y: 1.4, fontSize: 14, color: "64748B" });
      continue;
    }
    slide.addTable(
      [
        [{ text: "Metric", options: { bold: true, color: "FFFFFF", fill: { color: "1E40AF" } } },
         { text: "Value", options: { bold: true, color: "FFFFFF", fill: { color: "1E40AF" } } }],
        ...rows.map(([k, v], i) => [
          { text: k, options: { color: i % 2 ? "475569" : "1E293B" } },
          { text: v, options: { color: i % 2 ? "475569" : "1E293B" } },
        ]),
      ],
      { x: 0.6, y: 1.3, w: 8.8, border: { pt: 0.5, color: "E2E8F0" }, fontSize: 14 }
    );
  }

  // Sections / insights slide
  const insights = (report.sections ?? []).flatMap((s) => [
    ...(s.keyFindings ?? []).map((f) => `• ${f}`),
    ...(s.recommendations ?? []).map((r) => `→ ${r}`),
  ]);
  if (insights.length > 0) {
    const slide = pptx.addSlide();
    slide.addText("Insights & recommendations", { x: 0.6, y: 0.4, w: 8, h: 0.6, fontSize: 24, bold: true, color: "0F172A" });
    slide.addText(
      insights.slice(0, 12).map((t) => ({ text: t, options: { breakLine: true } })),
      { x: 0.6, y: 1.3, w: 8.8, h: 5, fontSize: 14, color: "334155", valign: "top" }
    );
  }

  const blob = await pptx.write({ outputType: "blob" }) as Blob;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileSlug(report.client.name)}-Deep-Dive.pptx`;
  a.click();
  URL.revokeObjectURL(url);
}
