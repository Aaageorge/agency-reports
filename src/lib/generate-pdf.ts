"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { TEMPLATES } from "@/lib/templates";
import type { PublicReportData } from "@/lib/types";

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
  doc.text(templateName, margin, 28);

  doc.setFontSize(12);
  doc.setTextColor(100, 100, 100);
  doc.text(`Client: ${data.client.name}`, margin, 38);
  doc.text(`Date: ${dateStr}`, margin, 45);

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
    doc.text("Traffic Sources", margin, yPos);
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
    doc.text(`${index + 1}. ${section.title}`, margin, sectionY);
    sectionY += 8;

    if (section.summary) {
      doc.setFontSize(9);
      doc.setTextColor(110, 110, 110);
      const sumLines = doc.splitTextToSize(section.summary, pageWidth - 2 * margin);
      doc.text(sumLines, margin, sectionY);
      sectionY += sumLines.length * 4 + 3;
    }

    doc.setFontSize(10);
    doc.setTextColor(60, 60, 60);
    const contentLines = doc.splitTextToSize(
      section.content || "No content available",
      pageWidth - 2 * margin
    );
    doc.text(contentLines, margin, sectionY);
    sectionY += contentLines.length * 5 + 4;

    if (section.metrics?.length) {
      doc.setFontSize(10);
      doc.setTextColor(pr, pg, pb);
      doc.text("Key Metrics:", margin, sectionY);
      sectionY += 6;
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);
      section.metrics.forEach((metric) => {
        const lines = doc.splitTextToSize(`• ${metric}`, pageWidth - 2 * margin - 5);
        doc.text(lines, margin + 5, sectionY);
        sectionY += lines.length * 4.5;
      });
      sectionY += 2;
    }

    if (section.insights?.length) {
      doc.setFontSize(10);
      doc.setTextColor(pr, pg, pb);
      doc.text("Insights:", margin, sectionY);
      sectionY += 6;
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);
      section.insights.forEach((insight) => {
        const lines = doc.splitTextToSize(`• ${insight}`, pageWidth - 2 * margin - 5);
        doc.text(lines, margin + 5, sectionY);
        sectionY += lines.length * 4.5;
      });
      sectionY += 4;
    }

    if (section.keyFindings?.length) {
      doc.setFontSize(10);
      doc.setTextColor(pr, pg, pb);
      doc.text("Key Findings:", margin, sectionY);
      sectionY += 6;
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);
      section.keyFindings.forEach((finding) => {
        const lines = doc.splitTextToSize(`• ${finding}`, pageWidth - 2 * margin - 5);
        doc.text(lines, margin + 5, sectionY);
        sectionY += lines.length * 4.5;
      });
      sectionY += 4;
    }

    if (section.recommendations?.length) {
      doc.setFontSize(10);
      doc.setTextColor(pr, pg, pb);
      doc.text("Recommendations:", margin, sectionY);
      sectionY += 6;
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);
      section.recommendations.forEach((rec) => {
        const lines = doc.splitTextToSize(`• ${rec}`, pageWidth - 2 * margin - 5);
        doc.text(lines, margin + 5, sectionY);
        sectionY += lines.length * 4.5;
      });
      sectionY += 4;
    }

    sectionY += 8;
  });

  // Footer with page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Generated by AgencyReports • Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: "center" }
    );
  }

  const safeName = `${data.client.name}-${templateName}`.replace(/[^a-z0-9-_]+/gi, "-");
  doc.save(`${safeName}.pdf`);
}
