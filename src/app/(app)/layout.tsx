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

  // role is selected separately: if the role column doesn't exist yet
  // (migration not run), this query fails gracefully instead of
  // breaking the whole profile fetch and showing the name banner.
  const [{ data: profile }, { data: subscription }, { data: roleRow }] = await Promise.all([
    // select("*") so optional columns (avatar_url, role) that may not
    // exist yet in the DB don't fail the whole query and trigger the
    // agency-name banner for users who already have a name.
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("subscriptions").select("plan").eq("agency_id", user.id).maybeSingle(),
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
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
      isAdmin={roleRow?.role === "admin"}
    >
      {children}
    </AppShell>
  );
}
