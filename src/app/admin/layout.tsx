import { requireAdmin } from "@/lib/admin";
import { checkEnv } from "@/lib/env-check";
import { getAuditCount24h } from "@/lib/admin-queries";
import { AdminShell } from "@/components/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  checkEnv();
  const admin = await requireAdmin();
  const auditCount24h = await getAuditCount24h();

  return (
    <AdminShell email={admin.email ?? ""} auditCount24h={auditCount24h}>
      {children}
    </AdminShell>
  );
}
