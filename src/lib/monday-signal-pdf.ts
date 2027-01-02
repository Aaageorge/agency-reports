"use client";

import { jsPDF } from "jspdf";
import { buildMondaySignal, fileSlug, type MondaySignal } from "@/lib/monday-signal";
import type { PublicReportData } from "@/lib/types";

const PAGE_W = 210;
const MARGIN = 18;
const CONTENT_W = PAGE_W - MARGIN * 2;

// jsPDF's built-in fonts use WinAnsi encoding — arrows, emoji, smart
// quotes and exotic dashes render as garbage or break spacing. Map
// everything to plain ASCII/Latin-1 before it reaches doc.text().
// En/em dashes map to their WinAnsi bytes (0x96/0x97) so they render
// as real dashes; jsPDF passes C1 bytes through unchanged.
function ascii(text: string): string {
  return text
    .replace(/[→⇒]/g, "->")
    .replace(/[←]/g, "<-")
    .replace(/[‘’‚‛`´]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/–/g, "\u0096")
    .replace(/—/g, "\u0097")
    .replace(/[‐‑‒―]/g, "-")
    .replace(/…/g, "...")
    .replace(/[   ]/g, " ")
    .replace(/[^\x20-\x7E\x96\x97\xA0-\xFF]/g, "");
}

// Some PDF viewers drop the ASCII space glyph (0x20) when it precedes
// punctuation ($, (, :, ...). A non-breaking space (WinAnsi 0xA0)
// renders identically but uses a different byte, so the gap survives.
// Applied in the PDF layer only — the on-screen string is untouched.
function pdfSafe(text: string): string {
  return ascii(text).replace(/ (?=[\$():;,.!?])/g, "\u00A0");
}

function wrap(doc: jsPDF, text: string, size: number): string[] {
  doc.setFontSize(size);
  return doc.splitTextToSize(pdfSafe(text), CONTENT_W) as string[];
}

function sectionLabel(doc: jsPDF, label: string, y: number): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(30, 64, 175);
  doc.text(label.toUpperCase(), MARGIN, y);
  doc.setDrawColor(226, 232, 240);
  doc.line(MARGIN, y + 2, PAGE_W - MARGIN, y + 2);
  return y + 8;
}

function bodyLines(
  doc: jsPDF,
  lines: string[],
  y: number,
  opts?: { size?: number; gap?: number; indent?: number; bold?: boolean }
): number {
  const size = opts?.size ?? 10.5;
  const gap = opts?.gap ?? 5;
  const indent = opts?.indent ?? 0;
  doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
  doc.setTextColor(30, 41, 59);
  for (const line of lines) {
    const wrapped = wrap(doc, line, size);
    for (const wl of wrapped) {
      doc.text(wl, MARGIN + indent, y);
      y += size * 0.48;
    }
    y += gap - size * 0.48;
  }
  return y;
}

function renderSignal(doc: jsPDF, s: MondaySignal): void {
  doc.setCharSpace(0);
  let y = MARGIN;

  // Header
  const clientName = pdfSafe(s.clientName);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text(clientName, MARGIN, y + 4);
  const nameW = doc.getTextWidth(clientName);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(100, 116, 139);
  doc.text(pdfSafe("— Monday Signal"), MARGIN + nameW + 3, y + 4);
  y += 12;

  if (s.weekLabel) {
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafe(s.weekLabel), MARGIN, y);
    y += 8;
  }
  y += 4;

  // RESULT
  y = sectionLabel(doc, "Result", y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  for (const wl of wrap(doc, s.resultHeadline, 12)) {
    doc.text(wl, MARGIN, y);
    y += 6.5;
  }
  y += 1;
  y = bodyLines(doc, s.resultContext, y, { size: 10 });
  if (s.spendLine) {
    doc.setFont("helvetica", "bold");
    y = bodyLines(doc, [s.spendLine], y, { size: 10, gap: 4 });
  }
  y += 6;

  // DECISION — exactly one action, no numbering
  y = sectionLabel(doc, "Decision", y);
  for (const d of s.decisions) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(30, 41, 59);
    for (const wl of wrap(doc, d, 10.5)) {
      doc.text(wl, MARGIN, y);
      y += 5.2;
    }
    y += 3;
  }
  y += 4;

  // NEXT DATE
  y = sectionLabel(doc, "Next date", y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  const nextLine = `${s.nextWhat}${s.nextBy ? ` ${s.nextBy}` : ""}.`;
  for (const wl of wrap(doc, nextLine, 10.5)) {
    doc.text(wl, MARGIN, y);
    y += 5.2;
  }
  if (s.contingency) {
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(9.5);
    for (const wl of wrap(doc, s.contingency, 9.5)) {
      doc.text(wl, MARGIN, y);
      y += 4.8;
    }
  }

  // Empty state: setup checklist instead of a fake report
  if (s.empty && s.checklist.length > 0) {
    y += 6;
    y = sectionLabel(doc, "Setup checklist", y);
    s.checklist.forEach((item, i) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      for (const wl of wrap(doc, `${i + 1}. ${item}`, 10)) {
        doc.text(wl, MARGIN, y);
        y += 5;
      }
    });
  }

  // Footer
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  const prepared = s.agencyName
    ? `prepared by ${s.agencyName}`
    : "prepared by your agency";
  doc.text(pdfSafe(`— ${prepared}`), MARGIN, 285);
}

/** One-page Monday Signal PDF — the default client-facing output. */
export async function generateMondaySignalPDF(report: PublicReportData): Promise<void> {
  const signal = buildMondaySignal(report);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  renderSignal(doc, signal);
  doc.save(`${fileSlug(signal.clientName)}-Monday-Signal.pdf`);
}

export { renderSignal };
export type { MondaySignal };
