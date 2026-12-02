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

export default async function ClientReportPage({ params }: { params: { slug: string } }) {
  const supabase = createClient();
  const data = await getPublicReportData(supabase, params.slug);
  if (!data) notFound();

  return <ReportView initialData={data} />;
}
