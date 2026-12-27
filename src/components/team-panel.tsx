"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, UserPlus } from "lucide-react";

interface Member {
  id: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
  joined_at: string | null;
}

interface TeamContext {
  agencyId: string;
  role: "owner" | "admin" | "viewer";
  isOwner: boolean;
}

export function TeamPanel() {
  const [members, setMembers] = useState<Member[]>([]);
  const [ctx, setCtx] = useState<TeamContext | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "viewer">("viewer");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/team");
      if (res.ok) {
        const d = await res.json();
        setMembers(d.members ?? []);
        setCtx(d.context ?? null);
      } else {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? `Failed to load team (HTTP ${res.status})`);
      }
    } catch {
      setError("Could not reach the server — check your connection and retry.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitInvite() {
    if (!email.trim()) {
      setError("Enter a teammate's email address");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), role }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error ?? `Invite failed (HTTP ${res.status})`);
        return;
      }
      setNotice(`Invite sent to ${email.trim()}. They'll join automatically when they sign in with that email.`);
      setEmail("");
      void load();
    } catch {
      setError("Network error — the invite was not sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function invite(e: React.FormEvent) {
    e.preventDefault();
    void submitInvite();
  }

  async function patch(id: string, action: string, newRole?: string) {
    try {
      const res = await fetch("/api/team", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, role: newRole }),
      });
      if (res.ok) void load();
      else {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? `Action failed (HTTP ${res.status})`);
      }
    } catch {
      setError("Network error — please try again.");
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading team…</p>;

  // The API always returns a context for signed-in users. If it's missing
  // the response was malformed — show a retry instead of a blank panel.
  if (!ctx) {
    return (
      <div className="space-y-3 rounded-lg border p-4 text-sm">
        <p className="text-muted-foreground">
          {error ?? "Team data didn't load correctly."}
        </p>
        <Button variant="outline" size="sm" onClick={() => { setLoading(true); setError(null); void load(); }}>
          Retry
        </Button>
      </div>
    );
  }

  const active = members.filter((m) => m.status !== "removed");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-semibold">Team members</h2>
        <p className="text-sm text-muted-foreground">
          Unlimited members on every plan. Admins can manage clients and reports;
          viewers have read-only access.
        </p>
      </div>

      {ctx && !ctx.isOwner && (
        <div className="rounded-lg border p-4 text-sm">
          You joined this workspace as <Badge variant="secondary">{ctx.role}</Badge>.
          Member management is restricted to the account owner.
        </div>
      )}

      {ctx?.isOwner && (
        <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="text"
            inputMode="email"
            autoComplete="email"
            placeholder="teammate@agency.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="sm:max-w-xs"
          />
          <Select value={role} onValueChange={(v) => setRole(v as "admin" | "viewer")}>
            <SelectTrigger className="sm:w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="viewer">Viewer</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
          <Button type="button" onClick={() => void submitInvite()} disabled={busy}>
            <UserPlus className="mr-1 h-4 w-4" />
            {busy ? "Inviting…" : "Invite"}
          </Button>
        </form>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm text-green-600">{notice}</p>}

      <ul className="divide-y rounded-lg border">
        {active.length === 0 && (
          <li className="p-4 text-sm text-muted-foreground">No team members yet.</li>
        )}
        {active.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="truncate font-medium">{m.email}</div>
              <div className="text-xs text-muted-foreground">
                {m.status === "active"
                  ? `Active${m.joined_at ? ` since ${new Date(m.joined_at).toLocaleDateString()}` : ""}`
                  : "Invite pending"}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {ctx?.isOwner ? (
                <>
                  <Select
                    value={m.role}
                    onValueChange={(v) => void patch(m.id, "set_role", v)}
                  >
                    <SelectTrigger className="h-8 w-28 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="viewer">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void patch(m.id, "remove")}
                    aria-label="Remove member"
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </>
              ) : (
                <Badge variant="secondary">{m.role}</Badge>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
