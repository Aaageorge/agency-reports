"use client";

import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { TEMPLATES } from "@/lib/templates";
import type { PublicReportData } from "@/lib/types";

const EXPORT_ELEMENT_ID = "report-export";

export async function generateReportPDF(data: PublicReportData): Promise<void> {
  const element = document.getElementById(EXPORT_ELEMENT_ID);
  if (!element) throw new Error("Report element not found");

  // Hide the PDF button and auto-refresh badge so they don't appear in the PDF
  const noPrintEls = element.querySelectorAll<HTMLElement>(".no-print");
  noPrintEls.forEach((el) => (el.style.display = "none"));

  try {
    const canvas = await html2canvas(element, {
      scale: 1.5,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
    });

    // JPEG encodes far faster than PNG and produces a much smaller file —
    // the main bottleneck on long reports was PNG compression of a huge canvas.
    const imgData = canvas.toDataURL("image/jpeg", 0.92);
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    const pageContentHeight = pageHeight;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageContentHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageContentHeight;
    }

    // Footer page numbers
    const pageCount = pdf.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setTextColor(150, 150, 150);
      pdf.text(
        `Agency Report co • Page ${i} of ${pageCount}`,
        pageWidth / 2,
        pageHeight - 8,
        { align: "center" }
      );
    }

    const templateName =
      TEMPLATES.find((t) => t.id === data.templateId)?.name ?? "Report";
    const safeName = `${data.client.name}-${templateName}`.replace(/[^a-z0-9-_]+/gi, "-");
    pdf.save(`${safeName}.pdf`);
  } finally {
    noPrintEls.forEach((el) => (el.style.display = ""));
  }
}
