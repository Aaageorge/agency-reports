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
  const data = await getPublicReportData(supabase, params.slug, templateIndex);
  if (!data) notFound();

  return <ReportView initialData={data} templateIndex={templateIndex} />;
}
