import { createServiceClient } from "@/lib/supabase/service";
import { decryptToken } from "@/lib/token-crypto";
import {
  probeToken,
  fetchMetaAdsDaily,
  fetchCampaignDaily,
  fetchPageDaily,
  fetchInstagramDaily,
  MetaError,
  type DailyResult,
} from "@/lib/meta";
import type { SupabaseClient } from "@supabase/supabase-js";

// Server-only sync engine. All DB writes go through the service-role client
// (no user session → RLS would silently block inserts).

export interface SyncResult {
  success: boolean;
  rowsWritten: number;
  windowUsed?: number;
  error?: string;
  rateLimited?: boolean;
}

export interface IntegrationRow {
  id: string;
  agency_id: string;
  client_id: string | null;
  platform: string;
  external_id: string;
  account_name: string | null;
  access_token: string;
  token_expires_at: string | null;
  status: string;
  metadata: Record<string, unknown> | null;
  last_sync_at: string | null;
  last_sync_status: string | null;
}

function storedWindow(integration: IntegrationRow): number | null {
  const w = Number(integration.metadata?.window);
  return Number.isFinite(w) && w >= 7 && w <= 365 ? w : null;
}

// Map any failure to a human-readable message — never leak raw errors.
export function humanSyncError(e: unknown): string {
  const err = e as Error & { apiStatus?: number; apiData?: unknown };
  const msg = err?.message ?? "";
  const apiErr = (err?.apiData as { error?: { code?: number; message?: string } } | undefined)?.error;

  if (msg === "TOKEN_DECRYPT") return "Stored token invalid — reconnect.";
  if (msg === "TOKEN_EXPIRED" || apiErr?.code === 190) {
    return "Token expired — reconnect this account.";
  }
  // Supabase "relation does not exist" → schema not migrated
  if (/relation .* does not exist|42P01|schema cache/i.test(msg)) {
    return "Storage not ready — contact support.";
  }
  if (/timed? ?out/i.test(msg) || err?.name === "TimeoutError" || err?.name === "AbortError") {
    return "Meta API timed out — retry in a moment.";
  }
  if (err instanceof MetaError || apiErr?.message) {
    return apiErr?.message ?? msg;
  }
  return msg || "Sync failed — please try again.";
}

async function safeUpdate(
  supabase: SupabaseClient,
  table: string,
  values: Record<string, unknown>,
  column: string,
  value: string
) {
  try {
    await supabase.from(table).update(values).eq(column, value);
  } catch {
    // bookkeeping only — never mask the real outcome
  }
}

async function touchIntegration(
  supabase: SupabaseClient,
  integration: IntegrationRow,
  fields: { status?: string; lastSyncStatus: string; rowsWritten?: number; error?: string }
) {
  await safeUpdate(
    supabase,
    "integrations",
    {
      ...(fields.status ? { status: fields.status } : {}),
      last_sync_at: new Date().toISOString(),
      last_sync_status: fields.lastSyncStatus,
      last_sync_error: fields.error ? fields.error.slice(0, 500) : null,
      updated_at: new Date().toISOString(),
    },
    "id",
    integration.id
  );
}

async function closeRun(
  supabase: SupabaseClient,
  runId: string,
  status: "success" | "error",
  extra: { rowsWritten?: number; windowUsed?: number; error?: string } = {}
) {
  await safeUpdate(
    supabase,
    "sync_runs",
    {
      status,
      finished_at: new Date().toISOString(),
      rows_written: extra.rowsWritten ?? 0,
      ...(extra.windowUsed ? { window_used: extra.windowUsed } : {}),
      ...(extra.error ? { error: extra.error.slice(0, 500) } : {}),
    },
    "id",
    runId
  );
}

