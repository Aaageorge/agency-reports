"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ManageSubscriptionButton({ label }: { label?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openPortal() {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/billing/portal", { method: "POST" });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Could not open billing portal");
      return;
    }
    window.location.href = data.url;
  }

  return (
    <div className="space-y-1">
      <Button variant="outline" onClick={openPortal} disabled={loading}>
        <ExternalLink className="h-4 w-4" />
        {loading ? "Opening…" : (label ?? "Manage subscription")}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
