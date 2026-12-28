import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NotificationsList } from "@/components/notifications-list";
import { AlertsPanel } from "@/components/alerts-panel";
import { getAgencyContext } from "@/lib/team";
import type { Plan } from "@/lib/plan-access";

export default async function NotificationsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ctx = await getAgencyContext(user.id);

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan")
    .eq("agency_id", ctx.agencyId)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Notifications</h1>
        <p className="text-muted-foreground">Updates, alerts, and account activity.</p>
      </div>
      <NotificationsList />
      <AlertsPanel userPlan={(subscription?.plan ?? "free") as Plan} />
    </div>
  );
}
