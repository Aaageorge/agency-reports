import type { Metadata } from "next";
import { getAdminAuditLog } from "@/lib/admin-queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Audit Log — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const events = await getAdminAuditLog();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Log</h1>
        <p className="text-sm text-muted-foreground">Latest 200 security and billing events.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Events</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">Timestamp</th>
                  <th className="pb-3 pr-4 font-medium">Actor</th>
                  <th className="pb-3 pr-4 font-medium">Action</th>
                  <th className="pb-3 pr-4 font-medium">Target</th>
                  <th className="pb-3 pr-4 font-medium">IP</th>
                  <th className="pb-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id as string} className="border-b last:border-0">
                    <td className="whitespace-nowrap py-3 pr-4 text-muted-foreground">
                      {new Date(e.created_at as string).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4">{(e.actor_email as string) || "system"}</td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline">{e.action as string}</Badge>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">
                      {e.target_type ? `${e.target_type}` : "—"}
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">{(e.ip_address as string) || "—"}</td>
                    <td className="max-w-[240px] truncate py-3 text-muted-foreground" title={JSON.stringify(e.details)}>
                      {e.details ? JSON.stringify(e.details) : "—"}
                    </td>
                  </tr>
                ))}
                {events.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-muted-foreground">
                      No audit events yet.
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
