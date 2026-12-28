import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ConnectionsManager } from "@/components/connections-manager";
import { cleanupStuckRuns } from "@/lib/sync";
import { getAgencyContext } from "@/lib/team";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ConnectionsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ctx = await getAgencyContext(user.id);
  if (ctx.role === "viewer") redirect("/dashboard");

  // Auto-close sync_runs stuck in 'running' >2min (killed functions).
  await cleanupStuckRuns(ctx.agencyId).catch(() => 0);

  const [{ data: integrations }, { data: clients }] = await Promise.all([
    supabase
      .from("integrations")
      .select(
        "id, platform, external_id, account_name, status, client_id, token_expires_at, last_sync_at, last_sync_status, last_sync_error, metadata, created_at"
      )
      .eq("agency_id", ctx.agencyId)
      .order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").eq("agency_id", ctx.agencyId).order("name"),
  ]);

  const config = {
    hasMetaAppId: !!process.env.META_APP_ID,
    hasMetaAppSecret: !!process.env.META_APP_SECRET,
    hasTokenEncryptionKey: !!process.env.TOKEN_ENCRYPTION_KEY,
    hasServiceRole: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Connections</h1>
          <p className="text-muted-foreground">
            Connect Meta ad accounts, Facebook Pages and Instagram — then sync
            metrics into client reports on demand.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/dashboard/reports/meta">View Meta performance</Link>
        </Button>
      </div>
      <ConnectionsManager
        integrations={integrations ?? []}
        clients={clients ?? []}
        config={config}
      />
    </div>
  );
}
