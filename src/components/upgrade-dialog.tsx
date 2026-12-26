"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { PAID_PLANS } from "@/lib/plans";
import { BillingToggle } from "@/components/billing-toggle";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

function fmtMoney(n: number): string {
  return n % 1 === 0 ? String(n) : n.toFixed(2);
}

export function UpgradeDialog({
  open,
  onOpenChange,
  reason,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reason?: string;
}) {
  const router = useRouter();
  const [annual, setAnnual] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCheckout(planId: string) {
    setLoadingPlan(planId);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planId, interval: annual ? "year" : "month" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Checkout failed");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      // Plan switched in place (existing subscriber) — refresh limits and close.
      router.refresh();
      onOpenChange(false);
    } catch {
      setError("Checkout failed. Please try again.");
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upgrade to unlock this</DialogTitle>
          <DialogDescription>
            {reason ?? "Your current plan doesn't include this feature."}
          </DialogDescription>
        </DialogHeader>

        <BillingToggle annual={annual} onChange={setAnnual} />

        <div className="grid gap-3 sm:grid-cols-2">
          {PAID_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "rounded-lg border p-4",
                plan.highlighted && "border-primary"
              )}
            >
              <div className="flex items-baseline justify-between">
                <p className="font-semibold">{plan.name}</p>
                <p className="text-sm">
                  <span className="text-xl font-bold">
                    ${fmtMoney(annual ? plan.annualPrice : plan.price)}
                  </span>
                  <span className="text-muted-foreground">
                    {annual ? "/year" : "/month"}
                  </span>
                </p>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                {plan.features.slice(0, 4).map((f) => (
                  <li key={f} className="flex items-start gap-1.5">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                className="mt-4 w-full"
                variant={plan.highlighted ? "default" : "outline"}
                disabled={loadingPlan !== null}
                onClick={() => handleCheckout(plan.id)}
              >
                {loadingPlan === plan.id
                  ? "Redirecting…"
                  : annual
                    ? `Start ${plan.name} annual`
                    : `Start ${plan.name}`}
              </Button>
            </div>
          ))}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
