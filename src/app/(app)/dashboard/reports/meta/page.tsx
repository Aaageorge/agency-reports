import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MetaPerformance } from "@/components/meta-performance";
import { getAgencyContext } from "@/lib/team";

export const dynamic = "force-dynamic";

interface MetricRow {
  campaign_id: string;
  campaign_name: string | null;
  date: string;
  metrics: Record<string, number>;
  integrations: { account_name: string | null; external_id: string } | null;
}

export default async function MetaReportsPage({
  searchParams,
}: {
  searchParams: { days?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ctx = await getAgencyContext(user.id);

  const days = [7, 30, 90].includes(Number(searchParams.days))
    ? Number(searchParams.days)
    : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const { data, error } = await supabase
    .from("campaign_metrics_daily")
    .select(
      "campaign_id, campaign_name, date, metrics, integrations(account_name, external_id)"
    )
    .eq("agency_id", ctx.agencyId)
    .gte("date", since)
    .order("date", { ascending: false })
    .limit(20000);

  const missingTable =
    !!error && /relation .* does not exist|42P01|schema cache/i.test(error.message);

  const rows = ((data ?? []) as unknown as MetricRow[]).map((r) => ({
    campaignId: r.campaign_id,
    campaignName: r.campaign_name,
    accountName: r.integrations?.account_name ?? r.integrations?.external_id ?? "—",
    date: r.date,
    metrics: r.metrics ?? {},
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Meta Ads Performance</h1>
        <p className="text-muted-foreground">
          Campaign-level metrics synced from your connected Meta ad accounts.
        </p>
      </div>
      {missingTable ? (
        <div className="rounded-lg border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          Campaign metrics table is not set up yet. Run{" "}
          <code className="rounded bg-amber-100 px-1 dark:bg-amber-900">
            supabase/campaign-metrics.sql
          </code>{" "}
          in the Supabase SQL editor, then sync an account.
        </div>
      ) : (
        <MetaPerformance rows={rows} days={days} error={error?.message ?? null} />
      )}
    </div>
  );
}
