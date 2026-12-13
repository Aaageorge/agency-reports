"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Facebook,
  Instagram,
  MousePointerClick,
  TrendingUp,
  RefreshCw,
  Unplug,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  X,
  KeyRound,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface Integration {
  id: string;
  platform: string;
  external_id: string;
  account_name: string | null;
  status: string;
  client_id: string | null;
  token_expires_at: string | null;
  updated_at: string;
  last_sync_at?: string | null;
  last_sync_status?: string | null;
  last_rows_written?: number | null;
  last_sync_error?: string | null;
  lastSync: {
    status?: string;
    error?: string | null;
    finished_at?: string | null;
    started_at?: string;
    rows_written?: number;
  } | null;
}

interface PickerItem {
  key: string;
  type: "meta_ads" | "facebook_page" | "instagram" | "ga4";
  id: string;
  name: string;
  detail?: string;
}

interface IntegrationConfig {
  hasMetaAppId: boolean;
  hasMetaAppSecret: boolean;
  hasTokenEncryptionKey: boolean;
  hasCronSecret: boolean;
  hasGoogleOAuth: boolean;
}

interface Props {
  integrations: Integration[];
  clients: { id: string; name: string }[];
  picker: { provider: "meta" | "google"; code: string; items: PickerItem[] } | null;
  oauthError: string | null;
  config: IntegrationConfig;
}

const PLATFORM_META: Record<
  string,
  { label: string; icon: React.ElementType; connectHref: string; manual: boolean; description: string }
> = {
  meta_ads: {
    label: "Meta Ads",
    icon: MousePointerClick,
    connectHref: "/api/integrations/meta/start",
    manual: true,
    description: "Ad accounts — spend, impressions, clicks, conversions",
  },
  facebook_page: {
    label: "Facebook Pages",
    icon: Facebook,
    connectHref: "/api/integrations/meta/start",
    manual: true,
    description: "Page reach, engagement, and follower growth",
  },
  instagram: {
    label: "Instagram",
    icon: Instagram,
    connectHref: "/api/integrations/meta/start",
    manual: true,
    description: "Reach, followers, and profile engagement",
  },
  ga4: {
    label: "Google Analytics 4",
    icon: TrendingUp,
    connectHref: "/api/integrations/google/start",
    manual: false,
    description: "Sessions, users, pageviews, and conversions",
  },
};

const PLATFORM_ORDER = ["meta_ads", "facebook_page", "instagram", "ga4"];
const PLATFORM_LABELS: Record<string, string> = {
  meta_ads: "Meta Ads",
  facebook_page: "Facebook Page",
  instagram: "Instagram",
  ga4: "Google Analytics",
};

function StatusBadge({ status }: { status: string }) {
  if (status === "active") {
    return (
      <Badge className="bg-green-100 text-green-700 hover:bg-green-100 dark:bg-green-950 dark:text-green-300">
        Active
      </Badge>
    );
  }
  if (status === "expired") {
    return (
      <Badge variant="destructive" className="bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-300">
        Expired
      </Badge>
    );
  }
  return <Badge variant="destructive">Error</Badge>;
}

function oauthErrorText(code: string) {
  if (code === "access_denied") return "Connection was cancelled.";
  if (code === "oauth_requires_secret")
    return "Meta OAuth requires META_APP_SECRET. Use Quick Connect (manual token) instead.";
  return `Connection failed: ${code}`;
}

