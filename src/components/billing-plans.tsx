"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { PAID_PLANS } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { BillingToggle } from "@/components/billing-toggle";
import { cn } from "@/lib/utils";

function fmtMoney(n: number): string {
  return n % 1 === 0 ? String(n) : n.toFixed(2);
}

export function BillingPlans({ currentPlan }: { currentPlan: string | null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [annual, setAnnual] = useState(searchParams.get("interval") === "year");
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleCheckout(planId: string) {
    setLoadingPlan(planId);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planId, interval: annual ? "year" : "month" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? `Checkout failed (HTTP ${res.status})`);
        return;
      }
      if (data.switched) {
        setNotice("Plan updated — prorated charge applied to your next invoice.");
        router.refresh();
        return;
      }
      if (data.unchanged) {
        setNotice("You're already on this plan and billing interval.");
        return;
      }
      if (data.url) window.location.href = data.url;
    } catch {
      setError("Network error — checkout was not started. Please try again.");
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <div>
      <div className="mb-8">
        <BillingToggle annual={annual} onChange={setAnnual} />
        {annual && (
          <p className="mt-3 text-center text-sm text-muted-foreground">
            Annual billing — 20% off. Prices shown are annual totals.
          </p>
        )}
      </div>
      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
      {notice && <p className="mb-4 text-sm text-green-600">{notice}</p>}
      <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
        {PAID_PLANS.map((plan, i) => {
          const isCurrent = currentPlan === plan.id;
          return (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <Card className={cn("flex h-full flex-col", plan.highlighted && "border-primary shadow-lg")}>
                {plan.highlighted && (
                  <div className="rounded-t-xl bg-primary py-1.5 text-center text-xs font-semibold text-primary-foreground">
                    Most popular
                  </div>
                )}
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="pt-2">
                    <span className="text-4xl font-bold">
                      ${annual ? fmtMoney(plan.annualPrice) : fmtMoney(plan.price)}
                    </span>
                    <span className="text-muted-foreground">
                      {annual ? "/year" : "/month"}
                    </span>
                  </div>
                  {annual && (
                    <p className="text-xs text-muted-foreground">
                      ${fmtMoney(plan.price * 12)}/yr value — save $
                      {fmtMoney(plan.price * 12 - plan.annualPrice)}
                    </p>
                  )}
                </CardHeader>
                <CardContent className="flex-1">
                  <ul className="space-y-2">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        {f}
                      </li>
                    ))}
                    {(plan.disabledFeatures ?? []).map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground/60">
                        <X className="mt-0.5 h-4 w-4 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter>
                  <Button
                    className="w-full"
                    variant={plan.highlighted ? "default" : "outline"}
                    disabled={isCurrent || loadingPlan !== null}
                    onClick={() => handleCheckout(plan.id)}
                  >
                    {isCurrent
                      ? "Current plan"
                      : loadingPlan === plan.id
                        ? "Redirecting…"
                        : currentPlan
                          ? "Switch plan"
                          : annual
                            ? "Start annual plan"
                            : "Get started"}
                  </Button>
                </CardFooter>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