export async function syncIntegration(integrationId: string): Promise<SyncResult> {
  const supabase = createServiceClient();

  const { data: integration, error: loadError } = await supabase
    .from("integrations")
    .select("*")
    .eq("id", integrationId)
    .maybeSingle();

  if (loadError) {
    return { success: false, rowsWritten: 0, error: humanSyncError(loadError) };
  }
  if (!integration) {
    return { success: false, rowsWritten: 0, error: "Integration not found" };
  }
  const integ = integration as IntegrationRow;

  // Rate limit: reject if a SUCCESS run finished <60s ago (not stuck runs).
  const { data: recent } = await supabase
    .from("sync_runs")
    .select("finished_at")
    .eq("integration_id", integ.id)
    .eq("status", "success")
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (
    recent?.finished_at &&
    Date.now() - new Date(recent.finished_at).getTime() < 60_000
  ) {
    return {
      success: false,
      rowsWritten: 0,
      rateLimited: true,
      error: "Synced less than a minute ago — please wait before syncing again.",
    };
  }

  // Create the run record.
  const { data: run, error: runError } = await supabase
    .from("sync_runs")
    .insert({ integration_id: integ.id, agency_id: integ.agency_id, status: "running" })
    .select("id")
    .single();
  if (runError || !run?.id) {
    return {
      success: false,
      rowsWritten: 0,
      error: humanSyncError(runError ?? new Error("Failed to create sync run")),
    };
  }
  const runId = run.id as string;

  try {
    if (!integ.access_token) throw new Error("No access token stored");

    const token = decryptToken(integ.access_token);
    await probeToken(token);

    const preferred = storedWindow(integ);
    let result: DailyResult;
    switch (integ.platform) {
      case "meta_ads":
        result = await fetchMetaAdsDaily(integ.external_id, token, preferred);
        break;
      case "facebook_page":
        result = await fetchPageDaily(integ.external_id, token, preferred ?? 30);
        break;
      case "instagram":
        result = await fetchInstagramDaily(integ.external_id, token, preferred ?? 30);
        break;
      default:
        throw new Error(`Unknown platform: ${integ.platform}`);
    }

    // Upsert into the canonical metrics table (service role bypasses RLS).
    const { error: upsertError } = await supabase
      .from("integration_metrics_daily")
      .upsert(
        result.daily.map((d) => ({
          integration_id: integ.id,
          agency_id: integ.agency_id,
          date: d.date,
          metrics: d.metrics,
        })),
        { onConflict: "integration_id,date" }
      );
    if (upsertError) {
      const e = new Error(upsertError.message);
      (e as Error & { apiData?: unknown }).apiData = upsertError;
      throw e;
    }

    // Campaign-level breakdown for Meta Ads (best-effort — never fail the
    // whole sync if the campaign table is missing or the query errors).
    if (integ.platform === "meta_ads") {
      try {
        const campaigns = await fetchCampaignDaily(
          integ.external_id,
          token,
          result.windowUsed
        );
        if (campaigns.length > 0) {
          const { error: campError } = await supabase
            .from("campaign_metrics_daily")
            .upsert(
              campaigns.map((c) => ({
                integration_id: integ.id,
                agency_id: integ.agency_id,
                client_id: integ.client_id,
                campaign_id: c.campaignId,
                campaign_name: c.campaignName,
                date: c.date,
                metrics: c.metrics,
              })),
              { onConflict: "integration_id,campaign_id,date" }
            );
          if (campError) {
            console.warn(
              `[sync] campaign upsert failed for ${integ.id}: ${campError.message}`
            );
          }
        }
      } catch (e) {
        console.warn(
          `[sync] campaign fetch failed for ${integ.id}:`,
          e instanceof Error ? e.message : e
        );
      }
    }

    // Persist window + status.
    await safeUpdate(
      supabase,
      "integrations",
      {
        metadata: { ...(integ.metadata ?? {}), window: result.windowUsed },
        status: "active",
        last_sync_status: "success",
        last_sync_error: null,
      },
      "id",
      integ.id
    );
    await closeRun(supabase, runId, "success", {
      rowsWritten: result.daily.length,
      windowUsed: result.windowUsed,
    });
    await touchIntegration(supabase, integ, {
      status: "active",
      lastSyncStatus: "success",
      rowsWritten: result.daily.length,
    });

    return { success: true, rowsWritten: result.daily.length, windowUsed: result.windowUsed };
  } catch (e) {
    const message = humanSyncError(e);
    const expired = /expired|reconnect|TOKEN/i.test(message);
    await safeUpdate(
      supabase,
      "integrations",
      {
        ...(expired ? { status: "expired" } : {}),
        last_sync_status: expired ? "expired" : "error",
        last_sync_error: message.slice(0, 500),
      },
      "id",
      integ.id
    );
    await closeRun(supabase, runId, "error", { error: message });
    await touchIntegration(supabase, integ, {
      status: expired ? "expired" : undefined,
      lastSyncStatus: expired ? "expired" : "error",
      error: message,
    });
    return { success: false, rowsWritten: 0, error: message };
  }
}

// Close sync_runs stuck in 'running' for >2 minutes (killed executions).
export async function cleanupStuckRuns(agencyId?: string): Promise<number> {
  const supabase = createServiceClient();
  const cutoff = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  let query = supabase
    .from("sync_runs")
    .update({
      status: "error",
      error: "Auto-closed stuck sync",
      finished_at: new Date().toISOString(),
    })
    .eq("status", "running")
    .lt("started_at", cutoff);
  if (agencyId) query = query.eq("agency_id", agencyId);
  const { data, error } = await query.select("id");
  if (error) return 0;
  return data?.length ?? 0;
}
