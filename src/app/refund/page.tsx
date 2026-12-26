import type { Metadata } from "next";
import Link from "next/link";
import { LegalFooter } from "@/components/legal-footer";

export const metadata: Metadata = {
  title: "Refund Policy",
};

export default function RefundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Refund Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: January 2026</p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">7-day money-back guarantee</h2>
          <p>
            Your <strong className="text-foreground">first payment</strong> on any paid plan
            (Pro or Agency) is covered by a 7-day money-back guarantee, starting from the date of
            purchase. If the Service doesn&apos;t meet your needs within that window, email us and
            we&apos;ll refund the full amount — no questions asked.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Renewals and subsequent payments</h2>
          <p>
            After the first payment, subscription renewals are not refundable. You can cancel
            anytime from Settings → Billing or the Stripe customer portal — your plan stays
            active until the end of the paid period and you won&apos;t be charged again.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Annual plans</h2>
          <p>
            Annual subscriptions are eligible for a pro-rated refund of unused full months if
            requested within 30 days of the annual charge. Partial months are not refunded.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">How to request a refund</h2>
          <p>
            Email{" "}
            <a href="mailto:support@agency-reports.com" className="text-primary underline">
              support@agency-reports.com
            </a>{" "}
            from the email address on your account with your agency name and approximate
            payment date. Approved refunds are processed to the original payment method within
            5–10 business days.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Free plan</h2>
          <p>
            The Free plan is free forever — no payment, no refund needed. You can upgrade or
            downgrade at any time.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Chargebacks</h2>
          <p>
            Please contact us before filing a chargeback — most issues are resolved faster by
            email. Unresolved chargebacks may result in immediate account suspension.
          </p>
        </section>
      </div>

      <LegalFooter />
      <p className="mt-6 text-sm">
        <Link href="/terms" className="text-primary underline">← Back to Terms of Service</Link>
      </p>
    </div>
  );
}
