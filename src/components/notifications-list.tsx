"use client";

import { useState } from "react";
import { Bell, Check, CheckCheck, Info, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  isRead: boolean;
  createdAt: string;
}

const MOCK: Notification[] = [
  {
    id: "1",
    title: "Welcome to Agency Reports!",
    message: "Thanks for joining. Start by adding your first client.",
    type: "success",
    isRead: false,
    createdAt: "2 hours ago",
  },
  {
    id: "2",
    title: "New feature available",
    message: "AI Insights are now available for Pro users.",
    type: "info",
    isRead: false,
    createdAt: "1 day ago",
  },
  {
    id: "3",
    title: "Your trial ends soon",
    message: "Your 14-day trial ends in 3 days. Upgrade to keep access.",
    type: "warning",
    isRead: false,
    createdAt: "2 days ago",
  },
  {
    id: "4",
    title: "Report generated successfully",
    message: "Your monthly report for a client is ready to view.",
    type: "success",
    isRead: true,
    createdAt: "3 days ago",
  },
];

const TYPE_STYLES: Record<Notification["type"], { icon: typeof Info; className: string }> = {
  info: { icon: Info, className: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
  success: { icon: CheckCircle2, className: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300" },
  warning: { icon: AlertTriangle, className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-300" },
  error: { icon: XCircle, className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
};

export function NotificationsList() {
  const [notifications, setNotifications] = useState(MOCK);

  const markAsRead = (id: string) =>
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));

  const markAllAsRead = () =>
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {unreadCount > 0 ? `You have ${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}` : "All caught up!"}
        </p>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllAsRead}>
            <CheckCheck className="mr-1 h-4 w-4" />
            Mark all as read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Bell className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold">No notifications yet</h3>
            <p className="text-sm text-muted-foreground">We&apos;ll notify you when something important happens.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const { icon: Icon, className } = TYPE_STYLES[n.type];
            return (
              <Card
                key={n.id}
                className={cn("transition", n.isRead && "opacity-60")}
              >
                <CardContent className="flex items-start gap-4 p-5">
                  <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", className)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <h3 className="font-semibold">{n.title}</h3>
                      <span className="shrink-0 text-xs text-muted-foreground">{n.createdAt}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <Button variant="ghost" size="sm" className="shrink-0 text-xs" onClick={() => markAsRead(n.id)}>
                      <Check className="mr-1 h-3 w-3" />
                      Mark as read
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
