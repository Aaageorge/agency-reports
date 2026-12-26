import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { v1Auth } from "@/lib/v1";

export const dynamic = "force-dynamic";

// GET /api/v1/clients — list the agency's clients (soft-deleted excluded).
export async function GET(request: Request) {
  const ctx = await v1Auth(request);
  if ("error" in ctx) return ctx.error;

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, slug, is_published, created_at")
    .eq("agency_id", ctx.auth.agencyId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ clients: data ?? [] });
}
