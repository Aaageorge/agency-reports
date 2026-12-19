import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "GDPR Compliance",
};

export default function GdprPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">GDPR Compliance</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: January 2026</p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <p>
            Agency Reports Inc. is a US-based company. We designed the Service with
            data-protection principles aligned to the EU General Data Protection
            Regulation (GDPR), and we honor the rights of individuals whose personal
            data we process — including EU residents.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">What data we process</h2>
          <p>
            We process account data (name, email), workspace data you create, and
            advertising metrics retrieved from platforms you connect (Meta, Google).
            We act as a data processor for your clients&rsquo; report data and as a
            controller for your account information. See our{" "}
            <Link href="/privacy" className="text-primary underline">
              Privacy Policy
            </Link>{" "}
            for full detail.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Your rights</h2>
          <p className="mb-3">Under GDPR, individuals have the right to:</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Access the personal data we hold about them</li>
            <li>Request correction of inaccurate data</li>
            <li>Request deletion of their data (&ldquo;right to be forgotten&rdquo;)</li>
            <li>Object to or restrict certain processing</li>
            <li>Data portability where technically feasible</li>
          </ul>
          <p className="mt-3">
            To exercise any of these rights, email{" "}
            <a href="mailto:hello@agencyreports.com" className="text-primary underline">
              hello@agencyreports.com
            </a>
            . We respond to verified requests within 30 days.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Legal bases</h2>
          <p>
            We process personal data on the bases of contractual necessity (to provide
            the Service), legitimate interest (operating and securing the platform), and
            consent (where required, e.g., connected third-party accounts).
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">International transfers</h2>
          <p>
            The Service runs on infrastructure provided by Vercel and Supabase, which
            maintain GDPR-aligned data-processing agreements and appropriate safeguards
            for international data transfers.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Data breaches</h2>
          <p>
            In the event of a personal-data breach affecting EU residents, we will notify
            the relevant supervisory authority and affected individuals without undue
            delay, as required by GDPR.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Contact</h2>
          <p>
            Data-protection questions:{" "}
            <a href="mailto:hello@agencyreports.com" className="text-primary underline">
              hello@agencyreports.com
            </a>
            . See also our{" "}
            <Link href="/privacy" className="text-primary underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/security" className="text-primary underline">
              Security
            </Link>{" "}
            pages.
          </p>
        </section>
      </div>

      <p className="mt-12 text-sm">
        <Link href="/" className="text-primary underline">
          ← Back to homepage
        </Link>
      </p>
    </div>
  );
}
