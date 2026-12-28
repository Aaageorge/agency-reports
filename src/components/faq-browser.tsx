"use client";

import { useMemo, useState } from "react";
import { Search, ChevronDown, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface FaqItem {
  category: string;
  question: string;
  answer: string;
}

const FAQS: FaqItem[] = [
  {
    category: "General",
    question: "What is Agency Reports?",
    answer:
      "Agency Reports is a white-label reporting platform designed for marketing agencies. It helps you create, automate, and deliver professional client reports.",
  },
  {
    category: "General",
    question: "Who is this platform for?",
    answer:
      "Agency Reports is built for marketing agencies, freelancers, and consultants who need to deliver professional reports to their clients regularly.",
  },
  {
    category: "Billing",
    question: "Is there a free trial?",
    answer:
      "Every paid plan starts with a 14-day free trial. You can also start on the Free plan with no credit card required.",
  },
  {
    category: "Billing",
    question: "Can I cancel anytime?",
    answer:
      "Yes — cancel from the Stripe Customer Portal in the Billing page. You retain access until the end of your billing period.",
  },
  {
    category: "Billing",
    question: "What payment methods do you accept?",
    answer:
      "We accept all major credit and debit cards through Stripe, plus Apple Pay and Google Pay where available.",
  },
  {
    category: "Billing",
    question: "Do you offer refunds?",
    answer:
      "Yes — your first payment on any paid plan is covered by a 7-day money-back guarantee. Annual plans get pro-rated refunds for unused months within 30 days. See the Refund Policy for details.",
  },
  {
    category: "Getting started",
    question: "How do I add a client?",
    answer:
      "Go to the Dashboard and click \"Add client\", or visit the Clients page. Each client gets its own workspace, branding, integrations, and report link. Your plan limits how many client slots you can use.",
  },
  {
    category: "Getting started",
    question: "How do I connect Meta Ads?",
    answer:
      "Open Dashboard → Connections, choose Meta Ads, and either use Quick Connect with your ad account tokens or the OAuth flow. Once connected, data syncs automatically every day.",
  },
  {
    category: "Getting started",
    question: "When will Google Ads, GA4, and TikTok be available?",
    answer:
      "Google Ads, GA4, and TikTok integrations are planned for Q1 2027. Today the platform supports Meta Ads (Ads Manager, Facebook Pages, Instagram).",
  },
  {
    category: "Features",
    question: "What's the difference between Pro and Agency?",
    answer:
      "Pro ($49/mo): 5 clients, white-label reports, API access (100 req/hr), daily auto-sync, PDF export, email support under 24h. Agency ($79/mo): 20 clients, everything in Pro plus priority support under 4h, advanced templates, and DOCX/PPTX exports.",
  },
  {
    category: "Features",
    question: "How do I invite team members?",
    answer:
      "Go to Settings → Team and enter their email. They'll get an invite and can join as Admin (can manage clients and reports) or Viewer (read-only). Team members are unlimited on every plan, including Free.",
  },
  {
    category: "Features",
    question: "Can I white-label the reports?",
    answer:
      "Yes — Pro and Agency plans include white-label reports with your logo, colors, and branding.",
  },
  {
    category: "Features",
    question: "How many clients can I manage?",
    answer:
      "Free: 1 client (Meta only), Pro: 5 clients, Agency: 20 clients.",
  },
  {
    category: "Features",
    question: "Do you offer API access?",
    answer:
      "API access is available on Pro and Agency plans. Contact support for the current API documentation.",
  },
  {
    category: "Security",
    question: "Is my data secure?",
    answer:
      "Yes — data is encrypted in transit and at rest, isolated per agency with row-level security, and hosted on Supabase infrastructure.",
  },
  {
    category: "Security",
    question: "Do you comply with GDPR?",
    answer:
      "Yes — Agency Reports is GDPR compliant. You can export or delete your data at any time.",
  },
  {
    category: "Support",
    question: "How do I contact support?",
    answer:
      "Email support@agency-reports.app or open Settings → Support to create a ticket in-app. Pro users get a response within 24h; Agency users within 4h.",
  },
];

export function FaqBrowser() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(FAQS.map((f) => f.category)))],
    []
  );

  const filtered = FAQS.filter((f) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q);
    const matchesCategory = selectedCategory === "all" || f.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search FAQs..."
          className="pl-9"
        />
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {categories.map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={selectedCategory === cat ? "default" : "secondary"}
            className="rounded-full"
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </Button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 && (
          <Card>
            <CardContent className="p-10 text-center text-muted-foreground">
              No FAQs match your search.
            </CardContent>
          </Card>
        )}
        {filtered.map((faq) => {
          const idx = FAQS.indexOf(faq);
          const open = openIndex === idx;
          return (
            <Card key={faq.question} className="overflow-hidden">
              <button
                onClick={() => setOpenIndex(open ? null : idx)}
                className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition hover:bg-accent/50"
              >
                <div className="flex items-center gap-3">
                  <Badge variant="secondary">{faq.category}</Badge>
                  <span className="font-semibold">{faq.question}</span>
                </div>
                <ChevronDown
                  className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
                />
              </button>
              {open && (
                <div className="border-t bg-muted/50 px-6 py-4">
                  <p className="text-sm text-muted-foreground">{faq.answer}</p>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Card className="bg-muted/50">
        <CardContent className="p-8 text-center">
          <h3 className="font-semibold">Still have questions?</h3>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">
            We&apos;re here to help. Reach out to our support team.
          </p>
          <Button asChild>
            <a href="mailto:support@agency-reports.app">
              <Mail className="mr-1 h-4 w-4" />
              Contact Support
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
