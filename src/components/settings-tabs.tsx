"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { hasAccess, type Plan } from "@/lib/plan-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings, ShieldCheck, Bell, KeyRound, CheckCircle2, MonitorSmartphone, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "general", name: "General", icon: Settings },
  { id: "security", name: "Security", icon: ShieldCheck },
  { id: "notifications", name: "Notifications", icon: Bell },
  { id: "api", name: "API Keys", icon: KeyRound },
] as const;

const NOTIFICATION_PREFS = ["Email reports", "Weekly digest", "Product updates", "Marketing emails"];

export function SettingsTabs({ userPlan }: { userPlan: Plan }) {
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]["id"]>("general");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [prefs, setPrefs] = useState<Record<string, boolean>>({
    "Email reports": true,
    "Weekly digest": true,
    "Product updates": true,
    "Marketing emails": false,
  });
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [devices, setDevices] = useState<
    { id: string; device_info: Record<string, unknown>; ip_address: string | null; last_seen: string }[]
  >([]);
  const [devicesLoaded, setDevicesLoaded] = useState(false);

  const apiAllowed = hasAccess(userPlan, "pro");

  useEffect(() => {
    fetch("/api/auth/devices")
      .then((r) => (r.ok ? r.json() : { devices: [] }))
      .then((d) => setDevices(d.devices ?? []))
      .catch(() => {})
      .finally(() => setDevicesLoaded(true));
  }, []);

  async function removeDevice(id: string) {
    const res = await fetch(`/api/auth/devices?id=${id}`, { method: "DELETE" });
    if (res.ok) setDevices((prev) => prev.filter((d) => d.id !== id));
  }

  function flash(type: "success" | "error", text: string) {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) return flash("error", "Password must be at least 8 characters");
    if (newPassword !== confirmPassword) return flash("error", "Passwords don't match");
    const { error } = await createClient().auth.updateUser({ password: newPassword });
    if (error) return flash("error", error.message);
    setNewPassword("");
    setConfirmPassword("");
    flash("success", "Password updated successfully");
  }

  function savePrefs() {
    try {
      localStorage.setItem("notification-prefs", JSON.stringify(prefs));
      setPrefsSaved(true);
      setTimeout(() => setPrefsSaved(false), 2000);
    } catch {
      flash("error", "Could not save preferences");
    }
  }

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={cn(
            "flex items-center gap-2 rounded-lg p-4 text-sm",
            message.type === "success"
              ? "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300"
              : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
          )}
        >
          <CheckCircle2 className="h-4 w-4" />
          {message.text}
        </div>
      )}

      <div className="flex gap-1 overflow-x-auto border-b">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition",
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <tab.icon className="h-4 w-4" />
            {tab.name}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-6">
          {activeTab === "general" && (
            <div className="space-y-4">
              <h2 className="font-semibold">General settings</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Language</Label>
                  <Select defaultValue="en">
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="ar">العربية</SelectItem>
                      <SelectItem value="fr">Français</SelectItem>
                      <SelectItem value="es">Español</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Timezone</Label>
                  <Select defaultValue="UTC">
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UTC">UTC</SelectItem>
                      <SelectItem value="America/New_York">America/New_York</SelectItem>
                      <SelectItem value="Europe/London">Europe/London</SelectItem>
                      <SelectItem value="Asia/Dubai">Asia/Dubai</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label>Date format</Label>
                  <Select defaultValue="YYYY-MM-DD">
                    <SelectTrigger className="sm:max-w-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                      <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                      <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          {activeTab === "security" && (
            <div className="space-y-4">
              <h2 className="font-semibold">Security settings</h2>
              <form onSubmit={handlePasswordChange} className="max-w-sm space-y-3 rounded-lg border p-4">
                <div className="font-medium">Change password</div>
                <div className="space-y-2">
                  <Label htmlFor="new-password">New password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 8 characters"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm password</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" size="sm">Update password</Button>
              </form>
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <div className="font-medium">Two-factor authentication</div>
                  <div className="text-sm text-muted-foreground">Coming soon</div>
                </div>
                <Badge variant="secondary">Soon</Badge>
              </div>
              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center gap-2 font-medium">
                  <MonitorSmartphone className="h-4 w-4" />
                  Signed-in devices
                </div>
                {!devicesLoaded ? (
                  <p className="text-sm text-muted-foreground">Loading…</p>
                ) : devices.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No devices recorded yet. Your devices appear here after you sign in.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {devices.map((d) => {
                      const info = d.device_info ?? {};
                      const label =
                        (info.platform as string) ||
                        ((info.userAgent as string) ?? "").split(" ")[0] ||
                        "Unknown device";
                      return (
                        <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="min-w-0 text-sm">
                            <div className="truncate font-medium">{label}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {[info.screen, info.timezone, d.ip_address]
                                .filter(Boolean)
                                .join(" · ")}
                              {" · last seen "}
                              {new Date(d.last_seen).toLocaleDateString()}
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeDevice(d.id)}
                            aria-label="Remove device"
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <div className="flex items-center justify-between rounded-lg border border-destructive/40 p-4">
                <div>
                  <div className="font-medium text-destructive">Delete account</div>
                  <div className="text-sm text-muted-foreground">
                    Contact support to permanently delete your account and data.
                  </div>
                </div>
                <Button asChild variant="destructive" size="sm">
                  <a href="mailto:support@agencyreports.app">Contact support</a>
                </Button>
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Notification preferences</h2>
                {prefsSaved && <span className="text-sm text-green-600">Saved</span>}
              </div>
              {NOTIFICATION_PREFS.map((item) => (
                <div key={item} className="flex items-center justify-between rounded-lg border p-4">
                  <span className="font-medium">{item}</span>
                  <Switch
                    checked={prefs[item]}
                    onCheckedChange={(v) => setPrefs((p) => ({ ...p, [item]: v }))}
                  />
                </div>
              ))}
              <div className="flex justify-end">
                <Button size="sm" onClick={savePrefs}>Save preferences</Button>
              </div>
            </div>
          )}

          {activeTab === "api" && (
            <div className="space-y-4">
              <h2 className="font-semibold">API Keys</h2>
              {!apiAllowed ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="font-medium">API access is a Pro feature</div>
                      <div className="text-sm text-muted-foreground">
                        Generate API keys to integrate Agency Reports with your tools.
                      </div>
                    </div>
                    <Button asChild size="sm">
                      <Link href="/pricing">Upgrade to Pro</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <>
                  <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800 dark:border-yellow-900 dark:bg-yellow-950/40 dark:text-yellow-300">
                    API keys let you programmatically read report data. Full API docs are coming soon.
                  </div>
                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <div className="font-medium">API key</div>
                      <div className="font-mono text-sm text-muted-foreground">ar_live_••••••••••••••••</div>
                    </div>
                    <Badge variant="secondary">Coming soon</Badge>
                  </div>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
