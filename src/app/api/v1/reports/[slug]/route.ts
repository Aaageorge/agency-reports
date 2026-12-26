import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getPublicReportData } from "@/lib/report";
import { v1Auth } from "@/lib/v1";

export const dynamic = "force-dynamic";

// GET /api/v1/reports/:slug — full report JSON for a published client.
export async function GET(request: Request, { params }: { params: { slug: string } }) {
  const ctx = await v1Auth(request);
  if ("error" in ctx) return ctx.error;

  const supabase = createServiceClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id, agency_id")
    .eq("slug", params.slug)
    .is("deleted_at", null)
    .maybeSingle();

  if (!client || client.agency_id !== ctx.auth.agencyId) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  const data = await getPublicReportData(supabase, params.slug, 0, 0);
  if (!data) return NextResponse.json({ error: "Report not found" }, { status: 404 });
  return NextResponse.json(data);
}
