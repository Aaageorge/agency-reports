import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import type { Plan } from "@/lib/plan-access";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [{ data: profile }, { data: subscription }] = await Promise.all([
    supabase.from("profiles").select("id, agency_name, avatar_url, role").eq("id", user.id).maybeSingle(),
    supabase.from("subscriptions").select("plan").eq("agency_id", user.id).maybeSingle(),
  ]);

  // Missing/blank agency name → nudge via a dismissible banner instead of
  // forcing a separate onboarding page.
  const needsAgencyName = !profile?.agency_name?.trim();

  const userPlan = (subscription?.plan ?? "free") as Plan;

  return (
    <AppShell
      userPlan={userPlan}
      userEmail={user.email ?? ""}
      avatarUrl={profile?.avatar_url ?? null}
      needsAgencyName={needsAgencyName}
      isAdmin={profile?.role === "admin"}
    >
      {children}
    </AppShell>
  );
}
