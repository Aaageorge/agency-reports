"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plug,
  RefreshCw,
  Trash2,
  Loader2,
  Facebook,
  Instagram,
  Megaphone,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { UpgradeDialog } from "@/components/upgrade-dialog";

interface Integration {
  id: string;
  platform: string;
  external_id: string;
  account_name: string | null;
  status: string;
  client_id: string | null;
  token_expires_at: string | null;
  last_sync_at: string | null;
  last_sync_status: string | null;
  last_sync_error: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface ClientOpt {
  id: string;
  name: string;
}

interface DiscoveredAccount {
  key: string;
  platform: "meta_ads" | "facebook_page" | "instagram";
  externalId: string;
  name: string;
  detail?: string;
  token?: string; // only present for manual-token flow; OAuth keeps it server-side
}

const PLATFORM_META: Record<string, { label: string; icon: typeof Megaphone }> = {
  meta_ads: { label: "Meta Ads", icon: Megaphone },
  facebook_page: { label: "Facebook Page", icon: Facebook },
  instagram: { label: "Instagram", icon: Instagram },
};

function platformMeta(p: string) {
  return PLATFORM_META[p] ?? { label: p, icon: Plug };
}

export function ConnectionsManager({
  integrations,
  clients,
  config,
}: {
  integrations: Integration[];
  clients: ClientOpt[];
  config: {
    hasMetaAppId: boolean;
    hasMetaAppSecret: boolean;
    hasTokenEncryptionKey: boolean;
    hasServiceRole: boolean;
  };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const days = searchParams.get("days") ?? "30";

  const [token, setToken] = useState("");
  const [pickerSession, setPickerSession] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [discovered, setDiscovered] = useState<DiscoveredAccount[] | null>(null);
  const [tokenOwner, setTokenOwner] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [clientChoice, setClientChoice] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | undefined>(undefined);

  function flash(type: "success" | "error", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }

  // Plan-limit responses (403) open the upgrade modal instead of a toast.
  function isLimitError(res: Response, data: { error?: string }) {
    if (res.status === 403 || /upgrade/i.test(data.error ?? "")) {
      setUpgradeReason(data.error);
      setUpgradeOpen(true);
      return true;
    }
    return false;
  }

  const missingConfig = [
    !config.hasTokenEncryptionKey && "TOKEN_ENCRYPTION_KEY",
    !config.hasServiceRole && "SUPABASE_SERVICE_ROLE_KEY",
    (!config.hasMetaAppId || !config.hasMetaAppSecret) && "META_APP_ID/SECRET",
  ].filter(Boolean) as string[];

  async function discover() {
    if (!token.trim()) return;
    setDiscovering(true);
    setDiscovered(null);
    setToast(null);
    try {
      const res = await fetch("/api/integrations/manual-save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: token.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (isLimitError(res, data)) return;
        flash("error", data.error ?? "Could not validate token");
        return;
      }
      setTokenOwner(data.tokenOwner ?? null);
      setDiscovered(data.accounts ?? []);
      if ((data.accounts ?? []).length === 0) {
        flash("error", "No ad accounts, pages or Instagram accounts found on this token.");
      }
    } catch {
      flash("error", "Network error — please try again.");
    } finally {
      setDiscovering(false);
    }
  }

  // Handle OAuth return: ?meta_picker=<sessionId> loads discovered accounts;
  // ?meta_error=<msg> surfaces a failure.
  useEffect(() => {
    const picker = searchParams.get("meta_picker");
    const oerr = searchParams.get("meta_error");
    if (oerr) {
      flash("error", oerr);
      const params = new URLSearchParams(searchParams.toString());
      params.delete("meta_error");
      router.replace(`/dashboard/connections?${params.toString()}`);
      return;
    }
    if (!picker) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/integrations/picker?sessionId=${picker}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          flash("error", data.error ?? "Could not load accounts");
          return;
        }
        setPickerSession(picker);
        setTokenOwner(data.tokenOwner ?? null);
        setDiscovered((data.accounts ?? []) as DiscoveredAccount[]);
      } catch {
        if (!cancelled) flash("error", "Network error loading accounts");
      }
    })();
    const params = new URLSearchParams(searchParams.toString());
    params.delete("meta_picker");
    router.replace(`/dashboard/connections?${params.toString()}`);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  async function saveAccount(acct: DiscoveredAccount) {
    setSavingKey(acct.key);
    try {
      const body = pickerSession
        ? {
            sessionId: pickerSession,
            platform: acct.platform,
            externalId: acct.externalId,
            accountName: acct.name,
            clientId: clientChoice[acct.key] || null,
          }
        : {
            platform: acct.platform,
            externalId: acct.externalId,
            accountName: acct.name,
            clientId: clientChoice[acct.key] || null,
            accessToken: token.trim(),
            accountToken: acct.token,
          };
      const res = await fetch("/api/integrations/manual-save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        if (isLimitError(res, data)) return;
        flash("error", data.error ?? "Failed to save connection");
        return;
      }
      flash("success", `${acct.name} connected — click "Sync now" to pull metrics.`);
      setDiscovered((prev) => prev?.filter((a) => a.key !== acct.key) ?? null);
      router.refresh();
    } catch {
      flash("error", "Network error — please try again.");
    } finally {
      setSavingKey(null);
    }
  }

