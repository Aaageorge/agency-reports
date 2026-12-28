import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SettingsTabs } from "@/components/settings-tabs";
import { getAgencyContext } from "@/lib/team";
import type { Plan } from "@/lib/plan-access";

export default async function SettingsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ctx = await getAgencyContext(user.id);
  if (ctx.role === "viewer") redirect("/dashboard");

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan")
    .eq("agency_id", ctx.agencyId)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Preferences, security, and account settings.</p>
      </div>
      <SettingsTabs userPlan={(subscription?.plan ?? "free") as Plan} />
    </div>
  );
}
