import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { getAdminClients } from "@/lib/admin-queries";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

// GET /api/admin-panel/clients?q= — all clients across agencies
export async function GET(request: Request) {
  try {
    await requireAdminOrThrow();
    const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase() ?? "";
    let clients = await getAdminClients();
    if (q) {
      clients = clients.filter((c) => {
        const row = c as Record<string, unknown>;
        const name = String(row.name ?? "").toLowerCase();
        const agency = JSON.stringify(row.profiles ?? "").toLowerCase();
        return name.includes(q) || agency.includes(q) || String(row.id ?? "").includes(q);
      });
    }
    return NextResponse.json({ clients });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}

const postSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["delete", "restore"]),
});

// POST /api/admin-panel/clients — soft delete / restore
export async function POST(request: Request) {
  try {
    const admin = await requireAdminOrThrow();
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const { id, action } = parsed.data;
    const db = adminDb();

    const { data: client } = await db
      .from("clients")
      .select("id, name, agency_id, deleted_at")
      .eq("id", id)
      .maybeSingle();
    if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

    const deleting = action === "delete";
    if (deleting === !!client.deleted_at) {
      return NextResponse.json(
        { error: deleting ? "Client is already deleted" : "Client is not deleted" },
        { status: 400 }
      );
    }

    const { error } = await db
      .from("clients")
      .update({
        deleted_at: deleting ? new Date().toISOString() : null,
        deleted_by: deleting ? admin.id : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await db.from("client_audit_log").insert({
      agency_id: client.agency_id,
      client_id: client.id,
      action: deleting ? "client_deleted" : "client_restored",
      actor_id: admin.id,
      details: { name: client.name, by: "admin_panel" },
    });
    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: deleting ? "client_deleted" : "client_restored",
      targetType: "client",
      targetId: id,
      details: { name: client.name, agency_id: client.agency_id },
      request,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
