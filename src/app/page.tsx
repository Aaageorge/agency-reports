import Link from "next/link";
import { BarChart3, Palette, Link2, ShieldCheck, Check, Lock, KeyRound, FileCheck2, MapPin, Zap, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";

const features = [
  {
    icon: Link2,
    title: "Connect ad accounts",
    description: "Auto-sync Meta Ads, Facebook & Instagram — no code required.",
  },
  {
    icon: Palette,
    title: "Fully white-label",
    description: "Upload your agency logo and brand colors. Clients only see your brand.",
  },
  {
    icon: BarChart3,
    title: "Live client reports",
    description: "Share a beautiful public link. Data refreshes automatically.",
  },
  {
    icon: Zap,
    title: "Automatic daily sync",
    description: "Connected accounts refresh every day — no manual exports, no stale numbers.",
  },
  {
    icon: FileText,
    title: "PDF & dashboard export",
    description: "Download a polished PDF or share a live dashboard link that stays up to date.",
  },
  {
    icon: ShieldCheck,
    title: "Secure by default",
    description: "Row-level security keeps every client's data isolated.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.svg" alt="Agency Reports" className="h-9 w-auto" />
          <nav className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" asChild>
              <Link href="/pricing">Pricing</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Get started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-24 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
            Your clients deserve better reports.{" "}
            <span className="text-primary">You deserve your Friday back.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Auto-sync Meta Ads, Facebook &amp; Instagram into professional
            white-label reports. Built by marketers with 20+ years of combined
            expertise. US-based. Trusted globally.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button size="lg" asChild>
              <Link href="/signup">Start free — no credit card required</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/demo">See a live report →</Link>
            </Button>
          </div>
          <p className="mt-6 text-sm font-medium text-muted-foreground">
            Free forever plan · No credit card · Setup in 2 minutes
          </p>
        </section>

        {/* Live sample report — try before you buy */}
        <section className="mx-auto max-w-6xl px-4 pb-24">
          <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="border-b px-6 py-8 text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                See a real report before you sign up
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
                This is an actual report your clients would receive — live ad
                metrics, AI-written insights, and a clean white-label design.
                No login required.
              </p>
              <Button asChild size="lg" className="mt-6">
                <Link href="/demo">Open the live sample report →</Link>
              </Button>
            </div>
            {/* Lightweight framed preview — loads the real /demo page */}
            <iframe
              src="/demo"
              title="Live sample report preview"
              loading="lazy"
              className="h-[480px] w-full border-0 bg-muted/30 sm:h-[560px]"
            />
          </div>
        </section>

        {/* Honest social proof — no fake logos or unverified claims */}
        <section className="border-y border-gray-200 bg-gray-50 py-16 dark:border-gray-800 dark:bg-gray-900/40">
          <div className="mx-auto max-w-7xl px-4 text-center">
            <h2 className="mb-2 text-2xl font-bold text-gray-900 dark:text-gray-100">
              Built by marketers. Trusted by agencies.
            </h2>
            <p className="mb-8 text-gray-600 dark:text-gray-400">
              Currently onboarding our first beta agencies — join the waitlist.
            </p>

            <div className="mb-8 flex flex-wrap justify-center gap-4">
              <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-gray-700 dark:bg-gray-800">
                <span className="text-2xl">🇺🇸</span>
                <div className="text-left">
                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">US-Based</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Delaware LLC</div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-gray-700 dark:bg-gray-800">
                <span className="text-2xl">💳</span>
                <div className="text-left">
                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">Free Forever</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">No credit card required</div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-gray-700 dark:bg-gray-800">
                <span className="text-2xl">🏆</span>
                <div className="text-left">
                  <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">Expert-Built</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">20+ years combined expertise</div>
                </div>
              </div>
            </div>

            <Link
              href="/signup"
              className="inline-flex items-center gap-2 font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Join the beta →
              <span className="rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
                First 50 agencies free for 30 days
              </span>
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-bold tracking-tight">
              Reporting shouldn&rsquo;t take longer than the campaign itself.
            </h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            {[
              "4 hours every Friday copying numbers from 5 different dashboards",
              "Clients asking \u201cwhere's my report?\u201d while you're still in Excel",
              "Screenshots that look unprofessional and break trust",
            ].map((pain) => (
              <Card key={pain} className="border-red-200/60 bg-red-50/40 dark:border-red-900/40 dark:bg-red-950/20">
                <CardContent className="flex items-start gap-3 p-6">
                  <span className="mt-0.5 text-lg leading-none text-red-500">✕</span>
                  <p className="text-sm font-medium text-muted-foreground">{pain}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-24">
          <h2 className="mb-12 text-center text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            From data to client-ready report in 3 steps
          </h2>
          <div className="grid gap-8 md:grid-cols-3">
            {[
              {
                title: "Connect Your Data",
                description:
                  "Link Meta Ads, Facebook & Instagram in 2 minutes. One-time OAuth — no API keys needed.",
              },
              {
                title: "Build Your Report",
                description:
                  "Choose a template or build from scratch. Add your logo, colors, and custom commentary.",
              },
              {
                title: "Deliver to Clients",
                description:
                  "Export PDF or share a live dashboard link. Auto-sync daily — reports stay fresh automatically.",
              },
            ].map((step, i) => (
              <div key={step.title} className="text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/40">
                  <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">{i + 1}</span>
                </div>
                <h3 className="mb-2 text-xl font-semibold">{step.title}</h3>
                <p className="text-gray-600 dark:text-gray-400">{step.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-24">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title}>
                <CardHeader>
                  <f.icon className="h-8 w-8 text-primary" />
                  <CardTitle className="text-base">{f.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{f.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-y border-gray-200 bg-gray-50 py-16 dark:border-gray-800 dark:bg-gray-900/40">
          <div className="mx-auto max-w-7xl px-4">
            <h2 className="mb-12 text-center text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
              Enterprise-grade security. Your data is safe.
            </h2>
            <div className="grid gap-6 md:grid-cols-4">
              {[
                {
                  icon: Lock,
                  title: "SSL Encrypted",
                  description: "All data encrypted in transit (HTTPS) and at rest (AES-256)",
                },
                {
                  icon: ShieldCheck,
                  title: "GDPR Compliant",
                  description: "EU data protection standards. Data never sold or shared.",
                },
                {
                  icon: KeyRound,
                  title: "OAuth 2.0",
                  description: "We never store your ad platform passwords. Token-based auth only.",
                },
                {
                  icon: FileCheck2,
                  title: "SOC 2 Ready",
                  description: "Infrastructure on SOC 2-compliant cloud (Vercel + Supabase)",
                },
              ].map((item) => (
                <Card key={item.title} className="border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
                  <CardContent className="p-6">
                    <item.icon className="mb-3 h-8 w-8 text-primary" />
                    <h3 className="mb-2 font-semibold">{item.title}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{item.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-bold tracking-tight">Simple pricing. No surprises.</h2>
            <p className="mt-2 text-muted-foreground">Free forever — 1 client, Meta Ads only.</p>
          </div>
          <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-3">
            {[
              {
                name: "Free",
                price: "$0",
                period: "/mo",
                features: ["1 client (Meta only)", "Basic reports", "Unlimited team"],
                cta: "Start free",
                href: "/signup",
                highlight: false,
              },
              {
                name: "Pro",
                price: "$49",
                period: "/mo",
                features: ["5 clients", "Meta today (more coming)", "White-label PDFs"],
                cta: "Start free trial",
                href: "/billing?plan=pro",
                highlight: false,
              },
              {
                name: "Agency",
                price: "$79",
                period: "/mo",
                features: ["20 clients", "Priority support", "White-label PDFs"],
                cta: "Start free trial",
                href: "/billing?plan=agency",
                highlight: true,
              },
            ].map((tier) => (
              <Card
                key={tier.name}
                className={tier.highlight ? "border-primary shadow-lg" : undefined}
              >
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    {tier.name}
                    {tier.highlight && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase text-primary-foreground">
                        Popular
                      </span>
                    )}
                  </CardTitle>
                  <div className="pt-1">
                    <span className="text-3xl font-bold">{tier.price}</span>
                    <span className="text-sm text-muted-foreground">{tier.period}</span>
                  </div>
                </CardHeader>
                <CardContent className="flex-1">
                  <ul className="mb-6 space-y-2">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="w-full"
                    variant={tier.highlight ? "default" : "outline"}
                    asChild
                  >
                    <Link href={tier.href}>{tier.cta}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-center">
            <Link href="/pricing" className="text-sm font-medium text-primary hover:underline">
              Compare plans in detail →
            </Link>
          </p>
        </section>

        <section className="mx-auto max-w-3xl px-4 pb-24">
          <h2 className="mb-12 text-center text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Frequently asked questions
          </h2>
          <div className="space-y-6">
            {[
              {
                q: "How long does setup take?",
                a: "2 minutes. Connect your ad platforms via OAuth, choose a template, and your first report is ready. No API keys, no developer needed.",
              },
              {
                q: "Do I need a credit card to start?",
                a: "No. The Free plan is free forever with no credit card required. Upgrade to Pro or Agency when you're ready.",
              },
              {
                q: "Can I white-label reports?",
                a: "Yes. Agency plan includes full white-labeling: your logo, your colors, your domain. Clients never see \u201cAgency Reports\u201d.",
              },
              {
                q: "How often does data sync?",
                a: "Daily. Free plan: manual CSV import. Pro & Agency: automatic daily sync — reports stay fresh without manual work.",
              },
              {
                q: "Can I cancel anytime?",
                a: "Yes. No contracts, no cancellation fees. Downgrade to Free or export your data anytime.",
              },
              {
                q: "Is my data secure?",
                a: "Yes. SSL encryption, GDPR compliant, OAuth 2.0 authentication. We never store your ad platform passwords. Infrastructure on SOC 2-compliant cloud.",
              },
              {
                q: "Do you offer support?",
                a: "Free: email support. Pro: email support (< 24h response). Agency: priority support (< 4h response).",
              },
              {
                q: "Can I manage multiple clients?",
                a: "Yes. Free: 1 client (Meta only). Pro: up to 5 clients. Agency: up to 20 clients.",
              },
            ].map((item) => (
              <div key={item.q} className="border-b border-gray-200 pb-6 dark:border-gray-800">
                <h3 className="mb-2 text-lg font-semibold">{item.q}</h3>
                <p className="text-gray-600 dark:text-gray-400">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-gradient-to-r from-blue-600 to-blue-700 py-20">
          <div className="mx-auto max-w-4xl px-4 text-center">
            <h2 className="mb-4 text-3xl font-bold text-white">
              Stop losing Fridays to Excel.
            </h2>
            <p className="mb-8 text-lg text-blue-100">
              Join agencies that deliver professional reports in minutes, not hours.
            </p>
            <div className="flex flex-col justify-center gap-4 sm:flex-row">
              <Button size="lg" variant="secondary" asChild>
                <Link href="/signup">Start free — no credit card</Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="border-2 border-white bg-transparent text-white hover:bg-white/10 hover:text-white"
              >
                <Link href="/pricing">View pricing</Link>
              </Button>
            </div>
            <p className="mt-6 text-sm text-blue-200">
              Free forever plan · Setup in 2 minutes · Cancel anytime
            </p>
          </div>
        </section>
      </main>

      <footer className="bg-gray-900 py-12 text-gray-300 dark:bg-gray-950">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-8 grid gap-8 md:grid-cols-4">
            {/* Brand */}
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-white.svg" alt="Agency Reports" className="h-9 w-auto" />
              <p className="mt-4 text-sm text-gray-400">
                Automated client reporting for marketing agencies.
                US-based, trusted globally.
              </p>
            </div>

            {/* Product */}
            <div>
              <h4 className="mb-4 font-semibold text-white">Product</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/#features" className="hover:text-white">Features</Link>
                </li>
                <li>
                  <Link href="/#how-it-works" className="hover:text-white">How it works</Link>
                </li>
                <li>
                  <Link href="/pricing" className="hover:text-white">Pricing</Link>
                </li>
                <li>
                  <Link href="/security" className="hover:text-white">Security</Link>
                </li>
              </ul>
            </div>

            {/* Company */}
            <div>
              <h4 className="mb-4 font-semibold text-white">Company</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/about" className="hover:text-white">About</Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-white">Contact</Link>
                </li>
              </ul>
            </div>

            {/* Legal */}
            <div>
              <h4 className="mb-4 font-semibold text-white">Legal</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white">Terms of Service</Link>
                </li>
                <li>
                  <Link href="/refund" className="hover:text-white">Refund Policy</Link>
                </li>
                <li>
                  <Link href="/security" className="hover:text-white">Security</Link>
                </li>
                <li>
                  <Link href="/gdpr" className="hover:text-white">GDPR</Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="flex flex-col items-center justify-between gap-4 border-t border-gray-800 pt-8 md:flex-row">
            <p className="text-sm text-gray-400">
              © {new Date().getFullYear()} Agency Reports Inc. All rights reserved.
            </p>
            <div className="flex items-center gap-6 text-sm text-gray-400">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> US-Based
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" /> SSL Secured
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" /> GDPR Compliant
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
