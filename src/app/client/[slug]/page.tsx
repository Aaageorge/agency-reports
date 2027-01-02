import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createPublicClient } from "@/lib/supabase/public";
import { createServiceClient } from "@/lib/supabase/service";
import { effectivePlanId } from "@/lib/plan-access";
import { getPublicReportData } from "@/lib/report";
import { buildMondaySignal } from "@/lib/monday-signal";
import { MondaySignalCard } from "@/components/monday-signal";
import { SignalDownloadButton } from "@/components/signal-download-button";

// CDN-cache the rendered report for 5 minutes — repeat views are instant.
export const revalidate = 300;

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const supabase = createPublicClient();
  const data = await getPublicReportData(supabase, params.slug);
  return { title: data ? `${data.client.name} — Monday Signal` : "Report" };
}

export default async function ClientReportPage({
  params,
}: {
  params: { slug: string };
}) {
  const supabase = createPublicClient();

  // Distinguish "draft report" from "no such report" so preview links
  // don't dead-end on a bare 404.
  const { data: clientRow } = await supabase
    .from("clients")
    .select("is_published")
    .eq("slug", params.slug)
    .is("deleted_at", null)
    .maybeSingle();

  if (clientRow && !clientRow.is_published) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
        <div className="max-w-md rounded-xl border bg-card p-10 text-center">
          <h1 className="text-xl font-bold">Report not published yet</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This report is still a draft. The agency will publish it once it is
            ready to share.
          </p>
        </div>
      </div>
    );
  }

  const data = await getPublicReportData(supabase, params.slug);
  if (!data) notFound();

  // Plan gating is based on the REPORT OWNER's subscription.
  let showPoweredBy = true;
  try {
    const agencyId = data.client.agency_id;
    if (agencyId) {
      const service = createServiceClient();
      const { data: sub } = await service
        .from("subscriptions")
        .select("plan, status")
        .eq("agency_id", agencyId)
        .maybeSingle();
      showPoweredBy = effectivePlanId(sub) === "free";
    }
  } catch {
    // Plan lookup is best-effort — never break the public report.
  }

  const signal = buildMondaySignal(data);
  const primary = data.client.primary_color || "#1e40af";

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Client-branded header */}
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-5">
          {data.client.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.client.logo_url}
              alt={data.client.name}
              className="h-10 w-auto max-w-[160px] object-contain"
            />
          ) : (
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg font-bold text-white"
              style={{ backgroundColor: primary }}
            >
              {data.client.name.slice(0, 1)}
            </div>
          )}
          <div>
            <h1 className="text-lg font-bold">{data.client.name}</h1>
            <p className="text-xs text-muted-foreground">Monday Signal</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <div className="flex justify-end">
          <SignalDownloadButton report={data} />
        </div>
        <MondaySignalCard signal={signal} />
        {showPoweredBy && (
          <footer className="pt-4 text-center text-xs text-muted-foreground">
            Powered by Agency Reports
          </footer>
        )}
      </main>
    </div>
  );
}
