"use client";

import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { TEMPLATES } from "@/lib/templates";
import type { PublicReportData } from "@/lib/types";

const EXPORT_ELEMENT_ID = "report-export";

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 14;
const FOOTER_SPACE = 10;
const GAP = 6;
const CONTENT_W = PAGE_W - MARGIN * 2;
const CONTENT_H = PAGE_H - MARGIN * 2 - FOOTER_SPACE;

export async function generateReportPDF(data: PublicReportData): Promise<void> {
  const element = document.getElementById(EXPORT_ELEMENT_ID);
  if (!element) throw new Error("Report element not found");

  // Hide interactive elements so they don't appear in the PDF
  const noPrintEls = element.querySelectorAll<HTMLElement>(".no-print");
  noPrintEls.forEach((el) => (el.style.display = "none"));

  try {
    // Collect printable blocks. Wrappers marked data-pdf-split contribute
    // each child separately so a section card starts on a fresh page
    // instead of being sliced mid-card.
    const blocks: HTMLElement[] = [];
    element.querySelectorAll<HTMLElement>("[data-pdf-block]").forEach((el) => {
      if (el.hasAttribute("data-pdf-split")) {
        Array.from(el.children).forEach((c) => blocks.push(c as HTMLElement));
      } else {
        blocks.push(el);
      }
    });
    if (blocks.length === 0) blocks.push(element);

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });

    let y = MARGIN;

    for (const block of blocks) {
      const canvas = await html2canvas(block, {
        scale: 1.5,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
      });
      // JPEG encodes far faster than PNG and produces a much smaller file.
      const imgData = canvas.toDataURL("image/jpeg", 0.92);
      const imgW = CONTENT_W;
      const imgH = (canvas.height * imgW) / canvas.width;

      // A block taller than one full page must be sliced; anything else
      // moves to a fresh page whole so cards/charts are never cut.
      const sliceable = imgH > CONTENT_H;
      let srcOffset = 0; // mm of the image already placed
      let remaining = imgH;

      while (remaining > 0.5) {
        const spaceLeft = CONTENT_H - y;

        if (!sliceable && remaining === imgH && spaceLeft < imgH) {
          // Whole block doesn't fit here but fits a fresh page — move on.
          pdf.addPage();
          y = MARGIN;
          continue;
        }

        if (remaining <= spaceLeft) {
          // Fits in the space left — draw the remainder and advance.
          pdf.addImage(imgData, "JPEG", MARGIN, y - srcOffset, imgW, imgH);
          y += remaining + GAP;
          remaining = 0;
        } else {
          // Fill this page's remaining space, then continue on next page.
          pdf.addImage(imgData, "JPEG", MARGIN, y - srcOffset, imgW, imgH);
          srcOffset += spaceLeft;
          remaining -= spaceLeft;
          pdf.addPage();
          y = MARGIN;
        }
      }
    }

    // Footer page numbers
    const pageCount = pdf.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setTextColor(150, 150, 150);
      pdf.text(
        `Agency Report co • Page ${i} of ${pageCount}`,
        PAGE_W / 2,
        PAGE_H - 6,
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
