"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export function OnboardingForm() {
  const router = useRouter();
  const [agencyName, setAgencyName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agencyName.trim()) {
      setError("Please enter your agency name");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }

      const name = agencyName.trim();
      const { error: upErr } = await supabase.from("profiles").upsert(
        { id: user.id, agency_name: name, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );

      if (upErr) {
        setError(upErr.message);
        setLoading(false);
        return;
      }

      // Verify the write actually landed — the app layout redirects back
      // here while agency_name is empty, which looks like a "hang".
      const { data: check } = await supabase
        .from("profiles")
        .select("agency_name")
        .eq("id", user.id)
        .maybeSingle();

      if (!check?.agency_name?.trim()) {
        setError("Could not save your agency name — please try again.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong — please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Set up your agency</CardTitle>
          <CardDescription>Tell us about your agency to get started.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="agency">Agency name</Label>
              <Input
                id="agency"
                placeholder="Acme Digital Agency"
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                required
                autoFocus
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Continue"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
