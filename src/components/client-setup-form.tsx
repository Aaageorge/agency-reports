"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, Eye, Save, RefreshCw } from "lucide-react";
import type { Client } from "@/lib/types";
import type { ParseResult, ParsedRow } from "@/lib/parseFile";
import { FileUploader } from "@/components/file-uploader";
import { DataPreview } from "@/components/data-preview";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

export function ClientSetupForm({ client }: { client: Client }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);

  const [logoUrl, setLogoUrl] = useState<string | null>(client.logo_url);
  const [primaryColor, setPrimaryColor] = useState(client.primary_color || "#1e40af");
  const [secondaryColor, setSecondaryColor] = useState(client.secondary_color || "#64748b");
  const [ga4Id, setGa4Id] = useState(client.ga4_property_id ?? "");
  const [ga4Sa, setGa4Sa] = useState(
    client.ga4_service_account ? JSON.stringify(client.ga4_service_account, null, 2) : ""
  );
  const [metaId, setMetaId] = useState(client.meta_ad_account_id ?? "");
  const [metaToken, setMetaToken] = useState(client.meta_access_token ?? "");
  const [published, setPublished] = useState(client.is_published);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [imported, setImported] = useState<ParseResult | null>(null);
  const [importFileName, setImportFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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

    let serviceAccount: Record<string, unknown> | null = null;
    const saText = ga4Sa.trim();
    if (saText) {
      try {
        const parsed = JSON.parse(saText) as Record<string, unknown>;
        if (!parsed.client_email || !parsed.private_key) {
          setError("Service account JSON must contain client_email and private_key");
          setSaving(false);
          return false;
        }
        serviceAccount = parsed;
      } catch {
        setError("Service account JSON is invalid");
        setSaving(false);
        return false;
      }
    }

    const res = await fetch(`/api/clients/${client.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        logo_url: logoUrl,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        ga4_property_id: ga4Id || null,
        ga4_service_account: serviceAccount,
        meta_ad_account_id: metaId || null,
        meta_access_token: metaToken || null,
        is_published: published,
      }),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(data.error ?? "Failed to save");
      return false;
    }
    setSaved(true);
    router.refresh();
    return true;
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await saveChanges();
  }

  async function handleSync() {
    setSyncing(true);
    setSyncResult(null);
    setError(null);
    // Save first so credentials are up to date
    const savedOk = await saveChanges();
    if (!savedOk) {
      setSyncing(false);
      return;
    }

    const res = await fetch(`/api/clients/${client.id}/sync`, { method: "POST" });
    const data = await res.json();
    setSyncing(false);
    if (!res.ok) {
      setError(data.error ?? "Sync failed");
      return;
    }
    setSyncResult(
      data.notice ??
        `Synced ${data.synced.days} days (${data.synced.breakdownRows} breakdown rows)` +
          (data.warnings?.length ? ` — warnings: ${data.warnings.join("; ")}` : "")
    );
    router.refresh();
  }

  async function handleImport(data: ParsedRow[]) {
    setImporting(true);
    setError(null);
    setSyncResult(null);
    const res = await fetch(`/api/clients/${client.id}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: data }),
    });
    const json = await res.json();
    setImporting(false);
    if (!res.ok) {
      setError(json.error ?? "Import failed");
      return;
    }
    setSyncResult(
      `Imported ${json.imported.days} days of data` +
        (json.imported.skipped ? ` (${json.imported.skipped} rows skipped)` : "")
    );
    setImported(null);
    setImportFileName("");
    router.refresh();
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
          <CardTitle>Ad account connections</CardTitle>
          <CardDescription>
            Connect the client&rsquo;s marketing accounts. Credentials are stored securely and used
            for scheduled data syncs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ga4">Google Analytics 4 Property ID</Label>
            <Input
              id="ga4"
              placeholder="e.g. 123456789"
              value={ga4Id}
              onChange={(e) => setGa4Id(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ga4-sa">GA4 Service Account JSON</Label>
            <Textarea
              id="ga4-sa"
              placeholder={'{\n  "type": "service_account",\n  "client_email": "...",\n  "private_key": "..."\n}'}
              value={ga4Sa}
              onChange={(e) => setGa4Sa(e.target.value)}
              className="min-h-[120px] font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              Download the JSON key from Google Cloud → IAM → Service Accounts, and add the
              client_email as a Viewer on the GA4 property.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="meta">Meta Ad Account ID</Label>
            <Input
              id="meta"
              placeholder="e.g. act_1234567890"
              value={metaId}
              onChange={(e) => setMetaId(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="meta-token">Meta Access Token</Label>
            <Input
              id="meta-token"
              type="password"
              placeholder="EAA..."
              value={metaToken}
              onChange={(e) => setMetaToken(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              System user token with ads_read permission, or a user access token.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import data (CSV / Excel)</CardTitle>
          <CardDescription>
            Upload a spreadsheet to populate this client&rsquo;s report — no API keys needed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border bg-muted/40 p-4 text-sm">
            <p className="mb-2 font-medium">Expected file format</p>
            <ul className="list-inside list-disc space-y-1 text-muted-foreground">
              <li><span className="font-mono text-foreground">date</span> — required (YYYY-MM-DD or any date Excel understands)</li>
              <li><span className="font-mono text-foreground">sessions</span>, <span className="font-mono text-foreground">users</span>, <span className="font-mono text-foreground">pageviews</span>, <span className="font-mono text-foreground">conversions</span>, <span className="font-mono text-foreground">revenue</span>, <span className="font-mono text-foreground">spend</span> — optional</li>
              <li><span className="font-mono text-foreground">source</span> or <span className="font-mono text-foreground">page</span> — optional, for the breakdown charts</li>
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Header names are flexible (e.g. &quot;Total Users&quot;, &quot;Session Default Channel Group&quot; also work).
              First row must contain headers. One row per day.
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
      {syncResult && <p className="text-sm text-green-600">{syncResult}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={handleSync} disabled={syncing || saving}>
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing…" : "Sync now"}
          </Button>
          <Button type="button" variant="outline" asChild>
            <a href={`/client/${client.slug}`} target="_blank" rel="noreferrer">
              <Eye className="h-4 w-4" />
              Preview report
            </a>
          </Button>
        </div>
        <Button type="submit" disabled={saving || syncing}>
          <Save className="h-4 w-4" />
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
