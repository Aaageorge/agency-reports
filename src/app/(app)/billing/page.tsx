import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPlan } from "@/lib/plans";
import { BillingPlans } from "@/components/billing-plans";

export default async function BillingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("agency_id", user.id)
    .maybeSingle();

  const plan = getPlan(subscription?.plan);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Billing</h1>
        <p className="text-muted-foreground">Manage your subscription and billing details.</p>
      </div>

      {subscription && subscription.status !== "none" && (
        <div className="rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-medium">
                Current plan: <span className="text-primary">{plan?.name ?? subscription.plan}</span>
              </p>
              <p className="text-sm text-muted-foreground">
                Status: <span className="capitalize">{subscription.status}</span>
                {subscription.current_period_end &&
                  ` · Renews ${new Date(subscription.current_period_end).toLocaleDateString()}`}
              </p>
            </div>
          </div>
        </div>
      )}

      <BillingPlans currentPlan={subscription?.plan ?? null} />
    </div>
  );
}
