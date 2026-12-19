import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contact",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Contact us</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        We&rsquo;d love to hear from you.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">General inquiries</h2>
          <p>
            For questions about the product, pricing, or partnerships, email{" "}
            <a href="mailto:hello@agencyreports.com" className="text-primary underline">
              hello@agencyreports.com
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Support</h2>
          <p>
            Existing customers can reach support from inside the app via the Help
            section, or by emailing{" "}
            <a href="mailto:hello@agencyreports.com" className="text-primary underline">
              hello@agencyreports.com
            </a>
            . Pro plans receive email support with a response within 24 hours;
            Agency plans receive priority support.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Security reports</h2>
          <p>
            To report a vulnerability, see our{" "}
            <Link href="/security" className="text-primary underline">
              Security
            </Link>{" "}
            page for responsible-disclosure instructions.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Privacy requests</h2>
          <p>
            For data-access or deletion requests, see our{" "}
            <Link href="/privacy" className="text-primary underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/gdpr" className="text-primary underline">
              GDPR Compliance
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
