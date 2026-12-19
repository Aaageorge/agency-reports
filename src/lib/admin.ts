import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export interface AdminUser extends User {
  role: "user" | "admin";
  plan: string;
}

export async function getCurrentUser(): Promise<AdminUser | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: subscription }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
    supabase.from("subscriptions").select("plan").eq("agency_id", user.id).maybeSingle(),
  ]);

  return {
    ...user,
    role: (profile?.role as "user" | "admin") ?? "user",
    plan: subscription?.plan ?? "free",
  };
}

function isEmailAllowed(email: string | null | undefined): boolean {
  const allowed = (process.env.ADMIN_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return !!email && allowed.includes(email.toLowerCase());
}

// For server components / route handlers: redirects instead of throwing
// so unauthenticated users land on /login and non-admins on /dashboard.
// Requires BOTH role='admin' and an ADMIN_ALLOWED_EMAILS match.
export async function requireAdmin(): Promise<AdminUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin" || !isEmailAllowed(user.email)) redirect("/dashboard");
  return user;
}

// Throws for API routes where a redirect response isn't appropriate.
export async function requireAdminOrThrow(): Promise<AdminUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin" || !isEmailAllowed(user.email)) {
    throw new Error("Unauthorized: Admin access required");
  }
  return user;
}

// Service-role client for admin-only cross-tenant reads. Only call this
// after requireAdmin()/requireAdminOrThrow() has passed.
export function adminDb(): SupabaseClient {
  return createServiceClient();
}
