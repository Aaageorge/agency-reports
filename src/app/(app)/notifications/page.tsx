import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AlertsPanel } from "@/components/alerts-panel";
import type { Plan } from "@/lib/plan-access";

export default async function NotificationsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan")
    .eq("agency_id", user.id)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Notifications</h1>
        <p className="text-muted-foreground">Alerts and updates for your client reports.</p>
      </div>
      <AlertsPanel userPlan={(subscription?.plan ?? "free") as Plan} />
    </div>
  );
}
