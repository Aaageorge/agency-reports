import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cleanupStuckRuns } from "@/lib/sync";
import { getAgencyContext } from "@/lib/team";

export const dynamic = "force-dynamic";

// POST /api/integrations/cleanup — close sync_runs stuck in 'running' >2min.
export async function POST() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await getAgencyContext(user.id);
  const closed = await cleanupStuckRuns(ctx.agencyId);
  return NextResponse.json({ closed });
}
