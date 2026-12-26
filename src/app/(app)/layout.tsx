import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { AppShell } from "@/components/app-shell";
import { SupportWidget } from "@/components/support-widget";
import type { Plan } from "@/lib/plan-access";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Service-role fetch for the current user's own profile. This bypasses RLS
  // to avoid potential policy issues that would return null, causing the
  // agency-name banner to show incorrectly or admin status to be hidden.
  const serviceDb = createServiceClient();
  const [{ data: profile }, { data: subscription }] = await Promise.all([
    serviceDb.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("subscriptions").select("plan").eq("agency_id", user.id).maybeSingle(),
  ]);

  // Missing/blank agency name → nudge via a dismissible banner instead of
  // forcing a separate onboarding page.
  const needsAgencyName = !profile?.agency_name?.trim();

  const userPlan = (subscription?.plan ?? "free") as Plan;
  const isAdmin = (profile?.role as string) === "admin";

  return (
    <AppShell
      userPlan={userPlan}
      userEmail={user.email ?? ""}
      avatarUrl={profile?.avatar_url ?? null}
      needsAgencyName={needsAgencyName}
      isAdmin={isAdmin}
    >
      {children}
      <SupportWidget />
    </AppShell>
  );
}
