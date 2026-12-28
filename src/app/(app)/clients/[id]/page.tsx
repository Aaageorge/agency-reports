import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAgencyContext } from "@/lib/team";
import { ClientSetupForm } from "@/components/client-setup-form";
import type { Client } from "@/lib/types";

export default async function ClientSetupPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ctx = await getAgencyContext(user.id);

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", params.id)
    .eq("agency_id", ctx.agencyId)
    .maybeSingle();

  if (!client) notFound();

  const { data: latestMetric } = await supabase
    .from("metrics_daily")
    .select("date")
    .eq("client_id", client.id)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{client.name}</h1>
        <p className="text-muted-foreground">
          Customize branding, import data, and publish the client report.
        </p>
      </div>
      <ClientSetupForm
        client={client as Client}
        lastDataDate={latestMetric?.date ? String(latestMetric.date).slice(0, 10) : null}
      />
    </div>
  );
}
