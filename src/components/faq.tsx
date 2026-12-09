"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const FAQS = [
  { q: "Can I cancel anytime?", a: "Yes — cancel from your billing portal in one click. Your plan stays active until the end of the billing period." },
  { q: "What payment methods do you accept?", a: "All major credit and debit cards via Stripe, plus Apple Pay and Google Pay where available." },
  { q: "Is there a free trial?", a: "Every paid plan starts with a 14-day free trial. No credit card required to start on the Free plan." },
  { q: "Can I upgrade or downgrade?", a: "Yes — upgrades take effect immediately with prorated billing; downgrades apply at the next billing cycle." },
  { q: "What happens to my data if I cancel?", a: "Your data is kept for 30 days. You can export everything as CSV/Excel before or after cancellation." },
  { q: "Do you offer refunds?", a: "We offer a 14-day money-back guarantee on all paid plans if the product isn't right for you." },
  { q: "Is my data secure?", a: "Yes — all data is encrypted in transit and at rest, row-level security isolates every agency's data, and we're SOC 2 compliant." },
  { q: "Can I white-label the reports?", a: "Yes — upload your logo and brand colors on every plan. Custom domains and full white-label are available on Pro and Agency." },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {FAQS.map((faq, i) => {
        const isOpen = open === i;
        return (
          <Card key={i} className="overflow-hidden">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              className="flex w-full items-center justify-between p-4 text-left font-medium"
            >
              {faq.q}
              <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", isOpen && "rotate-180")} />
            </button>
            {isOpen && (
              <CardContent className="pt-0 text-sm text-muted-foreground">{faq.a}</CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}
