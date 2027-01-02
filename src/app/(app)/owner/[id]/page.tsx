import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { effectivePlanId } from "@/lib/plan-access";
import { getPublicReportData } from "@/lib/report";
import { getAgencyContext } from "@/lib/team";
import { ReportView } from "@/components/report-view";

export const dynamic = "force-dynamic";

// Owner-only preview of the FULL report (deep dive, charts, exports).
// The public /client/[slug] page shows only the Monday Signal.
export default async function OwnerReportPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ctx = await getAgencyContext(user.id);

  const { data: clientRow } = await supabase
    .from("clients")
    .select("id, slug, agency_id, is_published")
    .eq("id", params.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!clientRow || clientRow.agency_id !== ctx.agencyId) notFound();

  // includeDraft=true so owners can preview unpublished reports.
  const data = await getPublicReportData(supabase, clientRow.slug, 0, 0, true);
  if (!data) notFound();

  let exportOffice = false;
  let showPoweredBy = true;
  try {
    const service = createServiceClient();
    const { data: sub } = await service
      .from("subscriptions")
      .select("plan, status")
      .eq("agency_id", ctx.agencyId)
      .maybeSingle();
    const ownerPlan = effectivePlanId(sub);
    exportOffice = ownerPlan === "agency";
    showPoweredBy = ownerPlan === "free";
  } catch {
    // Plan lookup is best-effort — never break the preview.
  }

  return (
    <ReportView
      initialData={data}
      exportOffice={exportOffice}
      showPoweredBy={showPoweredBy}
      // Draft reports have no public /api/reports endpoint — disable the
      // SWR refresh so the preview can't fetch a 404 and wipe the data.
      disableRefresh={!clientRow.is_published}
    />
  );
}
