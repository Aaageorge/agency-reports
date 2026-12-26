import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { getAdminClientDetail } from "@/lib/admin-queries";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const postSchema = z.object({ action: z.literal("restore") });

// GET /api/admin/clients/[id] — detail drawer data
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    await requireAdminOrThrow();
    const detail = await getAdminClientDetail(params.id);
    if (!detail.client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}

// POST /api/admin/clients/[id] { action: "restore" } — undo a soft delete.
// consumed_client_slots is NOT touched: the slot was consumed at creation
// and stays consumed (matches delete semantics).
export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const admin = await requireAdminOrThrow();
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const db = adminDb();
    const { data: client } = await db
      .from("clients")
      .select("id, name, agency_id, deleted_at")
      .eq("id", params.id)
      .maybeSingle();
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
    if (!client.deleted_at) {
      return NextResponse.json({ error: "Client is not deleted" }, { status: 400 });
    }

    const { error } = await db
      .from("clients")
      .update({ deleted_at: null, deleted_by: null, updated_at: new Date().toISOString() })
      .eq("id", params.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await db.from("client_audit_log").insert({
      agency_id: client.agency_id,
      client_id: client.id,
      action: "client_restored",
      actor_id: admin.id,
      details: { name: client.name, restored_by: "admin" },
    });
    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: "client_restored",
      targetType: "client",
      targetId: client.id,
      details: { name: client.name, agency_id: client.agency_id },
      request,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
