import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import { createServiceClient } from "@/lib/supabase/service";
import { effectivePlanId } from "@/lib/plan-access";
import { getPublicReportData } from "@/lib/report";
import { ReportView } from "@/components/report-view";

// CDN-cache the rendered report for 5 minutes — repeat views are instant.
export const revalidate = 300;

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const supabase = createPublicClient();
  const data = await getPublicReportData(supabase, params.slug);
  return { title: data ? `${data.client.name} — Performance Report` : "Report" };
}

export default async function ClientReportPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { days?: string };
}) {
  const supabase = createPublicClient();
  const days = Math.max(0, parseInt(searchParams.days ?? "0", 10) || 0);

  // Distinguish "draft report" from "no such report" so preview links
  // don't dead-end on a bare 404.
  const { data: clientRow } = await supabase
    .from("clients")
    .select("is_published")
    .eq("slug", params.slug)
    .is("deleted_at", null)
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

  const data = await getPublicReportData(supabase, params.slug, 0, days);
  if (!data) notFound();

  // Plan gating is based on the REPORT OWNER's subscription, not the
  // viewer's — white-label branding and office exports belong to the
  // agency that published the report.
  let exportOffice = false;
  let showPoweredBy = true;
  try {
    const agencyId = data.client.agency_id;
    if (agencyId) {
      const service = createServiceClient();
      const { data: sub } = await service
        .from("subscriptions")
        .select("plan, status")
        .eq("agency_id", agencyId)
        .maybeSingle();
      const ownerPlan = effectivePlanId(sub);
      exportOffice = ownerPlan === "agency";
      showPoweredBy = ownerPlan === "free";
    }
  } catch {
    // Plan lookup is best-effort — never break the public report.
  }

  return (
    <ReportView
      initialData={data}
      exportOffice={exportOffice}
      showPoweredBy={showPoweredBy}
    />
  );
}
