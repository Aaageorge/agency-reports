import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { AppShell } from "@/components/app-shell";
import { SupportWidget } from "@/components/support-widget";
import { acceptPendingInvites, getAgencyContext } from "@/lib/team";
import type { Plan } from "@/lib/plan-access";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Service-role fetch for the current user's own profile. This bypasses RLS
  // to avoid potential policy issues that would return null, causing the
  // agency-name banner to show incorrectly.
  const serviceDb = createServiceClient();
  // Accept pending invites on ANY app page — not just /dashboard — so
  // members who land directly on a client page resolve their agency.
  await acceptPendingInvites(user.id, user.email ?? null);
  const ctx = await getAgencyContext(user.id);
  const [{ data: profile }, { data: agencyProfile }, { data: subscription }] = await Promise.all([
    serviceDb.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    // The workspace name lives on the OWNER's profile — for team members
    // agency_id points at the owner, so check that row, not their own.
    serviceDb.from("profiles").select("agency_name").eq("id", ctx.agencyId).maybeSingle(),
    supabase.from("subscriptions").select("plan").eq("agency_id", ctx.agencyId).maybeSingle(),
  ]);

  // Missing/blank agency name → nudge via a dismissible banner instead of
  // forcing a separate onboarding page.
  const needsAgencyName = !agencyProfile?.agency_name?.trim();

  const userPlan = (subscription?.plan ?? "free") as Plan;

  return (
    <AppShell
      userPlan={userPlan}
      userEmail={user.email ?? ""}
      avatarUrl={profile?.avatar_url ?? null}
      needsAgencyName={needsAgencyName}
      userRole={ctx.role}
      isOwner={ctx.isOwner}
    >
      {children}
      <SupportWidget />
    </AppShell>
  );
}
