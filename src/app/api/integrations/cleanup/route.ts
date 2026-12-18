import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cleanupStuckRuns } from "@/lib/sync";

export const dynamic = "force-dynamic";

// POST /api/integrations/cleanup — close sync_runs stuck in 'running' >2min.
export async function POST() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const closed = await cleanupStuckRuns(user.id);
  return NextResponse.json({ closed });
}
