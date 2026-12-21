import type { Metadata } from "next";
import { getAdminSubscriptions } from "@/lib/admin-queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Subscriptions — Admin" };
export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  trialing: "secondary",
  past_due: "destructive",
  cancelled: "outline",
  incomplete: "outline",
};

export default async function AdminSubscriptionsPage() {
  const subs = await getAdminSubscriptions();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Subscriptions</h1>
        <p className="text-sm text-muted-foreground">{subs.length} subscription records.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All subscriptions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">Agency</th>
                  <th className="pb-3 pr-4 font-medium">Plan</th>
                  <th className="pb-3 pr-4 font-medium">Status</th>
                  <th className="pb-3 pr-4 font-medium">Current period ends</th>
                  <th className="pb-3 pr-4 font-medium">Started</th>
                  <th className="pb-3 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {subs.map((s, i) => (
                  <tr key={`${s.agency_id}-${i}`} className="border-b last:border-0">
                    <td className="py-3 pr-4 font-medium">{s.email}</td>
                    <td className="py-3 pr-4">
                      <Badge variant="secondary" className="capitalize">{s.plan}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant={STATUS_VARIANT[s.status as string] ?? "outline"} className="capitalize">
                        {s.status}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">
                      {s.current_period_end
                        ? new Date(s.current_period_end as string).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">
                      {new Date(s.created_at as string).toLocaleDateString()}
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {new Date(s.updated_at as string).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
                {subs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-muted-foreground">
                      No subscriptions yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
