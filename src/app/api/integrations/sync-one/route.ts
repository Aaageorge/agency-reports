import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncIntegration } from "@/lib/sync";
import { parseBody, syncOneBody } from "@/lib/validation";
import { getAgencyContext, canWrite } from "@/lib/team";

export const maxDuration = 60;

// POST /api/integrations/sync-one { integrationId }
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const teamCtx = await getAgencyContext(user.id);
  if (!canWrite(teamCtx)) {
    return NextResponse.json({ error: "Viewers have read-only access" }, { status: 403 });
  }

  const parsed = await parseBody(request, syncOneBody);
  if (!parsed.ok) return parsed.response;
  const { integrationId } = parsed.data;

  // Ownership check with the user-scoped client.
  const { data: integration } = await supabase
    .from("integrations")
    .select("id")
    .eq("id", integrationId)
    .eq("agency_id", teamCtx.agencyId)
    .maybeSingle();
  if (!integration) {
    return NextResponse.json({ error: "Integration not found" }, { status: 404 });
  }

  try {
    // Race against a 55s ceiling (Vercel Hobby kills at 60s).
    const result = await Promise.race([
      syncIntegration(integrationId),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("__SYNC_TIMEOUT__")), 55_000)
      ),
    ]);
    if (result.rateLimited) {
      return NextResponse.json(result, { status: 429 });
    }
    return NextResponse.json(result, { status: result.success ? 200 : 502 });
  } catch (e) {
    if (e instanceof Error && e.message === "__SYNC_TIMEOUT__") {
      return NextResponse.json(
        { success: false, rowsWritten: 0, error: "Meta API timed out — retry in a moment." },
        { status: 504 }
      );
    }
    return NextResponse.json(
      {
        success: false,
        rowsWritten: 0,
        error: e instanceof Error ? e.message : "Sync failed",
      },
      { status: 500 }
    );
  }
}
