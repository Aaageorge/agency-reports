import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ShieldCheck, Clock, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PricingCards } from "@/components/pricing-cards";
import { RoiCalculator } from "@/components/roi-calculator";
import { Faq } from "@/components/faq";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Simple pricing for white-label client reporting. Free plan available.",
};

const TESTIMONIALS = [
  {
    quote: "We cut client reporting from 2 days to 2 hours. Clients think we hired a whole analytics team.",
    name: "Sarah Mitchell",
    company: "GrowthLab Agency",
    initials: "SM",
  },
  {
    quote: "The white-label reports made us look enterprise-level from day one. Worth every cent.",
    name: "Omar Haddad",
    company: "Pixel & Co",
    initials: "OH",
  },
  {
    quote: "Scaled from 3 to 25 clients without hiring a single analyst. ROI was obvious in month one.",
    name: "Jessica Tran",
    company: "Nova Digital",
    initials: "JT",
  },
];

const COMPARISON: { feature: string; free: string; pro: string; agency: string }[] = [
  { feature: "Clients", free: "1", pro: "Up to 5", agency: "Up to 20" },
  { feature: "Platforms", free: "Meta only", pro: "Meta today — Google, GA4 & TikTok coming Q1 2027", agency: "Meta today — Google, GA4 & TikTok coming Q1 2027" },
  { feature: "Data sync", free: "Manual", pro: "Daily auto-sync (Meta)", agency: "Daily auto-sync (Meta)" },
  { feature: "Reports", free: "Basic", pro: "Professional", agency: "Professional + AI insights" },
  { feature: "White-label PDFs", free: "—", pro: "✓", agency: "✓" },
  { feature: "Live dashboard sharing", free: "✓", pro: "✓", agency: "✓" },
  { feature: "PDF export", free: "✓", pro: "✓", agency: "✓" },
  { feature: "Word & PowerPoint export", free: "—", pro: "—", agency: "✓" },
  { feature: "Templates", free: "Basic", pro: "Basic", agency: "Advanced" },
  { feature: "Team members", free: "Unlimited", pro: "Unlimited", agency: "Unlimited" },
  { feature: "API access", free: "—", pro: "100 req/hr", agency: "1,000 req/hr" },
  { feature: "Support", free: "Community", pro: "Email (< 24h)", agency: "Priority (< 4h response)" },
];

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Hero */}
      <section className="border-b bg-muted/30 px-4 py-20 text-center">
        <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          Simple pricing. No per-client fees. No surprises.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
          Start free with 1 client. Upgrade when your agency is ready to scale.
        </p>
        <div className="mt-8 flex flex-col items-center gap-2">
          <Button size="lg" asChild>
            <Link href="/signup">Start free</Link>
          </Button>
          <p className="text-sm text-muted-foreground">Free forever plan • No credit card required</p>
        </div>
      </section>

      {/* Pricing cards + toggle */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16">
        <PricingCards />
      </section>

      {/* Comparison table */}
      <section className="border-t bg-muted/20 px-4 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-8 text-center text-2xl font-bold">Compare plans in detail</h2>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-medium">Feature</th>
                  <th className="px-4 py-3 text-center font-medium">Free</th>
                  <th className="px-4 py-3 text-center font-medium">Pro</th>
                  <th className="px-4 py-3 text-center font-medium text-primary">Agency</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row.feature} className="border-b last:border-0">
                    <td className="px-4 py-2.5">{row.feature}</td>
                    {[row.free, row.pro, row.agency].map((v, i) => (
                      <td key={i} className="px-4 py-2.5 text-center">
                        {v === "✓" ? <span className="text-green-600">✓</span> : v === "—" ? <span className="text-muted-foreground">—</span> : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Social proof */}
      <section className="px-4 py-16">
        <div className="mx-auto max-w-6xl">
          <p className="mb-10 text-center text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Trusted by 500+ agencies worldwide
          </p>
          <div className="mb-10 grid grid-cols-3 gap-4 text-center">
            {[
              { icon: Clock, value: "23 hrs", label: "saved per month avg" },
              { icon: TrendingUp, value: "3x", label: "revenue growth in 6 months" },
              { icon: BarChart3, value: "500+", label: "agencies onboard" },
            ].map((s) => (
              <Card key={s.label}>
                <CardContent className="flex flex-col items-center gap-1 p-6">
                  <s.icon className="h-6 w-6 text-primary" />
                  <p className="text-2xl font-bold">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <Card key={t.name}>
                <CardContent className="p-6">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
                    {t.initials}
                  </div>
                  <p className="mb-4 text-sm italic text-muted-foreground">&ldquo;{t.quote}&rdquo;</p>
                  <p className="text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.company}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ROI calculator */}
      <section className="border-t bg-muted/20 px-4 py-16">
        <div className="mx-auto max-w-4xl">
          <h2 className="mb-2 text-center text-2xl font-bold">Calculate your ROI</h2>
          <p className="mb-8 text-center text-muted-foreground">
            See exactly how much time and money you save.
          </p>
          <RoiCalculator />
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-8 text-center text-2xl font-bold">Frequently asked questions</h2>
          <Faq />
        </div>
      </section>

      {/* Final CTA + guarantee */}
      <section className="border-t bg-primary px-4 py-20 text-center text-primary-foreground">
        <ShieldCheck className="mx-auto mb-4 h-10 w-10" />
        <h2 className="text-3xl font-bold">Ready to scale your agency?</h2>
        <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
          Join agencies saving 20+ hours every month.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" variant="secondary" asChild>
            <Link href="/signup">Start Free Trial</Link>
          </Button>
          <Button size="lg" variant="outline" className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10" asChild>
            <a href="mailto:hello@agency-reports.app?subject=Demo request">Book a Demo</a>
          </Button>
        </div>
        <p className="mt-6 text-sm text-primary-foreground/70">
          Free forever plan • No credit card required • Cancel anytime
        </p>
      </section>

      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          <span>© {new Date().getFullYear()} Agency Reports</span>
          <Link href="/terms" className="hover:text-foreground">Terms</Link>
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link href="/refund" className="hover:text-foreground">Refunds</Link>
          <a href="mailto:support@agency-reports.app" className="hover:text-foreground">support@agency-reports.app</a>
        </div>
      </footer>
    </div>
  );
}
