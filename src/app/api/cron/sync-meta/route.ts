import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { syncIntegration } from "@/lib/sync";
import { sendEmail, emailEnabled } from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const META_PLATFORMS = ["meta_ads", "facebook_page", "instagram"];
const CONCURRENCY = 3;

// GET /api/cron/sync-meta — Vercel Cron (daily 02:00 UTC).
// Auth: Authorization: Bearer $CRON_SECRET (Vercel sets this automatically
// when CRON_SECRET env var exists).
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const { data: integrations, error } = await supabase
    .from("integrations")
    .select("id, agency_id, client_id, platform, status")
    .in("platform", META_PLATFORMS)
    .eq("status", "active");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const targets = integrations ?? [];
  const results: { id: string; platform: string; ok: boolean; error?: string }[] = [];

  // Bounded concurrency — Meta rate limits are per ad account, but keeping
  // parallelism low avoids tripping app-level limits.
  for (let i = 0; i < targets.length; i += CONCURRENCY) {
    const batch = targets.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(
      batch.map((t) => syncIntegration(t.id))
    );
    settled.forEach((r, j) => {
      const t = batch[j];
      const ok = r.status === "fulfilled" && r.value.success;
      const rows = r.status === "fulfilled" ? r.value.rowsWritten ?? 0 : 0;
      const err =
        r.status === "fulfilled"
          ? r.value.error
          : r.reason instanceof Error
            ? r.reason.message
            : "unknown";
      results.push({ id: t.id, platform: t.platform, ok, error: err });

      // Persist a sync_logs row (service role bypasses RLS).
      void supabase.from("sync_logs").insert({
        agency_id: t.agency_id,
        client_id: t.client_id ?? null,
        integration_id: t.id,
        platform: t.platform,
        status: ok ? "success" : "failed",
        records_synced: rows,
        error_message: ok ? null : String(err ?? "").slice(0, 500),
        completed_at: new Date().toISOString(),
      });
    });
  }

  const failed = results.filter((r) => !r.ok);

  // Email owners about failed syncs (Resend; skipped when not configured).
  if (failed.length > 0 && emailEnabled()) {
    const byAgency = new Map<string, typeof targets>();
    for (const t of targets) {
      const r = results.find((x) => x.id === t.id);
      if (r && !r.ok) {
        const list = byAgency.get(t.agency_id) ?? [];
        list.push(t);
        byAgency.set(t.agency_id, list);
      }
    }
    byAgency.forEach(async (agIntegrations, agencyId) => {
      try {
        const { data: userData } = await supabase.auth.admin.getUserById(agencyId);
        const email = userData?.user?.email;
        if (!email) return;
        const lines = agIntegrations
          .map((t) => `• ${t.platform}: ${results.find((r) => r.id === t.id)?.error ?? "failed"}`)
          .join("<br>");
        void sendEmail({
          to: email,
          subject: `${failed.length} ad-account sync${failed.length > 1 ? "s" : ""} failed`,
          html: `<p>Hi,</p><p>Some of your ad account syncs failed during the daily run:</p><p>${lines}</p><p>Open <a href="${process.env.NEXT_PUBLIC_APP_URL ?? ""}/dashboard/connections">Connections</a> to check the accounts, or reconnect them if the error persists.</p><p>— Agency Reports</p>`,
          text: `Sync failures: ${agIntegrations.map((t) => `${t.platform}: ${results.find((r) => r.id === t.id)?.error}`).join("; ")}`,
        });
      } catch {
        // Notification failures must never fail the cron run.
      }
    });
  }

  return NextResponse.json({
    total: results.length,
    succeeded: results.length - failed.length,
    failed: failed.length,
    results,
  });
}
