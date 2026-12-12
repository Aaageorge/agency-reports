import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPublicReportData } from "@/lib/report";
import { ReportView } from "@/components/report-view";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const supabase = createClient();
  const data = await getPublicReportData(supabase, params.slug);
  return { title: data ? `${data.client.name} — Performance Report` : "Report" };
}

export default async function ClientReportPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { t?: string };
}) {
  const supabase = createClient();
  const templateIndex = Math.max(0, parseInt(searchParams.t ?? "0", 10) || 0);

  // Distinguish "draft report" from "no such report" so preview links
  // don't dead-end on a bare 404.
  const { data: clientRow } = await supabase
    .from("clients")
    .select("is_published")
    .eq("slug", params.slug)
    .maybeSingle();

  if (clientRow && !clientRow.is_published) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
        <div className="max-w-md rounded-xl border bg-card p-10 text-center">
          <h1 className="text-xl font-bold">Report not published yet</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This report is still a draft. The agency will publish it once it is
            ready to share.
          </p>
        </div>
      </div>
    );
  }

  const data = await getPublicReportData(supabase, params.slug, templateIndex);
  if (!data) notFound();

  return <ReportView initialData={data} templateIndex={templateIndex} />;
}
