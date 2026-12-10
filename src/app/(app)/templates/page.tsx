import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TemplateLibrary } from "@/components/template-library";
import type { Plan } from "@/lib/plan-access";

export default async function TemplatesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: subscription }, { data: clients }] = await Promise.all([
    supabase.from("subscriptions").select("plan").eq("agency_id", user.id).maybeSingle(),
    supabase.from("clients").select("id, name").eq("agency_id", user.id),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Templates</h1>
        <p className="text-muted-foreground">
          Choose a report template, then apply it to a new or existing client.
        </p>
      </div>
      <TemplateLibrary
        userPlan={(subscription?.plan ?? "free") as Plan}
        clients={clients ?? []}
      />
    </div>
  );
}