export function ConnectionsManager({ integrations, clients, picker, oauthError, config }: Props) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [savingPicker, setSavingPicker] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(!!picker);

  // Manual token (Quick Connect) state
  const [manualOpen, setManualOpen] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [manualLoading, setManualLoading] = useState(false);
  const [manualItems, setManualItems] = useState<PickerItem[] | null>(null);
  const [manualSaving, setManualSaving] = useState(false);

  const [selected, setSelected] = useState<Record<string, { checked: boolean; clientId: string }>>({});

  const clientName = useMemo(() => {
    const map = new Map(clients.map((c) => [c.id, c.name]));
    return (id: string | null) => (id ? (map.get(id) ?? "Unknown client") : "Not assigned");
  }, [clients]);

  function flash(type: "success" | "error", text: string) {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  }

  function toggleItem(key: string, checked: boolean) {
    setSelected((prev) => ({
      ...prev,
      [key]: { clientId: prev[key]?.clientId ?? "", checked },
    }));
  }

  function setItemClient(key: string, clientId: string) {
    setSelected((prev) => ({
      ...prev,
      [key]: { checked: prev[key]?.checked ?? false, clientId },
    }));
  }

  async function assignClient(id: string, clientId: string | null) {
    setBusyId(id);
    const res = await fetch(`/api/integrations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId }),
    });
    setBusyId(null);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      flash("error", d.error ?? "Failed to update");
      return;
    }
    router.refresh();
  }

  async function syncNow(id: string) {
    console.log("Syncing integration:", id);
    setBusyId(id);
    // Client-side ceiling above the server's 55s race — guarantees the button
    // never stays disabled forever if the request hangs.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 70_000);
    try {
      const res = await fetch("/api/integrations/sync-one", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integrationId: id }),
        signal: controller.signal,
      });
      const d = await res.json();
      if (!res.ok) {
        flash("error", d.error ?? "Sync failed");
      } else if (d.expired) {
        flash("error", "Token expired — please reconnect this account");
      } else {
        flash(
          "success",
          `Synced ${d.rowsWritten} day${d.rowsWritten === 1 ? "" : "s"} of metrics` +
            (d.windowUsed ? ` (window: ${d.windowUsed}d)` : "")
        );
      }
    } catch (e) {
      const aborted = (e as Error)?.name === "AbortError";
      flash("error", aborted ? "Sync timed out — please try again" : "Sync failed — check your connection");
    } finally {
      clearTimeout(timeout);
      setBusyId(null);
      router.refresh();
    }
  }

  async function disconnect(id: string) {
    setBusyId(id);
    const res = await fetch(`/api/integrations/${id}`, { method: "DELETE" });
    setBusyId(null);
    setConfirmId(null);
    if (!res.ok) {
      flash("error", "Failed to disconnect");
      return;
    }
    flash("success", "Account disconnected");
    router.refresh();
  }

  async function savePicker() {
    if (!picker) return;
    const selections = picker.items
      .filter((item) => selected[item.key]?.checked)
      .map((item) => ({
        type: item.type,
        id: item.id,
        client_id: selected[item.key]?.clientId || null,
      }));
    if (selections.length === 0) {
      flash("error", "Select at least one account");
      return;
    }
    setSavingPicker(true);
    const endpoint = picker.provider === "meta" ? "/api/integrations/meta/save" : "/api/integrations/google/save";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ picker_code: picker.code, selections }),
    });
    const d = await res.json().catch(() => ({}));
    setSavingPicker(false);
    if (!res.ok) {
      flash("error", d.error ?? "Failed to save connections");
      return;
    }
    setPickerOpen(false);
    flash("success", `Connected ${d.saved} account${d.saved === 1 ? "" : "s"}`);
    router.refresh();
  }

  function openManual() {
    setManualOpen(true);
    setManualItems(null);
    setManualToken("");
    setSelected({});
  }

  async function loadManualAccounts() {
    if (!manualToken.trim()) return;
    setManualLoading(true);
    const res = await fetch("/api/integrations/manual-save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access_token: manualToken.trim() }),
    });
    const d = await res.json().catch(() => ({}));
    setManualLoading(false);
    if (!res.ok) {
      flash("error", d.error ?? "Could not load accounts — check the token");
      return;
    }
    setManualItems(d.accounts ?? []);
    if ((d.accounts ?? []).length === 0) {
      flash("error", "No ad accounts or pages found for this token");
    }
  }

  async function saveManual() {
    if (!manualItems) return;
    const selections = manualItems
      .filter((item) => selected[item.key]?.checked)
      .map((item) => ({
        type: item.type,
        id: item.id,
        client_id: selected[item.key]?.clientId || null,
      }));
    if (selections.length === 0) {
      flash("error", "Select at least one account");
      return;
    }
    setManualSaving(true);
    const res = await fetch("/api/integrations/manual-save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access_token: manualToken.trim(), selections }),
    });
    const d = await res.json().catch(() => ({}));
    setManualSaving(false);
    if (!res.ok) {
      flash("error", d.error ?? "Failed to save connections");
      return;
    }
    setManualOpen(false);
    flash("success", `Connected ${d.saved} account${d.saved === 1 ? "" : "s"}`);
    router.refresh();
  }

  const grouped = useMemo(() => {
    const map = new Map<string, Integration[]>();
    for (const i of integrations) {
      const list = map.get(i.platform) ?? [];
      list.push(i);
      map.set(i.platform, list);
    }
    return map;
  }, [integrations]);

  function renderPickRows(items: PickerItem[]) {
    return items.map((item) => {
      const sel = selected[item.key] ?? { checked: false, clientId: "" };
      return (
        <div
          key={item.key}
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-xl border p-3 transition-colors",
            sel.checked ? "border-primary/50 bg-primary/5" : ""
          )}
        >
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={sel.checked}
              onChange={(e) => toggleItem(item.key, e.target.checked)}
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{item.name}</div>
              <div className="text-xs text-muted-foreground">
                {item.detail} · {PLATFORM_LABELS[item.type] ?? item.type}
              </div>
            </div>
          </label>
          <Select value={sel.clientId || "none"} onValueChange={(v) => setItemClient(item.key, v === "none" ? "" : v)}>
            <SelectTrigger className="h-8 w-[150px] text-xs">
              <SelectValue placeholder="Client (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No client</SelectItem>
              {clients.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      );
    });
  }

  return (
    <div className="space-y-6">
      {(oauthError || notice) && (
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg p-3 text-sm",
            notice?.type === "error" || oauthError
              ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
              : "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300"
          )}
        >
          {notice?.type === "error" || oauthError ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          {notice?.text ?? (oauthError ? oauthErrorText(oauthError) : null)}
        </div>
      )}

      {!config.hasTokenEncryptionKey && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          TOKEN_ENCRYPTION_KEY is not configured — saving connections will fail until it is set.
        </div>
      )}

      {/* Platform cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PLATFORM_ORDER.map((platform) => {
          const meta = PLATFORM_META[platform];
          const Icon = meta.icon;
          const count = grouped.get(platform)?.length ?? 0;
          const isMeta = meta.manual;
          const oauthMissingSecret = isMeta && !config.hasMetaAppSecret;
          const oauthMissingId = isMeta && !config.hasMetaAppId;
          return (
            <Card key={platform} className="flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <span className="rounded-lg bg-primary/10 p-2">
                    <Icon className="h-4 w-4 text-primary" />
                  </span>
                  {meta.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3">
                <p className="text-sm text-muted-foreground">{meta.description}</p>
                <p className="text-xs text-muted-foreground">
                  {count === 0 ? "Not connected" : `${count} account${count === 1 ? "" : "s"} connected`}
                </p>
                <div className="mt-auto space-y-2">
                  {isMeta ? (
                    <>
                      <Button size="sm" className="w-full" onClick={openManual}>
                        <KeyRound className="mr-1 h-4 w-4" />
                        Quick Connect
                      </Button>
                      <a
                        href={meta.connectHref}
                        title={
                          oauthMissingSecret
                            ? "Requires META_APP_SECRET — use Quick Connect instead"
                            : oauthMissingId
                              ? "Meta app is not configured"
                              : "Connect with Facebook OAuth"
                        }
                        className={cn(
                          "block text-center text-xs text-muted-foreground underline-offset-2 hover:underline",
                          (oauthMissingSecret || oauthMissingId) && "opacity-60"
                        )}
                      >
                        OAuth connect{oauthMissingSecret ? " (needs app secret)" : ""}
                      </a>
                    </>
                  ) : config.hasGoogleOAuth ? (
                    <Button asChild variant={count ? "outline" : "default"} size="sm" className="w-full">
                      <a href={meta.connectHref}>Connect</a>
                    </Button>
                  ) : (
                    <Button
                      variant={count ? "outline" : "default"}
                      size="sm"
                      className="w-full"
                      disabled
                      title="Google OAuth is not configured"
                    >
                      Connect
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Connected accounts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Connected accounts</CardTitle>
        </CardHeader>
        <CardContent>
          {integrations.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No accounts connected yet — use Quick Connect or OAuth above to connect Meta or Google Analytics.
            </p>
          ) : (
            <div className="divide-y">
              {integrations.map((i) => {
                const lastSync = i.lastSync;
                const lastSyncAt = i.last_sync_at ?? lastSync?.finished_at ?? lastSync?.started_at;
                return (
                  <div key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{i.account_name ?? i.external_id}</span>
                        <Badge variant="secondary">{PLATFORM_LABELS[i.platform] ?? i.platform}</Badge>
                        <StatusBadge status={i.status} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>Client: {clientName(i.client_id)}</span>
                        {lastSyncAt && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Last sync {new Date(lastSyncAt).toLocaleString()}
                            {i.last_sync_error || (lastSync?.status === "error" && lastSync?.error)
                              ? ` — ${String(i.last_sync_error ?? lastSync?.error).slice(0, 80)}`
                              : lastSync?.status === "success" || i.last_sync_status === "success"
                                ? ` · ${i.last_rows_written ?? lastSync?.rows_written ?? 0} days`
                                : ""}
                          </span>
                        )}
                        {!lastSyncAt && <span>Never synced</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        value={i.client_id ?? "none"}
                        onValueChange={(v) => assignClient(i.id, v === "none" ? null : v)}
                        disabled={busyId === i.id}
                      >
                        <SelectTrigger className="h-8 w-[160px] text-xs">
                          <SelectValue placeholder="Assign client" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Not assigned</SelectItem>
                          {clients.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => syncNow(i.id)}
                        disabled={busyId === i.id}
                      >
                        {busyId === i.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4" />
                        )}
                        <span className="ml-1 hidden sm:inline">Sync now</span>
                      </Button>
                      {i.status !== "active" &&
                        (PLATFORM_META[i.platform]?.manual ? (
                          <Button variant="outline" size="sm" onClick={openManual}>
                            Reconnect
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" asChild>
                            <a href={PLATFORM_META[i.platform]?.connectHref ?? "/api/integrations/google/start"}>
                              Reconnect
                            </a>
                          </Button>
                        ))}
                      {confirmId === i.id ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => disconnect(i.id)}
                          disabled={busyId === i.id}
                        >
                          Confirm
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmId(i.id)}
                          disabled={busyId === i.id}
                        >
                          <Unplug className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* OAuth account picker modal */}
      {picker && pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <div
            className="absolute inset-0 animate-in bg-black/50 backdrop-blur-sm fade-in-0"
            onClick={() => setPickerOpen(false)}
          />
          <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg animate-in flex-col overflow-hidden rounded-t-3xl border bg-background shadow-2xl slide-in-from-bottom duration-300 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="font-semibold">
                  Choose {picker.provider === "meta" ? "Meta" : "Google Analytics"} accounts
                </h2>
                <p className="text-xs text-muted-foreground">
                  Select accounts and optionally assign them to a client.
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setPickerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {picker.items.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No accounts found on this {picker.provider === "meta" ? "Meta" : "Google"} account.
                </p>
              )}
              {renderPickRows(picker.items)}
            </div>
            <div className="flex items-center justify-end gap-2 border-t p-4">
              <Button variant="outline" onClick={() => setPickerOpen(false)}>
                Cancel
              </Button>
              <Button onClick={savePicker} disabled={savingPicker}>
                {savingPicker && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                Save connections
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Manual token (Quick Connect) modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <div
            className="absolute inset-0 animate-in bg-black/50 backdrop-blur-sm fade-in-0"
            onClick={() => setManualOpen(false)}
          />
          <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg animate-in flex-col overflow-hidden rounded-t-3xl border bg-background shadow-2xl slide-in-from-bottom duration-300 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="font-semibold">Quick Connect — Manual Token</h2>
                <p className="text-xs text-muted-foreground">
                  Paste a Meta access token to connect without OAuth.
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setManualOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {!manualItems ? (
                <>
                  <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                    Get your token from{" "}
                    <span className="font-medium text-foreground">Graph API Explorer</span>{" "}
                    (developers.facebook.com/tools/explorer) with permissions: ads_read,
                    read_insights, pages_show_list, pages_read_engagement, instagram_basic,
                    instagram_manage_insights, business_management. Short-lived tokens expire
                    after ~2 hours — reconnect when they do.
                  </div>
                  <Input
                    type="password"
                    placeholder="Paste Meta access token (EAA…)"
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                  />
                  <Button onClick={loadManualAccounts} disabled={manualLoading || !manualToken.trim()} className="w-full">
                    {manualLoading && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                    Find accounts
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">
                    {manualItems.length} account{manualItems.length === 1 ? "" : "s"} found — select
                    what to connect and optionally assign a client.
                  </p>
                  <div className="space-y-2">{renderPickRows(manualItems)}</div>
                </>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t p-4">
              {manualItems ? (
                <>
                  <Button variant="outline" onClick={() => setManualItems(null)}>
                    Back
                  </Button>
                  <Button onClick={saveManual} disabled={manualSaving}>
                    {manualSaving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                    Save connections
                  </Button>
                </>
              ) : (
                <Button variant="outline" onClick={() => setManualOpen(false)}>
                  Cancel
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
