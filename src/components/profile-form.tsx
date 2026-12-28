"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Camera } from "lucide-react";

interface ProfileFormProps {
  email: string;
  agencyName: string;
  avatarUrl?: string | null;
}

export function ProfileForm({ email, agencyName, avatarUrl: initialAvatar }: ProfileFormProps) {
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatar ?? null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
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
      // Empty string in metadata must NOT shadow the saved agency_name —
      // otherwise the field renders blank and the next save wipes it.
      const metaCompany = typeof meta.company_name === "string" ? meta.company_name.trim() : "";
      setFormData((prev) => ({
        ...prev,
        fullName: meta.full_name ?? "",
        companyName: metaCompany || agencyName,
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

    try {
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

    // profiles writes go through /api/profile (service role) — the table's
    // RLS policies had an infinite-recursion bug that 500'd client writes.
    // Blank company name = "unchanged" → skip the call entirely.
    const agencyNameValue = formData.companyName.trim();
    if (agencyNameValue) {
      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agency_name: agencyNameValue }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setStatus("error");
          setErrorMsg(data.error ?? `Failed to save profile (${res.status})`);
          return;
        }
      } catch {
        setStatus("error");
        setErrorMsg("Network error — profile was not saved. Please try again.");
        return;
      }
    }

      setStatus("saved");
      router.refresh(); // re-render layout so the agency-name banner clears
      setTimeout(() => setStatus("idle"), 2500);
    } catch {
      setStatus("error");
      setErrorMsg("Network error — profile was not saved. Please try again.");
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    setAvatarError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setAvatarBusy(false);
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${user.id}/avatar.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) {
      setAvatarError(upErr.message);
      setAvatarBusy(false);
      return;
    }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avatar_url: data.publicUrl }),
    });
    if (!res.ok) {
      setAvatarError("Avatar uploaded but profile update failed — try again.");
      setAvatarBusy(false);
      return;
    }
    const url = `${data.publicUrl}?t=${Date.now()}`; // bust cache after replace
    setAvatarUrl(url);
    setAvatarBusy(false);
    router.refresh();
    e.target.value = "";
  }

  const displayName = formData.fullName || email.split("@")[0];

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <Card>
        <CardContent className="flex items-center gap-4 p-6">
          <div className="relative shrink-0">
            <Avatar className="h-16 w-16">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <AvatarFallback className="bg-primary/10 text-xl font-bold text-primary">
                  {displayName.charAt(0).toUpperCase()}
                </AvatarFallback>
              )}
            </Avatar>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={avatarBusy}
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm transition-colors hover:text-primary disabled:opacity-50"
              title="Change photo"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>
          <div className="min-w-0">
            <div className="truncate text-lg font-semibold">{displayName}</div>
            <div className="truncate text-sm text-muted-foreground">{email}</div>
            {avatarBusy && <div className="text-xs text-muted-foreground">Uploading…</div>}
            {avatarError && <div className="text-xs text-destructive">{avatarError}</div>}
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
