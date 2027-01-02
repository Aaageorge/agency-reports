"use client";

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
} from "docx";
import type { PublicReportData } from "@/lib/types";
import { fileSlug } from "@/lib/monday-signal";

function fmt(n: number, digits = 0): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function metricRows(report: PublicReportData): [string, string][] {
  const t = report.totals;
  const rows: [string, string][] = [
    ["Sessions", fmt(t.sessions)],
    ["Users", fmt(t.users)],
    ["Conversions", fmt(t.conversions)],
    ["Revenue", `$${fmt(t.revenue, 2)}`],
    ["Conversion rate", `${t.conversionRate.toFixed(2)}%`],
  ];
  if (report.ads) {
    rows.push(
      ["Ad spend", `$${fmt(report.ads.spend, 2)}`],
      ["Impressions", fmt(report.ads.impressions)],
      ["Clicks", fmt(report.ads.clicks)],
      ["Reach", fmt(report.ads.reach)]
    );
  }
  return rows;
}

function kpiTable(rows: [string, string][]) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map(
      ([k, v]) =>
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: k, bold: true })] })],
            }),
            new TableCell({
              children: [new Paragraph({ children: [new TextRun(v)] })],
            }),
          ],
        })
    ),
  });
}

function platformTable(platform: NonNullable<PublicReportData["platforms"]>[number]) {
  const entries = Object.entries(platform.totals).slice(0, 12);
  if (entries.length === 0) return null;
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: ["Metric", "Value"].map(
          (h) =>
            new TableCell({
              children: [
                new Paragraph({
                  children: [new TextRun({ text: h, bold: true })],
                }),
              ],
            })
        ),
      }),
      ...entries.map(
        ([k, v]) =>
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph(k)] }),
              new TableCell({ children: [new Paragraph(fmt(v, 2))] }),
            ],
          })
      ),
    ],
  });
}

export async function generateReportDOCX(report: PublicReportData): Promise<void> {
  const children: (Paragraph | Table)[] = [];

  children.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      children: [new TextRun(`${report.client.name} — Performance Report`)],
    })
  );

  const meta: string[] = [`Generated ${new Date(report.lastUpdated).toLocaleDateString()}`];
  if (report.dateRange) {
    meta.push(
      `Period: ${new Date(report.dateRange.from).toLocaleDateString()} – ${new Date(report.dateRange.to).toLocaleDateString()}`
    );
  }
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: meta.join("  ·  "), color: "666666", size: 20 })],
    })
  );

  children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Key metrics")] }));
  children.push(kpiTable(metricRows(report)));

  for (const p of report.platforms ?? []) {
    const table = platformTable(p);
    if (!table) continue;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        children: [new TextRun(p.label)],
      })
    );
    children.push(table);
  }

  for (const s of report.sections ?? []) {
    children.push(
      new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(s.title)] })
    );
    if (s.summary) {
      children.push(new Paragraph(s.summary));
    }
    for (const f of s.keyFindings ?? []) {
      children.push(
        new Paragraph({ children: [new TextRun({ text: `• ${f}`, bold: false })] })
      );
    }
    for (const r of s.recommendations ?? []) {
      children.push(
        new Paragraph({ children: [new TextRun({ text: `→ ${r}`, italics: true, color: "1e40af" })] })
      );
    }
    if (s.content) {
      children.push(new Paragraph({ children: [new TextRun({ text: s.content, color: "444444", size: 20 })] }));
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileSlug(report.client.name)}-Deep-Dive.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
