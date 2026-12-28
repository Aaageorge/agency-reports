import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { acceptPendingInvites, getAgencyContext } from "@/lib/team";
import { getPlan } from "@/lib/plans";
import { ClientsDashboard } from "@/components/clients-dashboard";
import { OnboardingChecklist } from "@/components/onboarding-checklist";
import { InfoTooltip } from "@/components/info-tooltip";
import { AIInsightsPanel } from "@/components/ai-insights-panel";
import { AlertsPanel } from "@/components/alerts-panel";
import { TemplateLibrary } from "@/components/template-library";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Users, FileText, ArrowUpRight, Sparkles } from "lucide-react";
import type { Client } from "@/lib/types";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Auto-accept any pending team invite sent to this email (idempotent).
  await acceptPendingInvites(user.id, user.email ?? null);

  // Members act inside the owner's agency.
  const ctx = await getAgencyContext(user.id);
  const agencyId = ctx.agencyId;

  const [{ data: clients }, { data: subscription }, { data: integrations }] = await Promise.all([
    supabase
      .from("clients")
      .select("*")
      .eq("agency_id", agencyId)
      .order("created_at", { ascending: false }),
    (ctx.isOwner ? supabase : createServiceClient())
      .from("subscriptions")
      .select("*")
      .eq("agency_id", agencyId)
      .maybeSingle(),
    supabase
      .from("integrations")
      .select("id")
      .eq("agency_id", agencyId)
      .limit(1),
  ]);

  const planId = (subscription?.plan ?? "free") as "free" | "starter" | "pro" | "agency";
  const plan = getPlan(subscription?.plan) ?? getPlan(planId === "free" ? "free" : "agency");
  const limit = plan?.clientsLimit ?? 0;
  const clientCount = clients?.length ?? 0;
  const atLimit = clientCount >= limit;
  const isPaid = planId !== "free";
  const publishedCount = (clients ?? []).filter((c) => c.is_published).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            Welcome back{user.email ? `, ${user.email.split("@")[0]}` : ""}
          </h1>
          <p className="text-muted-foreground">
            {clientCount} of {limit === 999 ? "∞" : limit} client reports used
            {atLimit && " — upgrade your plan to add more"}
            {" "}
            <InfoTooltip text="Each client slot = one brand/business you manage. Deleting a client doesn't free the slot." />
          </p>
        </div>
      </div>

      {subscription?.status === "past_due" && (
        <Card className="border-red-600/30 bg-red-600/10">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <h3 className="font-semibold text-red-700 dark:text-red-400">
                Payment failed — update your card
              </h3>
              <p className="text-sm text-muted-foreground">
                Your last payment didn&apos;t go through. Stripe retries automatically, but update
                your payment method to keep your plan active.
              </p>
            </div>
            <Button asChild variant="destructive" size="sm">
              <Link href="/billing">Update payment</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!isPaid && (
        <Card className="border-primary/30 bg-gradient-to-r from-primary/10 to-primary/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <h3 className="font-semibold">Unlock more with a paid plan</h3>
              <p className="text-sm text-muted-foreground">
                Get daily auto-sync, white-label PDFs, AI insights, and unlimited clients.
              </p>
            </div>
            <Button asChild>
              <Link href="/pricing">
                View plans <ArrowUpRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-lg bg-primary/10 p-3">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <div className="text-2xl font-bold">{clientCount}</div>
              <div className="text-sm text-muted-foreground">
                Active clients{limit === 999 ? " (unlimited)" : ` / ${limit} limit`}
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-lg bg-primary/10 p-3">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-2xl font-bold">
                {publishedCount}
                <Sparkles className="h-4 w-4 text-amber-500" />
              </div>
              <div className="text-sm text-muted-foreground">
                {publishedCount > 0
                  ? "Published reports — AI-written & client-ready"
                  : "No published reports yet — publish one to share it"}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <OnboardingChecklist
        hasClient={clientCount > 0}
        hasIntegration={(integrations?.length ?? 0) > 0}
        hasReport={publishedCount > 0}
      />

      <ClientsDashboard
        clients={(clients ?? []) as Client[]}
        canAdd={!atLimit}
        readOnly={ctx.role === "viewer"}
      />
      <AIInsightsPanel userPlan={subscription?.plan ?? "free"} />
      <AlertsPanel userPlan={subscription?.plan ?? "free"} />
      <TemplateLibrary
        userPlan={subscription?.plan ?? "free"}
        clients={(clients ?? []).map((c) => ({ id: c.id, name: c.name }))}
      />
    </div>
  );
}