  async function syncNow(id: string) {
    console.log("Syncing integration:", id);
    setBusyId(id);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 70_000);
    try {
      const res = await fetch("/api/integrations/sync-one", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ integrationId: id }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) {
        flash("error", data.error ?? "Sync failed");
        return;
      }
      flash(
        "success",
        `Synced ${data.rowsWritten} days of metrics (window: ${data.windowUsed ?? "?"}d)`
      );
    } catch (e) {
      flash(
        "error",
        e instanceof Error && e.name === "AbortError"
          ? "Sync timed out — please try again."
          : "Sync failed — check your connection."
      );
    } finally {
      clearTimeout(timeout);
      setBusyId(null);
      router.refresh();
    }
  }

  async function reassign(id: string, clientId: string) {
    try {
      const res = await fetch(`/api/integrations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client_id: clientId || null }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        flash("error", data.error ?? `Failed to update client (HTTP ${res.status})`);
        return;
      }
      router.refresh();
    } catch {
      flash("error", "Network error — client assignment was not saved.");
    }
  }

  async function remove(id: string) {
    if (!confirm("Disconnect this account? Its synced metrics will be deleted.")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/integrations/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        flash("error", data.error ?? `Failed to disconnect (HTTP ${res.status})`);
        return;
      }
      flash("success", "Account disconnected.");
      router.refresh();
    } catch {
      flash("error", "Network error — the account was not disconnected.");
    } finally {
      setDeletingId(null);
    }
  }

  function setDays(v: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("days", v);
    router.push(`/dashboard/connections?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={cn(
            "rounded-lg p-3 text-sm",
            toast.type === "success"
              ? "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300"
              : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
          )}
        >
          {toast.text}
        </div>
      )}

      {missingConfig.length > 0 && (
        <div className="rounded-lg border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">Server configuration incomplete</p>
          <p className="mt-1">
            Missing env vars: {missingConfig.join(", ")} — connections cannot be
            saved or synced until these are set.
          </p>
        </div>
      )}

      {/* OAuth connect */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plug className="h-4 w-4 text-primary" />
            Connect with Meta
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Sign in with your Meta account — no token pasting needed. We&apos;ll
            list your ad accounts, Pages and Instagram accounts to pick from.
          </p>
          <Button asChild disabled={!config.hasMetaAppId || !config.hasMetaAppSecret}>
            <a href="/api/integrations/meta/oauth">Connect Meta account</a>
          </Button>
          {(!config.hasMetaAppId || !config.hasMetaAppSecret) && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              META_APP_ID / META_APP_SECRET are not configured on the server.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Quick Connect */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plug className="h-4 w-4 text-primary" />
            Quick Connect — Meta
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Paste a Meta access token (from Graph API Explorer or Business
            Manager). We&apos;ll find your ad accounts, Pages and Instagram
            accounts, then you pick which to connect. Tokens are stored
            encrypted and exchanged for a 60-day token automatically.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="EAAG… access token"
              className="font-mono text-xs"
              onKeyDown={(e) => e.key === "Enter" && discover()}
            />
            <Button onClick={discover} disabled={discovering || !token.trim()} className="shrink-0">
              {discovering ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Checking…
                </>
              ) : (
                "Find accounts"
              )}
            </Button>
          </div>

          {discovered && discovered.length > 0 && (
            <div className="space-y-3 rounded-lg border p-4">
              {tokenOwner && (
                <p className="text-sm text-muted-foreground">
                  Token belongs to <span className="font-medium">{tokenOwner}</span> — choose accounts to connect:
                </p>
              )}
              {discovered.map((acct) => {
                const Meta = platformMeta(acct.platform);
                return (
                  <div
                    key={acct.key}
                    className="flex flex-wrap items-center gap-3 rounded-md border p-3"
                  >
                    <Meta.icon className="h-5 w-5 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{acct.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {Meta.label}
                        {acct.detail ? ` · ${acct.detail}` : ""}
                      </p>
                    </div>
                    <Select
                      value={clientChoice[acct.key] ?? ""}
                      onValueChange={(v) =>
                        setClientChoice((prev) => ({ ...prev, [acct.key]: v }))
                      }
                    >
                      <SelectTrigger className="h-8 w-44 text-xs">
                        <SelectValue placeholder="Link to client…" />
                      </SelectTrigger>
                      <SelectContent>
                        {clients.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => saveAccount(acct)}
                      disabled={savingKey === acct.key}
                    >
                      {savingKey === acct.key ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Connect"
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Connected accounts */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Connected accounts</CardTitle>
          <div className="flex items-center gap-2">
            <Label htmlFor="days" className="text-xs text-muted-foreground">
              Window
            </Label>
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger id="days" className="h-8 w-24 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["7", "30", "90", "365"].map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}d
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {integrations.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <Plug className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <p className="font-medium">No accounts connected yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Use Quick Connect above to link a Meta ad account, Facebook Page
                or Instagram account.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {integrations.map((i) => {
                const Meta = platformMeta(i.platform);
                const expired = Boolean(
                  i.status === "expired" ||
                  (i.token_expires_at &&
                    new Date(i.token_expires_at).getTime() < Date.now())
                );
                const windowUsed = Number(i.metadata?.window) || null;
                return (
                  <div
                    key={i.id}
                    className="flex flex-wrap items-center gap-3 rounded-lg border p-4"
                  >
                    <Meta.icon className="h-5 w-5 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium">
                          {i.account_name ?? i.external_id}
                        </p>
                        <Badge variant="secondary" className="text-[10px]">
                          {Meta.label}
                        </Badge>
                        {i.status === "active" && !expired ? (
                          <Badge className="bg-green-100 text-[10px] text-green-700 hover:bg-green-100 dark:bg-green-950 dark:text-green-300">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="text-[10px]">
                            {expired ? "Token expired" : i.status}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {i.last_sync_at
                          ? `Last synced ${new Date(i.last_sync_at).toLocaleString()}${windowUsed ? ` · window ${windowUsed}d` : ""}`
                          : "Never synced"}
                        {i.last_sync_error ? ` · ${i.last_sync_error}` : ""}
                      </p>
                    </div>

                    <Select
                      value={i.client_id ?? ""}
                      onValueChange={(v) => reassign(i.id, v)}
                    >
                      <SelectTrigger className="h-8 w-40 text-xs">
                        <SelectValue placeholder="No client" />
                      </SelectTrigger>
                      <SelectContent>
                        {clients.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={() => syncNow(i.id)}
                      disabled={busyId === i.id || expired}
                      title={expired ? "Token expired — reconnect this account" : "Sync now"}
                    >
                      {busyId === i.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      <span className="ml-1">{busyId === i.id ? "Syncing…" : "Sync now"}</span>
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      type="button"
                      onClick={() => remove(i.id)}
                      disabled={deletingId === i.id}
                      aria-label="Disconnect"
                    >
                      {deletingId === i.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      <UpgradeDialog
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        reason={upgradeReason}
      />
    </div>
  );
}
