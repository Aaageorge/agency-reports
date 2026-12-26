"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PAID_PLANS } from "@/lib/plans";

const FREE_PLAN = {
  name: "Free",
  price: 0,
  tagline: "Free forever — no credit card required",
  cta: "Start free",
  href: "/signup",
  features: [
    "1 client slot",
    "Meta Ads only",
    "Unlimited team members",
    "Basic reports",
    "PDF export",
  ],
  disabledFeatures: [
    "Daily auto-sync",
    "White-label branding",
    "API access",
    "Priority support",
  ],
};

const AGENCY_PERKS = [
  "Monthly strategy call (1h)",
  "Custom template design",
  "Agency Partners program",
  "20% off add-ons",
  "Early access to new features",
];

const ROI_TEXT: Record<string, string> = {
  pro: "Manage 5 clients, save 40 hours/month",
  agency: "Manage 20 clients, save 20+ hours/month",
};

function fmtMoney(n: number): string {
  return n % 1 === 0 ? String(n) : n.toFixed(2);
}

export function PricingCards() {
  const [annual, setAnnual] = useState(false);

  return (
    <div>
      {/* Toggle */}
      <div className="mb-10 flex items-center justify-center gap-4">
        <span className={cn("text-sm", !annual ? "font-semibold" : "text-muted-foreground")}>Monthly</span>
        <button
          type="button"
          onClick={() => setAnnual(!annual)}
          className={cn(
            "relative h-7 w-12 rounded-full transition-colors",
            annual ? "bg-primary" : "bg-muted"
          )}
          aria-label="Toggle annual billing"
        >
          <span
            className={cn(
              "absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform",
              annual ? "translate-x-6" : "translate-x-1"
            )}
          />
        </button>
        <span className={cn("text-sm", annual ? "font-semibold" : "text-muted-foreground")}>
          Annual
          <Badge variant="secondary" className="ml-2">Save 20%</Badge>
        </span>
      </div>

      {annual && (
        <p className="mb-6 text-center text-sm text-muted-foreground">
          Annual billing — 20% off. Prices shown are annual totals.
        </p>
      )}

      <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
        {/* Free */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="flex h-full flex-col">
            <CardHeader>
              <CardTitle>{FREE_PLAN.name}</CardTitle>
              <CardDescription>{FREE_PLAN.tagline}</CardDescription>
              <div className="pt-2">
                <span className="text-4xl font-bold">$0</span>
                <span className="text-muted-foreground">/month</span>
              </div>
            </CardHeader>
            <CardContent className="flex-1">
              <ul className="space-y-2">
                {FREE_PLAN.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {f}
                  </li>
                ))}
                {FREE_PLAN.disabledFeatures.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground/60">
                    <X className="mt-0.5 h-4 w-4 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Button variant="outline" className="w-full" asChild>
                <Link href={FREE_PLAN.href}>{FREE_PLAN.cta}</Link>
              </Button>
            </CardFooter>
          </Card>
        </motion.div>

        {/* Paid */}
        {PAID_PLANS.map((plan, i) => {
          const yearly = plan.annualPrice;
          return (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.06 * (i + 1) }}
            >
              <Card
                className={cn(
                  "relative flex h-full flex-col",
                  plan.highlighted && "border-primary shadow-xl"
                )}
              >
                {plan.highlighted && (
                  <Badge className="absolute -top-3 left-1/2 -translate-x-1/2">
                    Most Popular
                  </Badge>
                )}
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="pt-2">
                    <span className="text-4xl font-bold">
                      ${annual ? fmtMoney(yearly) : fmtMoney(plan.price)}
                    </span>
                    <span className="text-muted-foreground">
                      {annual ? "/year" : "/month"}
                    </span>
                  </div>
                  {annual && (
                    <p className="text-xs text-muted-foreground">
                      ${fmtMoney(plan.price * 12)}/yr value — save $
                      {fmtMoney(plan.price * 12 - yearly)}
                    </p>
                  )}
                </CardHeader>
                <CardContent className="flex-1 space-y-4">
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
                    {plan.id === "agency" && (
                      <li className="pt-2 text-xs font-semibold uppercase tracking-wide text-amber-600">
                        Agency Perks
                      </li>
                    )}
                    {plan.id === "agency" &&
                      AGENCY_PERKS.map((b) => (
                        <li key={b} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                          {b}
                        </li>
                      ))}
                  </ul>
                  {ROI_TEXT[plan.id] && (
                    <p className="rounded-md bg-primary/5 p-2 text-xs font-medium text-primary">
                      {ROI_TEXT[plan.id]}
                    </p>
                  )}
                </CardContent>
                <CardFooter>
                  <Button
                    className="w-full"
                    variant={plan.highlighted ? "default" : "outline"}
                    size={plan.highlighted ? "lg" : "default"}
                    asChild
                  >
                    {annual ? (
                      <a href="mailto:hello@agencyreports.com?subject=Annual plan interest">Contact sales</a>
                    ) : (
                      <Link href={`/billing?plan=${plan.id}`}>Start 14-day free trial</Link>
                    )}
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
