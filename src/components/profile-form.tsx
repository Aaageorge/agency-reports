"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface ProfileFormProps {
  email: string;
  agencyName: string;
}

export function ProfileForm({ email, agencyName }: ProfileFormProps) {
  const [formData, setFormData] = useState({
    fullName: "",
    companyName: agencyName,
    phone: "",
    website: "",
    bio: "",
  });
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function loadMetadata() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const meta = user?.user_metadata ?? {};
      setFormData((prev) => ({
        ...prev,
        fullName: meta.full_name ?? "",
        companyName: meta.company_name ?? agencyName,
        phone: meta.phone ?? "",
        website: meta.website ?? "",
        bio: meta.bio ?? "",
      }));
    }
    loadMetadata();
  }, [agencyName]);

  function set(field: keyof typeof formData) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFormData((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    setErrorMsg("");
    const supabase = createClient();

    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: formData.fullName,
        company_name: formData.companyName,
        phone: formData.phone,
        website: formData.website,
        bio: formData.bio,
      },
    });

    if (error) {
      setStatus("error");
      setErrorMsg(error.message);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("profiles")
        .update({ agency_name: formData.companyName })
        .eq("id", user.id);
    }

    setStatus("saved");
    setTimeout(() => setStatus("idle"), 2500);
  }

  const displayName = formData.fullName || email.split("@")[0];

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <Card>
        <CardContent className="flex items-center gap-4 p-6">
          <Avatar className="h-16 w-16">
            <AvatarFallback className="bg-primary/10 text-xl font-bold text-primary">
              {displayName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="truncate text-lg font-semibold">{displayName}</div>
            <div className="truncate text-sm text-muted-foreground">{email}</div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profile details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input id="fullName" value={formData.fullName} onChange={set("fullName")} placeholder="John Doe" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="companyName">Company name</Label>
            <Input id="companyName" value={formData.companyName} onChange={set("companyName")} placeholder="Acme Agency" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" type="tel" value={formData.phone} onChange={set("phone")} placeholder="+1 (555) 123-4567" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="website">Website</Label>
            <Input id="website" type="url" value={formData.website} onChange={set("website")} placeholder="https://youragency.com" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea id="bio" rows={4} value={formData.bio} onChange={set("bio")} placeholder="Tell us about your agency..." />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={status === "saving"}>
          {status === "saving" ? "Saving..." : "Save changes"}
        </Button>
        {status === "saved" && <span className="text-sm text-green-600">Profile updated</span>}
        {status === "error" && <span className="text-sm text-destructive">{errorMsg || "Failed to save"}</span>}
      </div>
    </form>
  );
}
