import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { ProfileForm } from "@/components/profile-form";

export default async function ProfilePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Service role for own profile row — the profiles RLS policies had an
  // infinite-recursion bug that 500'd these reads.
  const { data: profile } = await createServiceClient()
    .from("profiles")
    .select("agency_name, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profile</h1>
        <p className="text-muted-foreground">Your account and agency details.</p>
      </div>
      <ProfileForm
        email={user.email ?? ""}
        agencyName={profile?.agency_name ?? ""}
        avatarUrl={profile?.avatar_url ?? null}
      />
    </div>
  );
}
