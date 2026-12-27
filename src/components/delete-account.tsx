"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function DeleteAccountSection({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function handleDelete() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirmText }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? `Deletion failed (HTTP ${res.status})`);
        return;
      }
      if (data.deleted) {
        setDone("Your account has been permanently deleted.");
        setTimeout(onDeleted, 1500);
        return;
      }
      // Email confirmation path — account deletes when the link is clicked.
      setDone(`Confirmation email sent to ${data.email}. Click the link within 24 hours to finish deletion.`);
      setConfirmText("");
    } catch {
      setError("Network error — deletion was not started. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center justify-between rounded-lg border border-destructive/40 p-4">
      <div>
        <div className="font-medium text-destructive">Delete account</div>
        <div className="text-sm text-muted-foreground">
          Permanently delete your account, clients, reports, and billing.
        </div>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="destructive" size="sm">Delete account</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              This permanently deletes your account, all clients, integrations, reports, and
              team data, and cancels any active subscription. This cannot be undone.
              {done && <span className="mt-2 block font-medium text-foreground">{done}</span>}
            </DialogDescription>
          </DialogHeader>
          {!done && (
            <div className="space-y-3">
              <p className="text-sm">
                Type <span className="font-mono font-semibold">DELETE</span> to confirm:
              </p>
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          )}
          <DialogFooter>
            {!done ? (
              <Button
                variant="destructive"
                disabled={confirmText !== "DELETE" || loading}
                onClick={handleDelete}
              >
                {loading ? "Processing…" : "Delete permanently"}
              </Button>
            ) : (
              <Button onClick={() => { setOpen(false); setDone(null); setConfirmText(""); }}>
                Close
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
