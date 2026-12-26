"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, X, Rocket, Users, Plug, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const DISMISS_KEY = "onboarding-checklist-dismissed";

interface Props {
  hasClient: boolean;
  hasIntegration: boolean;
  hasReport: boolean;
}

export function OnboardingChecklist({ hasClient, hasIntegration, hasReport }: Props) {
  const [dismissed, setDismissed] = useState(true); // hidden until mounted

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  const steps = [
    {
      label: "Add your first client",
      desc: "Create a workspace for a brand you manage.",
      done: hasClient,
      href: "/clients",
      cta: "Add client",
      icon: Users,
    },
    {
      label: "Connect Meta Ads",
      desc: "Link an ad account to pull live performance data.",
      done: hasIntegration,
      href: "/dashboard/connections",
      cta: "Connect Meta",
      icon: Plug,
    },
    {
      label: "View your first report",
      desc: "Publish a report and share the link with your client.",
      done: hasReport,
      href: "/reports",
      cta: "Open reports",
      icon: FileText,
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;

  useEffect(() => {
    if (allDone) {
      try {
        localStorage.setItem(DISMISS_KEY, "1");
      } catch {}
    }
  }, [allDone]);

  if (dismissed || allDone) return null;

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  }

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/10 to-transparent">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/15 p-2.5">
              <Rocket className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold">Welcome to Agency Reports!</h2>
              <p className="text-sm text-muted-foreground">
                {doneCount} of {steps.length} setup steps complete
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={dismiss} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* progress bar */}
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${(doneCount / steps.length) * 100}%` }}
          />
        </div>

        <ul className="mt-4 space-y-2">
          {steps.map((step) => (
            <li
              key={step.label}
              className={cn(
                "flex items-center gap-3 rounded-lg border bg-background/60 p-3",
                step.done && "opacity-70"
              )}
            >
              {step.done ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" />
              ) : (
                <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />
              )}
              <step.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className={cn("text-sm font-medium", step.done && "line-through")}>
                  {step.label}
                </div>
                <div className="truncate text-xs text-muted-foreground">{step.desc}</div>
              </div>
              {!step.done && (
                <Button asChild size="sm" variant="outline">
                  <Link href={step.href}>{step.cta}</Link>
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
