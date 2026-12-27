"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Copy, KeyRound, Trash2 } from "lucide-react";

interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  last_used_at: string | null;
  request_count: number;
  created_at: string;
}

export function ApiKeysPanel({ allowed }: { allowed: boolean }) {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/api-keys");
      if (res.ok) setKeys((await res.json().catch(() => ({}))).keys ?? []);
    } catch {
      setError("Could not load API keys — check your connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) void load();
    else setLoading(false);
  }, [allowed, load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNewKey(null);
    try {
      const res = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error ?? `Failed to create key (HTTP ${res.status})`);
        return;
      }
      setNewKey(d.key);
      setName("");
      void load();
    } catch {
      setError("Network error — the key was not created. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    try {
      const res = await fetch(`/api/api-keys?id=${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? `Revoke failed (HTTP ${res.status})`);
        return;
      }
      void load();
    } catch {
      setError("Network error — the key was not revoked. Please try again.");
    }
  }

  if (!allowed) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-medium">API access is a Pro feature</div>
            <div className="text-sm text-muted-foreground">
              Generate API keys to read clients, metrics and reports programmatically.
              Pro: 100 req/hr · Agency: 1,000 req/hr.
            </div>
          </div>
          <Button asChild size="sm">
            <Link href="/pricing">Upgrade</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-semibold">API Keys</h2>
        <p className="text-sm text-muted-foreground">
          Use keys with <code className="text-xs">Authorization: Bearer ar_...</code>.
          See <Link href="/api-docs" className="text-primary hover:underline">API docs</Link>.
        </p>
      </div>

      {newKey && (
        <div className="rounded-lg border border-green-300 bg-green-50 p-4 text-sm dark:border-green-900 dark:bg-green-950/40">
          <div className="font-medium">Key created — copy it now, it won&apos;t be shown again:</div>
          <div className="mt-2 flex items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded bg-background px-2 py-1 text-xs">
              {newKey}
            </code>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void navigator.clipboard.writeText(newKey)}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={create} className="flex flex-col gap-2 sm:flex-row">
        <Input
          placeholder="Key name (e.g. Production)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="sm:max-w-xs"
        />
        <Button type="submit" disabled={busy || !name.trim()}>
          <KeyRound className="mr-1 h-4 w-4" />
          {busy ? "Creating…" : "Create key"}
        </Button>
      </form>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : keys.length === 0 ? (
        <p className="text-sm text-muted-foreground">No API keys yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <div className="font-medium">{k.name}</div>
                <div className="font-mono text-xs text-muted-foreground">
                  {k.key_prefix}••••••••
                  {k.last_used_at &&
                    ` · last used ${new Date(k.last_used_at).toLocaleDateString()}`}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => void revoke(k.id)} aria-label="Revoke key">
                <Trash2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Badge variant="secondary" className="w-fit">Keys are shown once — store them securely</Badge>
    </div>
  );
}
