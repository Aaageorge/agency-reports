import { NextResponse } from "next/server";
import { requireAdminOrThrow } from "@/lib/admin";
import { getAdminUsers, getAdminSubscriptions, getAdminClients } from "@/lib/admin-queries";
import { logAudit } from "@/lib/audit";

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
}

// GET /api/admin-panel/export?type=users|subscriptions|clients — CSV download
export async function GET(request: Request) {
  try {
    const admin = await requireAdminOrThrow();
    const type = new URL(request.url).searchParams.get("type") ?? "";

    let csv: string;
    let filename: string;

    if (type === "users") {
      const users = await getAdminUsers();
      csv = toCsv(
        ["id", "email", "agency_name", "role", "plan", "status", "created_at", "last_login", "is_suspicious", "abuse_blocked", "clients"],
        users.map((u) => [
          u.id, u.email, u.agencyName, u.role, u.plan, u.status, u.createdAt,
          u.lastLoginAt, u.isSuspicious, u.abuseBlocked, u.clients.map((c) => c.name).join(" | "),
        ])
      );
      filename = "users.csv";
    } else if (type === "subscriptions") {
      const subs = await getAdminSubscriptions();
      csv = toCsv(
        ["agency_id", "email", "plan", "status", "current_period_end", "stripe_customer_id", "stripe_subscription_id", "consumed_client_slots", "created_at", "updated_at"],
        subs.map((s) => [
          s.agency_id, s.email, s.plan, s.status, s.current_period_end,
          s.stripe_customer_id, s.stripe_subscription_id, s.consumed_client_slots,
          s.created_at, s.updated_at,
        ])
      );
      filename = "subscriptions.csv";
    } else if (type === "clients") {
      const clients = await getAdminClients();
      csv = toCsv(
        ["id", "name", "slug", "agency_id", "agency_name", "is_published", "deleted_at", "created_at"],
        clients.map((c) => {
          const row = c as Record<string, unknown>;
          const profiles = row.profiles as { agency_name?: string } | { agency_name?: string }[] | null;
          const agencyName = Array.isArray(profiles) ? profiles[0]?.agency_name : profiles?.agency_name;
          return [row.id, row.name, row.slug, row.agency_id, agencyName, row.is_published, row.deleted_at, row.created_at];
        })
      );
      filename = "clients.csv";
    } else {
      return NextResponse.json({ error: "type must be users|subscriptions|clients" }, { status: 400 });
    }

    void logAudit({
      actorId: admin.id,
      actorEmail: admin.email ?? null,
      action: "admin_export",
      targetType: type,
      request,
    });

    return new NextResponse(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
