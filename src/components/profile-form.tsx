"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ProfileForm({ email, agencyName }: { email: string; agencyName: string }) {
  const [name, setName] = useState(agencyName);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from("profiles")
      .update({ agency_name: name })
      .eq("id", user.id);

    setStatus(error ? "error" : "saved");
    setTimeout(() => setStatus("idle"), 2500);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Agency details</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={email} disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="agency">Agency name</Label>
            <Input
              id="agency"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your agency name"
            />
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={status === "saving"}>
              {status === "saving" ? "Saving..." : "Save changes"}
            </Button>
            {status === "saved" && <span className="text-sm text-green-600">Saved</span>}
            {status === "error" && <span className="text-sm text-destructive">Failed to save</span>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
