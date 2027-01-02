"use client";

import { useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import type { PublicReportData } from "@/lib/types";

export function SignalDownloadButton({ report }: { report: PublicReportData }) {
  const [downloading, setDownloading] = useState(false);

  return (
    <button
      onClick={async () => {
        setDownloading(true);
        try {
          const { generateMondaySignalPDF } = await import("@/lib/monday-signal-pdf");
          await generateMondaySignalPDF(report);
        } catch {
          // keep silent — user can retry
        } finally {
          setDownloading(false);
        }
      }}
      disabled={downloading}
      className="inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-xs font-medium transition hover:bg-accent disabled:opacity-50"
    >
      {downloading ? (
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Download className="h-3.5 w-3.5" />
      )}
      {downloading ? "Generating..." : "Download Monday Signal (PDF)"}
    </button>
  );
}
