import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPublicReportData } from "@/lib/report";

export async function GET(_request: Request, { params }: { params: { slug: string } }) {
  const supabase = createClient();
  const data = await getPublicReportData(supabase, params.slug);

  if (!data) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }
  return NextResponse.json(data, {
    headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
  });
}
