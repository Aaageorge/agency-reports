"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ArabicReshaper from "arabic-reshaper";
import { TEMPLATES } from "@/lib/templates";
import type { PublicReportData } from "@/lib/types";

const ARABIC_RE = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
const FONT_AR = "Amiri";
const FONT_LATIN = "helvetica";

let fontPromise: Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> | null = null;
function loadArabicFonts() {
  if (!fontPromise) {
    fontPromise = Promise.all([
      fetch("/fonts/Amiri-Regular.ttf").then((r) => {
        if (!r.ok) throw new Error("font fetch failed");
        return r.arrayBuffer();
      }),
      fetch("/fonts/Amiri-Bold.ttf").then((r) => {
        if (!r.ok) throw new Error("bold font fetch failed");
        return r.arrayBuffer();
      }),
    ]).then(([regular, bold]) => ({ regular, bold }));
  }
  return fontPromise;
}

function abToBinary(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + 0x8000)) as number[]
    );
  }
  return binary;
}

async function registerFonts(doc: jsPDF) {
  try {
    const { regular, bold } = await loadArabicFonts();
    doc.addFileToVFS("Amiri-Regular.ttf", abToBinary(regular));
    doc.addFont("Amiri-Regular.ttf", FONT_AR, "normal");
    doc.addFileToVFS("Amiri-Bold.ttf", abToBinary(bold));
    doc.addFont("Amiri-Bold.ttf", FONT_AR, "bold");
  } catch {
    // font unavailable — Arabic will fall back to helvetica
  }
}

function hasArabic(text: string): boolean {
  return ARABIC_RE.test(text);
}

// Reshape Arabic presentation forms and reverse word order for RTL rendering.
// Non-Arabic tokens (numbers, Latin) are kept intact.
function shapeRtl(text: string): string {
  return text
    .split(/(\s+)/)
    .map((tok) => {
      if (!tok.trim()) return tok;
      if (!hasArabic(tok)) return tok;
      const reshaped = ArabicReshaper.convertArabic(tok);
      return reshaped.split("").reverse().join("");
    })
    .reverse()
    .join("");
}

function drawText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  opts?: { align?: "left" | "center" | "right"; maxWidth?: number }
) {
  const isAr = hasArabic(text);
  doc.setFont(isAr ? FONT_AR : FONT_LATIN, "normal");
  doc.text(isAr ? shapeRtl(text) : text, x, y, opts);
}

function drawWrapped(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number
): number {
  // Split into lines per-script so mixed content measures correctly
  const lines: { text: string; ar: boolean }[] = [];
  const paragraphs = text.split("\n");
  for (const p of paragraphs) {
    const isAr = hasArabic(p);
    doc.setFont(isAr ? FONT_AR : FONT_LATIN, "normal");
    const wrapped = doc.splitTextToSize(p || " ", maxWidth) as string[];
    for (const w of wrapped) lines.push({ text: w, ar: isAr });
  }
  let cy = y;
  for (const line of lines) {
    doc.setFont(line.ar ? FONT_AR : FONT_LATIN, "normal");
    doc.text(line.ar ? shapeRtl(line.text) : line.text, x, cy);
    cy += 5;
  }
  return cy;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lastTableY(doc: jsPDF): number | undefined {
  return (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
}

export async function generateReportPDF(data: PublicReportData): Promise<void> {
  const doc = new jsPDF();
  await registerFonts(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const primary = data.client.primary_color || "#1e40af";
  const [pr, pg, pb] = hexToRgb(primary);

  const templateName =
    TEMPLATES.find((t) => t.id === data.templateId)?.name ?? "Performance Report";
  const dateStr = data.dateRange
    ? `${new Date(data.dateRange.from).toLocaleDateString()} – ${new Date(data.dateRange.to).toLocaleDateString()}`
    : new Date().toLocaleDateString();

  // Header
  doc.setFontSize(22);
  doc.setTextColor(pr, pg, pb);
  drawText(doc, templateName, margin, 28);

  doc.setFontSize(12);
  doc.setTextColor(100, 100, 100);
  drawText(doc, `Client: ${data.client.name}`, margin, 38);
  drawText(doc, `Date: ${dateStr}`, margin, 45);

  // Divider
  doc.setDrawColor(pr, pg, pb);
  doc.setLineWidth(0.5);
  doc.line(margin, 52, pageWidth - margin, 52);

  // Metrics summary table
  let yPos = 62;
  autoTable(doc, {
    startY: yPos,
    margin: { left: margin, right: margin },
    head: [["Sessions", "Users", "Conversions", "Revenue", "Conv. Rate"]],
    body: [
      [
        data.totals.sessions.toLocaleString(),
        data.totals.users.toLocaleString(),
        data.totals.conversions.toLocaleString(),
        `$${data.totals.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
        `${data.totals.conversionRate.toFixed(2)}%`,
      ],
    ],
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [pr, pg, pb], textColor: 255, fontStyle: "bold" },
    theme: "grid",
  });

  // Traffic sources table
  if (data.trafficSources.length > 0) {
    yPos = (lastTableY(doc) ?? yPos) + 10;
    doc.setFontSize(12);
    doc.setTextColor(pr, pg, pb);
    drawText(doc, "Traffic Sources", margin, yPos);
    autoTable(doc, {
      startY: yPos + 4,
      margin: { left: margin, right: margin },
      head: [["Source", "Sessions"]],
      body: data.trafficSources.map((s) => [s.name, s.value.toLocaleString()]),
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [pr, pg, pb], textColor: 255 },
      theme: "striped",
    });
  }

  // Sections
  let sectionY = (lastTableY(doc) ?? yPos) + 12;

  data.sections?.forEach((section, index) => {
    if (sectionY > pageHeight - 40) {
      doc.addPage();
      sectionY = 20;
    }

    doc.setFontSize(13);
    doc.setTextColor(pr, pg, pb);
    drawText(doc, `${index + 1}. ${section.title}`, margin, sectionY);
    sectionY += 8;

    if (section.summary) {
      doc.setFontSize(9);
      doc.setTextColor(110, 110, 110);
      sectionY = drawWrapped(doc, section.summary, margin, sectionY, pageWidth - 2 * margin) + 2;
    }

    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    sectionY = drawWrapped(
      doc,
      section.content || "No content available",
      margin,
      sectionY,
      pageWidth - 2 * margin
    );
    sectionY += 4;

    const bulletBlock = (label: string, items: string[]) => {
      if (sectionY > pageHeight - 40) {
        doc.addPage();
        sectionY = 20;
      }
      doc.setFontSize(10);
      doc.setTextColor(pr, pg, pb);
      drawText(doc, label, margin, sectionY);
      sectionY += 6;
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);
      items.forEach((item) => {
        if (sectionY > pageHeight - 30) {
          doc.addPage();
          sectionY = 20;
        }
        sectionY = drawWrapped(doc, `• ${item}`, margin + 5, sectionY, pageWidth - 2 * margin - 5) + 0.5;
      });
      sectionY += 4;
    };

    if (section.metrics?.length) bulletBlock("Key Metrics:", section.metrics);
    if (section.insights?.length) bulletBlock("Insights:", section.insights);
    if (section.keyFindings?.length) bulletBlock("Key Findings:", section.keyFindings);
    if (section.recommendations?.length) bulletBlock("Recommendations:", section.recommendations);

    sectionY += 8;
  });

  // Footer with page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    drawText(
      doc,
      `Generated by AgencyReports • Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: "center" }
    );
  }

  const safeName = `${data.client.name}-${templateName}`.replace(/[^a-z0-9-_]+/gi, "-");
  doc.save(`${safeName}.pdf`);
}
