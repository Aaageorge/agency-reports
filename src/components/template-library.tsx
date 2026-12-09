"use client";

import { useState } from "react";
import { hasAccess, type Plan } from "@/lib/plan-access";
import {
  BarChart3,
  Search,
  Share2,
  DollarSign,
  LayoutDashboard,
  Target,
  FileText,
  ShoppingCart,
  GitMerge,
  Palette,
  Lock,
  LayoutTemplate,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface Template {
  id: string;
  name: string;
  category: string;
  requiredPlan: Plan;
  description: string;
  icon: LucideIcon;
}

const TEMPLATES: Template[] = [
  { id: "1", name: "Basic Monthly Report", category: "Executive", requiredPlan: "free", description: "Simple monthly overview", icon: BarChart3 },
  { id: "2", name: "SEO Performance", category: "SEO", requiredPlan: "starter", description: "Complete SEO analysis", icon: Search },
  { id: "3", name: "Social Media Analytics", category: "Social", requiredPlan: "starter", description: "All social platforms", icon: Share2 },
  { id: "4", name: "PPC Campaign Report", category: "PPC", requiredPlan: "starter", description: "Ad performance metrics", icon: DollarSign },
  { id: "5", name: "Executive Dashboard", category: "Executive", requiredPlan: "starter", description: "High-level overview", icon: LayoutDashboard },
  { id: "6", name: "Competitor Analysis", category: "SEO", requiredPlan: "pro", description: "Track competitors", icon: Target },
  { id: "7", name: "Content Marketing", category: "Content", requiredPlan: "pro", description: "Content performance", icon: FileText },
  { id: "8", name: "E-commerce Report", category: "E-commerce", requiredPlan: "pro", description: "Sales & conversions", icon: ShoppingCart },
  { id: "9", name: "Multi-Channel Attribution", category: "Advanced", requiredPlan: "pro", description: "Cross-channel insights", icon: GitMerge },
  { id: "10", name: "Custom White-Label", category: "Custom", requiredPlan: "agency", description: "Fully branded template", icon: Palette },
];

interface TemplateLibraryProps {
  userPlan: Plan | string | null | undefined;
}

export function TemplateLibrary({ userPlan }: TemplateLibraryProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const categories = ["all", ...Array.from(new Set(TEMPLATES.map((t) => t.category)))];
  const filtered = selectedCategory === "all" ? TEMPLATES : TEMPLATES.filter((t) => t.category === selectedCategory);
  const availableCount = TEMPLATES.filter((t) => hasAccess(userPlan, t.requiredPlan)).length;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <LayoutTemplate className="h-4 w-4 text-primary" />
          Template Library
        </CardTitle>
        <span className="text-sm text-muted-foreground">{availableCount} available</span>
      </CardHeader>
      <CardContent>
        <div className="mb-6 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Button
              key={cat}
              size="sm"
              variant={selectedCategory === cat ? "default" : "secondary"}
              className="rounded-full"
              onClick={() => setSelectedCategory(cat)}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((template) => {
            const Icon = template.icon;
            const isLocked = !hasAccess(userPlan, template.requiredPlan);
            return (
              <div
                key={template.id}
                className={cn(
                  "relative rounded-lg border p-4 transition",
                  isLocked
                    ? "border-border bg-muted/50 opacity-60"
                    : "border-border bg-card hover:border-primary/40 hover:shadow-md"
                )}
              >
                {isLocked && (
                  <Lock className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
                )}
                <Icon className="mb-2 h-8 w-8 text-primary" />
                <h4 className="font-semibold">{template.name}</h4>
                <p className="mb-2 text-sm text-muted-foreground">{template.description}</p>
                <div className="flex items-center justify-between">
                  <Badge variant="secondary">{template.category}</Badge>
                  {isLocked ? (
                    <Link href="/pricing" className="text-xs font-medium capitalize text-primary hover:underline">
                      Upgrade to {template.requiredPlan}
                    </Link>
                  ) : (
                    <Button size="sm" variant="outline" className="h-7 text-xs">
                      Use Template
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
