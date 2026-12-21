import type { Metadata } from "next";
import { getAdminSyncRuns } from "@/lib/admin-queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Sync Monitor — Admin" };
export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  success: "default",
  running: "secondary",
  error: "destructive",
};

export default async function AdminSyncPage() {
  const runs = await getAdminSyncRuns();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sync Monitor</h1>
        <p className="text-sm text-muted-foreground">Latest 100 integration sync runs across all agencies.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent sync runs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">Platform</th>
                  <th className="pb-3 pr-4 font-medium">Account</th>
                  <th className="pb-3 pr-4 font-medium">Status</th>
                  <th className="pb-3 pr-4 font-medium">Started</th>
                  <th className="pb-3 pr-4 font-medium">Finished</th>
                  <th className="pb-3 pr-4 font-medium">Rows</th>
                  <th className="pb-3 font-medium">Error</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => {
                  const integration = Array.isArray(r.integrations)
                    ? r.integrations[0]
                    : r.integrations;
                  return (
                    <tr key={r.id as string} className="border-b last:border-0">
                      <td className="py-3 pr-4 font-medium capitalize">
                        {(integration?.platform as string) ?? "—"}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {(integration?.account_name as string) || "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={STATUS_VARIANT[r.status as string] ?? "secondary"} className="capitalize">
                          {r.status as string}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {new Date(r.started_at as string).toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {r.finished_at
                          ? new Date(r.finished_at as string).toLocaleString()
                          : "—"}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">{r.rows_written ?? 0}</td>
                      <td className="max-w-[200px] truncate py-3 text-red-600" title={r.error as string}>
                        {(r.error as string) || "—"}
                      </td>
                    </tr>
                  );
                })}
                {runs.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground">
                      No sync runs recorded yet.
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
