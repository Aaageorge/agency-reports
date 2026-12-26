"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RoiCalculator() {
  const [clients, setClients] = useState(5);
  const [revenue, setRevenue] = useState(500);
  const [hours, setHours] = useState(4);

  // Assume $30/hour effective rate for manual reporting work
  const hourlyRate = 30;
  const monthlyCost = clients * hours * hourlyRate;
  const annualCost = monthlyCost * 12;

  // Plan recommendation logic — matches src/lib/plans.ts
  const recommendedPlan =
    clients <= 1 ? "Free" : clients <= 5 ? "Pro ($39.99/mo)" : clients <= 20 ? "Agency ($59.99/mo)" : "Agency ($59.99/mo) + contact us";
  const planPrice = clients <= 1 ? 0 : clients <= 5 ? 39.99 : 59.99;
  const roi = monthlyCost > 0 && planPrice > 0 ? Math.round(((monthlyCost - planPrice) / planPrice) * 100) : 0;
  const paybackDays = planPrice > 0 ? Math.ceil((planPrice / (monthlyCost / 30)) ) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>ROI Calculator</CardTitle>
        <CardDescription>See how much time and money Agency Reports saves you.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="clients">Number of clients</Label>
            <Input
              id="clients"
              type="number"
              min={1}
              value={clients}
              onChange={(e) => setClients(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="revenue">Average revenue per client ($/mo)</Label>
            <Input
              id="revenue"
              type="number"
              min={0}
              value={revenue}
              onChange={(e) => setRevenue(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hours">Hours spent on reports per client / month</Label>
            <Input
              id="hours"
              type="number"
              min={0}
              step={0.5}
              value={hours}
              onChange={(e) => setHours(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
        </div>

        <div className="space-y-4 rounded-lg bg-muted/50 p-4">
          <div>
            <p className="text-sm text-muted-foreground">Manual reporting cost</p>
            <p className="text-2xl font-bold">${monthlyCost.toLocaleString()}/mo</p>
            <p className="text-xs text-muted-foreground">(${annualCost.toLocaleString()}/yr)</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Recommended plan</p>
            <p className="text-2xl font-bold text-primary">{recommendedPlan}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-md border bg-card p-3">
              <p className="text-xs text-muted-foreground">ROI</p>
              <p className="text-lg font-bold">{roi > 0 ? `${roi}%` : "—"}</p>
            </div>
            <div className="rounded-md border bg-card p-3">
              <p className="text-xs text-muted-foreground">Payback period</p>
              <p className="text-lg font-bold">{paybackDays > 0 ? `${paybackDays} days` : "—"}</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Calculated at ${hourlyRate}/hour for manual reporting work.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
