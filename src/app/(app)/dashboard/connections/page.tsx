import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConnectionsManager } from "@/components/connections-manager";
import {
  loadPickerSession,
  pickerDisplayItems,
  type MetaPickerPayload,
  type GooglePickerPayload,
} from "@/lib/integrations";

export const dynamic = "force-dynamic";

export default async function ConnectionsPage({
  searchParams,
}: {
  searchParams: {
    meta_picker?: string;
    ga_picker?: string;
    meta_error?: string;
    ga_error?: string;
  };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: integrations }, { data: clients }] = await Promise.all([
    supabase
      .from("integrations")
      .select("id, platform, external_id, account_name, status, client_id, token_expires_at, updated_at, created_at, last_sync_at, last_sync_status, last_rows_written, last_sync_error")
      .eq("agency_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").eq("agency_id", user.id).order("name"),
  ]);

  const ids = (integrations ?? []).map((i) => i.id);

  // Auto-close sync_runs stuck in 'running' for >2 min (killed functions).
  if (ids.length) {
    await supabase
      .from("sync_runs")
      .update({
        status: "error",
        error: "Auto-closed stuck sync",
        finished_at: new Date().toISOString(),
      })
      .in("integration_id", ids)
      .eq("status", "running")
      .lt("started_at", new Date(Date.now() - 2 * 60 * 1000).toISOString());
  }

  const { data: runs } = ids.length
    ? await supabase
        .from("sync_runs")
        .select("integration_id, status, error, finished_at, started_at, rows_written")
        .in("integration_id", ids)
        .order("started_at", { ascending: false })
        .limit(500)
    : { data: [] };

  const lastRun = new Map<string, Record<string, unknown>>();
  for (const r of runs ?? []) {
    if (!lastRun.has(r.integration_id)) lastRun.set(r.integration_id, r);
  }

  const rows = (integrations ?? []).map((i) => ({
    ...i,
    lastSync: lastRun.get(i.id) ?? null,
  }));

  // Resolve picker session (if returning from OAuth) into display-safe items.
  let picker: {
    provider: "meta" | "google";
    code: string;
    items: ReturnType<typeof pickerDisplayItems>;
  } | null = null;

  if (searchParams.meta_picker) {
    const payload = await loadPickerSession<MetaPickerPayload>(
      searchParams.meta_picker,
      user.id,
      "meta"
    );
    if (payload) {
      picker = {
        provider: "meta",
        code: searchParams.meta_picker,
        items: pickerDisplayItems("meta", payload),
      };
    }
  } else if (searchParams.ga_picker) {
    const payload = await loadPickerSession<GooglePickerPayload>(
      searchParams.ga_picker,
      user.id,
      "google"
    );
    if (payload) {
      picker = {
        provider: "google",
        code: searchParams.ga_picker,
        items: pickerDisplayItems("google", payload),
      };
    }
  }

  const oauthError = searchParams.meta_error ?? searchParams.ga_error ?? null;

  const config = {
    hasMetaAppId: !!process.env.META_APP_ID,
    hasMetaAppSecret: !!process.env.META_APP_SECRET,
    hasTokenEncryptionKey: !!process.env.TOKEN_ENCRYPTION_KEY,
    hasCronSecret: !!process.env.CRON_SECRET,
    hasGoogleOAuth: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Connections</h1>
        <p className="text-muted-foreground">
          Connect ad accounts and analytics — metrics sync to client reports automatically every day.
        </p>
      </div>
      <ConnectionsManager
        integrations={rows}
        clients={(clients ?? []) as { id: string; name: string }[]}
        picker={picker}
        oauthError={oauthError}
        config={config}
      />
    </div>
  );
}
