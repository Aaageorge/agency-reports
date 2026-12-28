"use client";

import { useMemo, useState } from "react";
import { Search, BookOpen, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface HelpArticle {
  id: string;
  category: string;
  title: string;
  content: string;
}

const ARTICLES: HelpArticle[] = [
  {
    id: "1",
    category: "Getting Started",
    title: "How to add your first client",
    content:
      "Go to the Dashboard, click \"Add client\", fill in the details, and save. You can then import data (CSV/Excel) and publish a report for this client.",
  },
  {
    id: "2",
    category: "Getting Started",
    title: "Understanding your dashboard",
    content:
      "The dashboard shows your active clients, plan usage, AI insights, smart alerts, and available report templates.",
  },
  {
    id: "3",
    category: "Billing",
    title: "How to upgrade my plan",
    content:
      "Go to Billing, choose a plan, and click upgrade. You'll be redirected to Stripe Checkout to complete payment.",
  },
  {
    id: "4",
    category: "Billing",
    title: "How to cancel my subscription",
    content:
      "Go to Billing and click \"Manage subscription\" to open the Stripe Customer Portal, where you can cancel or update payment details.",
  },
  {
    id: "5",
    category: "Features",
    title: "What are AI Insights?",
    content:
      "AI Insights analyze your client data and provide actionable recommendations. Available on Pro and Agency plans.",
  },
  {
    id: "6",
    category: "Features",
    title: "How do smart alerts work?",
    content:
      "Smart alerts notify you about traffic drops, anomalies, and milestones across your clients. Available on Pro and Agency plans.",
  },
  {
    id: "7",
    category: "Account",
    title: "How to update my profile",
    content:
      "Go to Profile and update your name, company, phone, website, or bio. Changes save to your account instantly.",
  },
  {
    id: "8",
    category: "Account",
    title: "How is my data secured?",
    content:
      "All data is encrypted in transit and at rest. Row-level security isolates each agency's data, and client reports are only visible via their published link.",
  },
];

export function HelpCenter() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(ARTICLES.map((a) => a.category)))],
    []
  );

  const filtered = ARTICLES.filter((a) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q || a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q);
    const matchesCategory = selectedCategory === "all" || a.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search help articles..."
          className="pl-9"
        />
      </div>

      <div className="flex flex-wrap gap-2">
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

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <BookOpen className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold">No articles found</h3>
            <p className="text-sm text-muted-foreground">Try a different search term or category.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((article) => (
            <Card key={article.id} className="transition hover:shadow-md">
              <CardContent className="flex items-start gap-4 p-6">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <BookOpen className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <Badge variant="secondary" className="mb-1">
                    {article.category}
                  </Badge>
                  <h3 className="font-semibold">{article.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{article.content}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="border-primary/30 bg-gradient-to-r from-primary/10 to-primary/5">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-3">
            <Mail className="h-6 w-6 text-primary" />
            <div>
              <div className="font-semibold">Still need help?</div>
              <div className="text-sm text-muted-foreground">
                Our support team is here to assist you.
              </div>
            </div>
          </div>
          <Button asChild>
            <a href="mailto:support@agency-reports.app">Contact support</a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
