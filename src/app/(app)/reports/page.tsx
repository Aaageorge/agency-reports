import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, FileText } from "lucide-react";
import type { Client } from "@/lib/types";
import { TEMPLATES } from "@/lib/templates";
import { DeleteReportButton } from "@/components/delete-report-button";
import { getAgencyContext } from "@/lib/team";

export default async function ReportsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ctx = await getAgencyContext(user.id);

  const { data: clients } = await supabase
    .from("clients")
    .select("*")
    .eq("agency_id", ctx.agencyId)
    .order("created_at", { ascending: false });

  const list = (clients ?? []) as Client[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-muted-foreground">
            All client report links and publishing status.
          </p>
        </div>
        {ctx.role !== "viewer" && (
          <Button asChild>
            <Link href="/templates">+ New Report</Link>
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-muted-foreground">
            No clients yet. Add a client from the dashboard to generate reports.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((client) => (
            <Card key={client.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="h-4 w-4 text-primary" />
                  {client.name}
                </CardTitle>
                <Badge variant={client.is_published ? "default" : "secondary"}>
                  {client.is_published ? "Published" : "Draft"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                {client.template_id && (
                  <p className="text-xs text-muted-foreground">
                    Template:{" "}
                    <span className="font-medium text-foreground">
                      {TEMPLATES.find((t) => t.id === client.template_id)?.name ?? client.template_id}
                    </span>
                  </p>
                )}
                <p className="truncate text-sm text-muted-foreground">
                  /client/{client.slug}
                </p>
                <div className="flex flex-wrap gap-2">
                  {ctx.role !== "viewer" && (
                    <>
                      <Button asChild size="sm">
                        <Link href={`/clients/${client.id}/report`}>Edit report</Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/clients/${client.id}`}>Setup</Link>
                      </Button>
                    </>
                  )}
                  {client.is_published && (
                    <Button asChild size="sm" variant="outline">
                      <a href={`/client/${client.slug}`} target="_blank" rel="noreferrer">
                        View <ExternalLink className="ml-1 h-3 w-3" />
                      </a>
                    </Button>
                  )}
                  {ctx.role !== "viewer" && (
                    <DeleteReportButton clientId={client.id} clientName={client.name} />
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
