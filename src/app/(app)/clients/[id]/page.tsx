import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ClientSetupForm } from "@/components/client-setup-form";
import { ConnectedMetricsPanel } from "@/components/connected-metrics-panel";
import type { Client } from "@/lib/types";

export default async function ClientSetupPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", params.id)
    .eq("agency_id", user.id)
    .maybeSingle();

  if (!client) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{client.name}</h1>
        <p className="text-muted-foreground">
          Customize branding, connect ad accounts, and publish the client report.
        </p>
      </div>
      <ClientSetupForm client={client as Client} />
      <ConnectedMetricsPanel clientId={client.id} />
    </div>
  );
}
