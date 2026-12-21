import type { Metadata } from "next";
import { getAdminSyncRuns } from "@/lib/admin-queries";
import { SyncMonitor } from "@/components/admin/sync-monitor";

export const metadata: Metadata = { title: "Sync Monitor — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminSyncPage() {
  const runs = await getAdminSyncRuns();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sync Monitor</h1>
        <p className="text-sm text-muted-foreground">Latest sync runs across all agencies.</p>
      </div>
      <SyncMonitor runs={runs as never} />
    </div>
  );
}
