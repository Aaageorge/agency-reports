"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

export function DeleteReportButton({ clientId, clientName }: { clientId: string; clientName: string }) {
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();

  async function handleDelete() {
    if (!confirm(`Delete "${clientName}" and its report? This cannot be undone.`)) return;
    setDeleting(true);
    const supabase = createClient();
    const { error } = await supabase.from("clients").delete().eq("id", clientId);
    setDeleting(false);
    if (error) {
      alert("Failed to delete report");
      return;
    }
    router.refresh();
  }

  return (
    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={handleDelete} disabled={deleting}>
      <Trash2 className="mr-1 h-4 w-4" />
      {deleting ? "Deleting..." : "Delete"}
    </Button>
  );
}
