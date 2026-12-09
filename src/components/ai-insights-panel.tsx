"use client";

import { useEffect, useState } from "react";
import { hasAccess, type Plan } from "@/lib/plan-access";
import { Sparkles, TrendingUp, AlertTriangle, Lightbulb } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface Insight {
  type: "summary" | "recommendation" | "anomaly" | "forecast";
  title: string;
  description: string;
  impact: "positive" | "negative" | "neutral";
  confidence: number;
}

interface AIInsightsPanelProps {
  userPlan: Plan | string | null | undefined;
  clientId?: string;
}

const IMPACT_STYLES = {
  positive: "border-green-200 bg-green-50 text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200",
  negative: "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200",
  neutral: "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200",
};

const IMPACT_ICONS = {
  positive: TrendingUp,
  negative: AlertTriangle,
  neutral: Lightbulb,
};

export function AIInsightsPanel({ userPlan, clientId }: AIInsightsPanelProps) {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);
  const allowed = hasAccess(userPlan, "pro");

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }

    // Simulated insights — replace with real API call when AI backend is ready
    const mockInsights: Insight[] = [
      {
        type: "summary",
        title: "Strong Growth Detected",
        description: "Traffic increased 23% this month compared to last month.",
        impact: "positive",
        confidence: 95,
      },
      {
        type: "recommendation",
        title: "Optimization Opportunity",
        description: "Mobile traffic shows 40% higher engagement — consider a mobile-first landing page.",
        impact: "positive",
        confidence: 78,
      },
      {
        type: "anomaly",
        title: "Conversion Dip",
        description: "Unusual 15% drop in conversions detected mid-week — check recent campaign changes.",
        impact: "negative",
        confidence: 85,
      },
    ];

    setInsights(mockInsights);
    setLoading(false);
  }, [allowed, clientId]);

  if (!allowed) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="h-8 w-8 text-primary" />
            <div>
              <h3 className="font-semibold">AI Insights</h3>
              <p className="text-sm text-muted-foreground">
                Unlock AI-powered insights and actionable recommendations.
              </p>
            </div>
          </div>
          <Button asChild size="sm">
            <Link href="/pricing">Upgrade to Pro</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-3 w-full animate-pulse rounded bg-muted" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" />
          AI Insights
        </CardTitle>
        <Badge variant="secondary">Pro</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        {insights.map((insight, i) => {
          const Icon = IMPACT_ICONS[insight.impact];
          return (
            <div key={i} className={cn("rounded-lg border p-4", IMPACT_STYLES[insight.impact])}>
              <div className="flex items-start gap-3">
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="flex-1">
                  <h4 className="font-semibold">{insight.title}</h4>
                  <p className="text-sm opacity-90">{insight.description}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/10">
                      <div className="h-full rounded-full bg-current" style={{ width: `${insight.confidence}%` }} />
                    </div>
                    <span className="text-xs font-medium">{insight.confidence}% confidence</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
