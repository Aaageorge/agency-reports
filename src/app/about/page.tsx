import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">About Agency Reports</h1>
      <p className="mt-2 text-sm text-muted-foreground">US-based · Serving agencies worldwide</p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <p>
            Agency Reports Inc. is a US-based software company building reporting
            tools for marketing agencies. We are headquartered in the United States
            and serve agencies worldwide.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Why we built this</h2>
          <p>
            Agency teams spend hours every week copying numbers from ad platforms into
            spreadsheets and screenshots. We built Agency Reports to automate that
            work: connect Meta Ads, Facebook, Instagram, and GA4 once, and deliver
            professional white-label client reports automatically.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Our approach</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="text-foreground">Built by marketers.</strong> Our team
              combines 20+ years of hands-on experience in digital advertising and
              agency operations.
            </li>
            <li>
              <strong className="text-foreground">Honest by default.</strong> No fake
              testimonials, no inflated claims. We show real product screenshots and
              publish our security practices openly.
            </li>
            <li>
              <strong className="text-foreground">Security first.</strong> Row-level
              data isolation, encrypted credential storage, and infrastructure on
              SOC 2-compliant cloud providers.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Where we are</h2>
          <p>
            Agency Reports Inc. is incorporated in the United States and operates
            entirely online. Our infrastructure runs on Vercel (application hosting)
            and Supabase (database and authentication).
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Get in touch</h2>
          <p>
            Questions, feedback, or partnership inquiries:{" "}
            <Link href="/contact" className="text-primary underline">
              contact us
            </Link>
            .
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
