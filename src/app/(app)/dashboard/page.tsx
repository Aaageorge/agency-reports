import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPlan } from "@/lib/plans";
import { ClientsDashboard } from "@/components/clients-dashboard";
import { AIInsightsPanel } from "@/components/ai-insights-panel";
import { AlertsPanel } from "@/components/alerts-panel";
import { TemplateLibrary } from "@/components/template-library";
import { Badge } from "@/components/ui/badge";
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
  const clientCount = clients?.length ?? 0;
  const atLimit = clientCount >= limit;
  const planId = (subscription?.plan ?? "free") as "free" | "starter" | "pro" | "agency";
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
          </p>
        </div>
        <Badge variant={isPaid ? "default" : "secondary"} className="px-3 py-1 text-sm capitalize">
          {plan?.name ?? "Free"} plan
        </Badge>
      </div>

      {!isPaid && (
        <Card className="border-primary/30 bg-gradient-to-r from-primary/10 to-primary/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <h3 className="font-semibold">Unlock more with a paid plan</h3>
              <p className="text-sm text-muted-foreground">
                Get AI insights, smart alerts, more templates, and up to 10 client reports.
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

      <ClientsDashboard clients={(clients ?? []) as Client[]} canAdd={!atLimit} />
      <AIInsightsPanel userPlan={subscription?.plan ?? "free"} />
      <AlertsPanel userPlan={subscription?.plan ?? "free"} />
      <TemplateLibrary
        userPlan={subscription?.plan ?? "free"}
        clients={(clients ?? []).map((c) => ({ id: c.id, name: c.name }))}
      />
    </div>
  );
}
