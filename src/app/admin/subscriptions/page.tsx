import type { Metadata } from "next";
import { getAdminSubscriptions } from "@/lib/admin-queries";
import { SubscriptionsManager, type AdminSubRow } from "@/components/admin/subscriptions-manager";

export const metadata: Metadata = { title: "Subscriptions — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminSubscriptionsPage() {
  const subs = (await getAdminSubscriptions()) as AdminSubRow[];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Subscriptions</h1>
        <p className="text-sm text-muted-foreground">{subs.length} subscription records.</p>
      </div>
      <SubscriptionsManager subs={subs} />
    </div>
  );
}
