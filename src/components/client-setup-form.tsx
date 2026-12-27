"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Eye, Save, Download } from "lucide-react";
import type { Client } from "@/lib/types";
import type { ParseResult, ParsedRow } from "@/lib/parseFile";
import { FileUploader } from "@/components/file-uploader";
import { DataPreview } from "@/components/data-preview";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const TEMPLATE_CSV = [
  "date,sessions,users,pageviews,conversions,revenue,spend,source,page",
  "2026-12-01,1240,980,3420,36,1240.50,420.00,google / cpc,/",
  "2026-12-02,1310,1020,3610,41,1580.00,455.20,facebook / paid,/",
].join("\n");

function downloadTemplate() {
  const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "metrics-template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function ClientSetupForm({
  client,
  lastDataDate,
}: {
  client: Client;
  lastDataDate?: string | null;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);

  const [logoUrl, setLogoUrl] = useState<string | null>(client.logo_url);
  const [primaryColor, setPrimaryColor] = useState(client.primary_color || "#1e40af");
  const [secondaryColor, setSecondaryColor] = useState(client.secondary_color || "#64748b");
  const [published, setPublished] = useState(client.is_published);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imported, setImported] = useState<ParseResult | null>(null);
  const [importFileName, setImportFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [lastImport, setLastImport] = useState<string | null>(null);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    const supabase = createSupabaseClient();

    const ext = file.name.split(".").pop();
    const path = `${client.agency_id}/${client.id}/logo.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("logos")
      .upload(path, file, { upsert: true });

    if (uploadError) {
      setError(uploadError.message);
      setUploading(false);
      return;
    }

    const { data } = supabase.storage.from("logos").getPublicUrl(path);
    setLogoUrl(data.publicUrl);
    setUploading(false);
  }

  async function saveChanges(): Promise<boolean> {
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logo_url: logoUrl,
          primary_color: primaryColor,
          secondary_color: secondaryColor,
          is_published: published,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? `Failed to save (HTTP ${res.status})`);
        return false;
      }
      setSaved(true);
      router.refresh();
      return true;
    } catch {
      setError("Network error — changes were not saved. Please try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await saveChanges();
  }

  async function handleImport(data: ParsedRow[]) {
    setImporting(true);
    setError(null);
    try {
      const res = await fetch(`/api/clients/${client.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: data }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? `Import failed (HTTP ${res.status})`);
        return;
      }
      if (!json.imported) {
        setError("Import returned no data — check the file format and try again.");
        return;
      }
      const imp = json.imported as {
        days: number;
        breakdownRows: number;
        skipped: number;
        from?: string;
        to?: string;
        columns?: string[];
      };
      const range =
        imp.from && imp.to
          ? ` (${new Date(imp.from).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${new Date(imp.to).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })})`
          : "";
      setLastImport(
        `Imported ${imp.days} days of data${range}` +
          (imp.breakdownRows ? ` + ${imp.breakdownRows} breakdown rows` : "") +
          (imp.skipped ? ` (${imp.skipped} rows skipped)` : "")
      );
      setImported(null);
      setImportFileName("");
      router.refresh();
    } catch {
      setError("Network error — import failed. Please try again.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Branding</CardTitle>
          <CardDescription>
            This logo and these colors appear on the client&rsquo;s public report — not yours.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Client logo</Label>
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoUrl} alt="Logo" className="h-full w-full object-contain" />
                ) : (
                  <span className="text-xs text-muted-foreground">No logo</span>
                )}
              </div>
              <div>
                <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                <Button type="button" variant="outline" onClick={() => fileInput.current?.click()} disabled={uploading}>
                  <Upload className="h-4 w-4" />
                  {uploading ? "Uploading…" : "Upload logo"}
                </Button>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="primary">Primary color</Label>
              <div className="flex gap-2">
                <input
                  id="primary"
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border"
                />
                <Input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="font-mono" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="secondary">Secondary color</Label>
              <div className="flex gap-2">
                <input
                  id="secondary"
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border"
                />
                <Input value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} className="font-mono" />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-4">
            <div>
              <Label htmlFor="publish" className="text-base">Publish report</Label>
              <p className="text-sm text-muted-foreground">
                Make the report publicly accessible at /client/{client.slug}
              </p>
            </div>
            <Switch id="publish" checked={published} onCheckedChange={setPublished} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle>Import data (CSV / Excel)</CardTitle>
              <CardDescription>
                Upload a spreadsheet to populate this client&rsquo;s report — works with
                exports from Google Analytics, Meta Ads, or any tool.
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="h-4 w-4" />
              Template
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {lastDataDate && (
            <p className="rounded-lg border bg-muted/40 px-4 py-2.5 text-sm text-muted-foreground">
              Report data current through{" "}
              <span className="font-medium text-foreground">
                {new Date(`${lastDataDate}T00:00:00`).toLocaleDateString(undefined, {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
              {" "}— upload a new file to extend it.
            </p>
          )}

          <div className="rounded-lg border bg-muted/40 p-4 text-sm">
            <p className="mb-2 font-medium">Expected file format</p>
            <ul className="list-inside list-disc space-y-1 text-muted-foreground">
              <li><span className="font-mono text-foreground">date</span> — required (YYYY-MM-DD or any date Excel understands)</li>
              <li><span className="font-mono text-foreground">sessions</span>, <span className="font-mono text-foreground">users</span>, <span className="font-mono text-foreground">pageviews</span>, <span className="font-mono text-foreground">conversions</span>, <span className="font-mono text-foreground">revenue</span>, <span className="font-mono text-foreground">spend</span> — optional</li>
              <li><span className="font-mono text-foreground">source</span> or <span className="font-mono text-foreground">page</span> — optional, for the breakdown charts</li>
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Header names are flexible (e.g. &quot;Total Users&quot;, &quot;Session Default Channel Group&quot; also work).
              First row must contain headers. One row per day. Re-uploading overlapping dates updates them.
            </p>
          </div>

          <FileUploader
            onParsed={(result, fileName) => {
              setImported(result);
              setImportFileName(fileName);
            }}
            onClear={() => {
              setImported(null);
              setImportFileName("");
            }}
          />

          {imported && (
            <DataPreview
              result={imported}
              fileName={importFileName}
              onConfirm={handleImport}
            />
          )}
          {importing && <p className="text-sm text-muted-foreground">Importing rows…</p>}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {saved && <p className="text-sm text-green-600">Changes saved.</p>}
      {lastImport && <p className="text-sm text-green-600">{lastImport}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" asChild>
          <a href={`/clients/${client.id}/report`} target="_blank" rel="noreferrer">
            <Eye className="h-4 w-4" />
            Preview report
          </a>
        </Button>
        <Button type="submit" disabled={saving || importing}>
          <Save className="h-4 w-4" />
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
