import type { Metadata } from "next";
import { getAdminAuditLog } from "@/lib/admin-queries";
import { AuditManager } from "@/components/admin/audit-manager";

export const metadata: Metadata = { title: "Audit Log — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const events = await getAdminAuditLog();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Log</h1>
        <p className="text-sm text-muted-foreground">Latest security and billing events.</p>
      </div>
      <AuditManager events={events as never} />
    </div>
  );
}
