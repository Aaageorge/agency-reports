import type { Metadata } from "next";
import { getAdminClients } from "@/lib/admin-queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Clients — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminClientsPage() {
  const clients = await getAdminClients();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
        <p className="text-sm text-muted-foreground">{clients.length} client profiles across all agencies.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All clients</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">Client</th>
                  <th className="pb-3 pr-4 font-medium">Agency</th>
                  <th className="pb-3 pr-4 font-medium">Report</th>
                  <th className="pb-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => {
                  const agency = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
                  return (
                    <tr key={c.id as string} className="border-b last:border-0">
                      <td className="py-3 pr-4 font-medium">{c.name as string}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {(agency?.agency_name as string) || "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={c.is_published ? "default" : "outline"}>
                          {c.is_published ? "Published" : "Draft"}
                        </Badge>
                      </td>
                      <td className="py-3 text-muted-foreground">
                        {new Date(c.created_at as string).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
                {clients.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-muted-foreground">
                      No clients yet.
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
