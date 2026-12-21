import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { syncIntegration } from "@/lib/sync";

export const maxDuration = 60;

// POST /api/admin/sync/[id] — id is a sync_runs id; re-runs its integration
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  try {
    const admin = await requireAdminOrThrow();
    const db = adminDb();

    const { data: run } = await db
      .from("sync_runs")
      .select("id, integration_id, status, integrations(platform, account_name)")
      .eq("id", params.id)
      .maybeSingle();
    if (!run?.integration_id) {
      return NextResponse.json({ error: "Sync run not found" }, { status: 404 });
    }

    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: "sync_rerun",
      targetType: "sync_run",
      targetId: params.id,
      details: { previous_status: run.status },
    });

    const result = await Promise.race([
      syncIntegration(run.integration_id as string),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("__SYNC_TIMEOUT__")), 55_000)
      ),
    ]).catch((e) => ({
      success: false,
      rowsWritten: 0,
      error: e instanceof Error ? e.message : "Sync failed",
    }));

    if ((result as { error?: string }).error === "__SYNC_TIMEOUT__") {
      return NextResponse.json(
        { success: false, error: "Sync timed out after 55s" },
        { status: 504 }
      );
    }
    return NextResponse.json(result, { status: (result as { success: boolean }).success ? 200 : 502 });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
