import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { effectivePlanId, getClientLimit } from "@/lib/plan-access";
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
    supabase
      .from("subscriptions")
      .select("plan, status, consumed_client_slots")
      .eq("agency_id", user.id)
      .maybeSingle(),
  ]);

  const limit = getClientLimit(effectivePlanId(subscription));
  const count = clients?.length ?? 0;
  // Soft-deleted clients keep their slot — the counter is the source of truth.
  const consumed = subscription?.consumed_client_slots ?? count;
  const atLimit = consumed >= limit;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Clients</h1>
        <p className="text-muted-foreground">
          {consumed} of {limit === Infinity ? "∞" : limit} client slots used
          {count !== consumed && ` (${count} active)`}
          {atLimit && " — upgrade your plan to add more"}
        </p>
      </div>
      <ClientsDashboard clients={(clients ?? []) as Client[]} canAdd={!atLimit} />
    </div>
  );
}
