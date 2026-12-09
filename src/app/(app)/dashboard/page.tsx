import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPlan } from "@/lib/plans";
import { ClientsDashboard } from "@/components/clients-dashboard";
import { AIInsightsPanel } from "@/components/ai-insights-panel";
import { AlertsPanel } from "@/components/alerts-panel";
import { TemplateLibrary } from "@/components/template-library";
import type { Client } from "@/lib/types";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: clients }, { data: subscription }] = await Promise.all([
    supabase
      .from("clients")
      .select("*")
      .eq("agency_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("subscriptions").select("*").eq("agency_id", user.id).maybeSingle(),
  ]);

  const plan = getPlan(subscription?.plan);
  const limit = plan?.clientsLimit ?? 0;
  const atLimit = clients ? clients.length >= limit : false;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Clients</h1>
        <p className="text-muted-foreground">
          {clients?.length ?? 0} of {limit === 999 ? "∞" : limit} client reports used
          {atLimit && " — upgrade your plan to add more"}
        </p>
      </div>
      <ClientsDashboard clients={(clients ?? []) as Client[]} canAdd={!atLimit} />
      <AIInsightsPanel userPlan={subscription?.plan ?? "free"} />
      <AlertsPanel userPlan={subscription?.plan ?? "free"} />
      <TemplateLibrary userPlan={subscription?.plan ?? "free"} />
    </div>
  );
}
