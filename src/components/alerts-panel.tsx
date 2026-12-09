"use client";

import { useState } from "react";
import { hasAccess, type Plan } from "@/lib/plan-access";
import { Bell, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface Alert {
  id: string;
  type: "traffic_drop" | "conversion_anomaly" | "milestone" | "performance";
  title: string;
  message: string;
  severity: "low" | "medium" | "high" | "critical";
  isRead: boolean;
  createdAt: string;
}

interface AlertsPanelProps {
  userPlan: Plan | string | null | undefined;
}

const SEVERITY_STYLES: Record<Alert["severity"], string> = {
  low: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  medium: "bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300",
  high: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  critical: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
};

export function AlertsPanel({ userPlan }: AlertsPanelProps) {
  const [alerts, setAlerts] = useState<Alert[]>([
    {
      id: "1",
      type: "traffic_drop",
      title: "Traffic Drop Alert",
      message: "Client A traffic dropped 25% in the last 24 hours.",
      severity: "high",
      isRead: false,
      createdAt: "2 hours ago",
    },
    {
      id: "2",
      type: "milestone",
      title: "Goal Achieved!",
      message: "Client B reached 10,000 monthly visitors.",
      severity: "low",
      isRead: false,
      createdAt: "5 hours ago",
    },
  ]);

  const allowed = hasAccess(userPlan, "pro");

  if (!allowed) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Bell className="h-8 w-8 text-primary" />
            <div>
              <h3 className="font-semibold">Smart Alerts</h3>
              <p className="text-sm text-muted-foreground">
                Get notified on traffic drops, anomalies, and milestones.
              </p>
            </div>
          </div>
          <Button asChild size="sm">
            <Link href="/pricing">Upgrade to Pro</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const unreadCount = alerts.filter((a) => !a.isRead).length;

  const markAsRead = (id: string) => {
    setAlerts(alerts.map((a) => (a.id === id ? { ...a, isRead: true } : a)));
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="h-4 w-4 text-primary" />
          Smart Alerts
          {unreadCount > 0 && (
            <Badge variant="destructive" className="ml-1">
              {unreadCount} new
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className={cn(
              "rounded-lg border p-4 transition",
              alert.isRead
                ? "border-border bg-muted/50"
                : "border-border bg-card"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <h4 className="font-semibold">{alert.title}</h4>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs", SEVERITY_STYLES[alert.severity])}>
                    {alert.severity}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">{alert.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">{alert.createdAt}</p>
              </div>
              {!alert.isRead && (
                <button
                  onClick={() => markAsRead(alert.id)}
                  className="flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <Check className="h-3 w-3" />
                  Mark as read
                </button>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
