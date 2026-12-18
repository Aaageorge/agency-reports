import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPublicReportData } from "@/lib/report";

export async function GET(request: Request, { params }: { params: { slug: string } }) {
  const supabase = createClient();
  const t = new URL(request.url).searchParams.get("t");
  const templateIndex = Math.max(0, parseInt(t ?? "0", 10) || 0);
  const d = new URL(request.url).searchParams.get("days");
  const days = Math.max(0, parseInt(d ?? "0", 10) || 0);
  const data = await getPublicReportData(supabase, params.slug, templateIndex, days);

  if (!data) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }
  return NextResponse.json(data, {
    headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
  });
}
