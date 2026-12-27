"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LifeBuoy } from "lucide-react";

export function SupportPanel({ plan }: { plan: string }) {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [sla, setSla] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setTicket(null);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error ?? `Failed to submit (HTTP ${res.status})`);
        return;
      }
      setTicket(d.ticket_ref);
      setSla(d.sla);
      setSubject("");
      setMessage("");
    } catch {
      setError("Network error — the ticket was not sent. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          <LifeBuoy className="h-4 w-4" /> Contact support
        </h2>
        <p className="text-sm text-muted-foreground">
          {plan === "agency"
            ? "Agency plan — priority support, response within 4 hours."
            : plan === "pro"
              ? "Pro plan — email support, response within 24 hours."
              : "Free plan — best-effort support."}
        </p>
      </div>

      {ticket ? (
        <div className="rounded-lg border border-green-300 bg-green-50 p-4 text-sm dark:border-green-900 dark:bg-green-950/40">
          Ticket <span className="font-mono font-semibold">{ticket}</span> created.
          {sla && ` Expected response: ${sla}.`} We&apos;ll reply to your account email.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="support-subject">Subject</Label>
            <Input
              id="support-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Billing question, bug report, feature request…"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="support-message">Message</Label>
            <Textarea
              id="support-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe the issue or question…"
              rows={6}
              required
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={loading}>
            {loading ? "Sending…" : "Send to support"}
          </Button>
        </form>
      )}
    </div>
  );
}
