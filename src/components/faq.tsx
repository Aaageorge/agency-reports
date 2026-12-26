"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const FAQS = [
  { q: "Can I cancel anytime?", a: "Yes. No contracts, no cancellation fees." },
  { q: "Do you charge per client?", a: "No. Plans include a set number of client slots — Free: 1, Pro: 5, Agency: 20." },
  { q: "Is my data secure?", a: "AES-256 encryption at rest. SOC 2 roadmap. US-based infrastructure." },
  { q: "Do you support Arabic?", a: "Yes. Full bilingual interface (EN/AR) and RTL reports." },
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
