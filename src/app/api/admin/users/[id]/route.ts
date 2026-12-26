import { NextResponse } from "next/server";
import { requireAdminOrThrow, adminDb } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const bodySchema = z.union([
  z.object({ role: z.enum(["user", "admin"]) }),
  z.object({ action: z.literal("unblock") }),
]);

// PATCH /api/admin/users/[id] { role: "user" | "admin" }
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const admin = await requireAdminOrThrow();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }
    const { data: body } = parsed;
    const db = adminDb();

    // Unblock a device-fingerprinting abuse block.
    if ("action" in body) {
      const { error } = await db
        .from("profiles")
        .update({ abuse_blocked: false, is_suspicious: false, suspicious_reason: null })
        .eq("id", params.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      void logAudit({
        actorId: admin.id,
        actorEmail: admin.email ?? null,
        action: "user_unblocked",
        targetType: "profile",
        targetId: params.id,
      });
      return NextResponse.json({ ok: true });
    }

    const { role } = body;

    if (params.id === admin.id && role !== "admin") {
      return NextResponse.json({ error: "You cannot demote yourself" }, { status: 400 });
    }

    const { error } = await db.from("profiles").update({ role }).eq("id", params.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: role === "admin" ? "role_promoted" : "role_demoted",
      targetType: "profile",
      targetId: params.id,
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    const status = e instanceof Error && e.message.includes("Admin") ? 403 : 500;
    return NextResponse.json({ error: "Forbidden" }, { status });
  }
}
