import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cleanupStuckRuns } from "@/lib/sync";
import { getAgencyContext } from "@/lib/team";

export const dynamic = "force-dynamic";

// GET /api/integrations — list the agency's connected accounts.
// Never returns access_token.
export async function GET() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);

  // Close zombie runs before listing so the UI never shows stuck states.
  await cleanupStuckRuns(ctx.agencyId).catch(() => 0);

  const { data, error } = await supabase
    .from("integrations")
    .select(
      "id, platform, external_id, account_name, status, client_id, token_expires_at, last_sync_at, last_sync_status, last_sync_error, metadata, created_at, updated_at"
    )
    .eq("agency_id", ctx.agencyId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ integrations: data ?? [] });
}
