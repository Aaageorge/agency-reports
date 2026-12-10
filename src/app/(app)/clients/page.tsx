import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getClientLimit } from "@/lib/plan-access";
import { ClientsDashboard } from "@/components/clients-dashboard";
import type { Client } from "@/lib/types";

export default async function ClientsPage() {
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
    supabase.from("subscriptions").select("plan").eq("agency_id", user.id).maybeSingle(),
  ]);

  const limit = getClientLimit(subscription?.plan);
  const count = clients?.length ?? 0;
  const atLimit = count >= limit;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Clients</h1>
        <p className="text-muted-foreground">
          {count} of {limit === Infinity ? "∞" : limit} client reports used
          {atLimit && " — upgrade your plan to add more"}
        </p>
      </div>
      <ClientsDashboard clients={(clients ?? []) as Client[]} canAdd={!atLimit} />
    </div>
  );
}
