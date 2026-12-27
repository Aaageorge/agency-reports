"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

export function DeleteReportButton({ clientId, clientName }: { clientId: string; clientName: string }) {
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();

  async function handleDelete() {
    if (!confirm(`Delete "${clientName}" and its report? This cannot be undone. The client slot stays consumed against your plan limit — deleting does not free it up.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/clients/${clientId}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        alert(d.error ?? `Failed to delete report (HTTP ${res.status})`);
        return;
      }
      router.refresh();
    } catch {
      alert("Network error — the report was not deleted. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={handleDelete} disabled={deleting}>
      <Trash2 className="mr-1 h-4 w-4" />
      {deleting ? "Deleting..." : "Delete"}
    </Button>
  );
}
