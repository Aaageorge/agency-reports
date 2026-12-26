import type { Metadata } from "next";
import Link from "next/link";
import { LegalFooter } from "@/components/legal-footer";

export const metadata: Metadata = {
  title: "Terms of Service",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: January 2026</p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <p>
            These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of
            Agency Reports (the &ldquo;Service&rdquo;) at agency-reports.vercel.app, operated by
            Agency Reports Inc. (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By creating an account or
            using the Service, you agree to these Terms.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">1. The Service</h2>
          <p>
            Agency Reports is a reporting platform that lets marketing agencies connect
            advertising accounts (currently Meta Ads; additional platforms are labelled
            &ldquo;coming soon&rdquo; and are not yet available), organize clients, and generate
            shareable performance reports. Features vary by plan as described on our{" "}
            <Link href="/pricing" className="text-primary underline">Pricing</Link> page.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">2. Accounts</h2>
          <p>
            You must provide accurate information and keep your credentials secure. You are
            responsible for all activity under your account and for the actions of team members
            you invite. You must be at least 16 years old and authorized to act on behalf of the
            agency you register. One person may not operate multiple free accounts to evade plan
            limits; we may flag or suspend accounts that appear to abuse free-tier limits.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">3. Subscriptions and billing</h2>
          <ul className="list-disc space-y-3 pl-5">
            <li>
              Paid plans (Pro, Agency) are billed monthly or annually in USD through Stripe.
              Prices are shown on the Pricing page before purchase.
            </li>
            <li>
              Subscriptions renew automatically until cancelled. You can cancel anytime from
              Settings → Billing or the Stripe customer portal; your plan remains active until
              the end of the paid period, then downgrades to Free.
            </li>
            <li>
              Upgrades take effect immediately with prorated charges; downgrades take effect at
              the next billing period.
            </li>
            <li>
              If a payment fails, we mark the account past-due, notify you by email, and Stripe
              retries the charge automatically. If all retries fail, the subscription is
              cancelled and the account returns to the Free plan.
            </li>
            <li>
              Plan limits (client slots, platforms, export formats, API quotas) are enforced
              server-side. Deleting a client does not free its slot; slots reset when you upgrade
              or your subscription renews.
            </li>
          </ul>
          <p className="mt-3">
            Refunds are governed by our{" "}
            <Link href="/refund" className="text-primary underline">Refund Policy</Link>.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">4. Your data and content</h2>
          <p>
            You retain all rights to the data, logos, and content you upload or connect
            (&ldquo;Your Content&rdquo;). You grant us a limited license to host, process, and
            display Your Content solely to provide the Service. You are responsible for having
            the rights and consents necessary to connect your clients&apos; advertising accounts
            and to share reports with them. See our{" "}
            <Link href="/privacy" className="text-primary underline">Privacy Policy</Link> for
            how we process data.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">5. Acceptable use</h2>
          <ul className="list-disc space-y-3 pl-5">
            <li>Do not misuse the Service, attempt to breach security, or access other agencies&apos; data.</li>
            <li>Do not use the Service for unlawful, deceptive, or infringing activity.</li>
            <li>Do not resell, scrape, or overload the Service except as permitted in writing.</li>
            <li>Do not connect accounts or data you are not authorized to access.</li>
            <li>API access must respect published rate limits and must not be used to build a competing service.</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">6. Third-party services</h2>
          <p>
            The Service integrates with third parties such as Stripe (payments), Supabase
            (authentication and database), Meta (advertising data), Resend (email), and Vercel
            (hosting). Your use of those services is governed by their own terms, and we are not
            responsible for their availability, accuracy, or policies. Reports depend on
            third-party data sources and may contain inaccuracies or delays.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">7. Termination</h2>
          <p>
            You may stop using the Service and delete your account at any time in Settings →
            Security, or by contacting{" "}
            <a href="mailto:support@agency-reports.com" className="text-primary underline">
              support@agency-reports.com
            </a>
            . We may suspend or terminate accounts that violate these Terms. Upon termination,
            Your Content is deleted in accordance with our{" "}
            <Link href="/privacy" className="text-primary underline">Privacy Policy</Link>.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">8. Disclaimers and limitation of liability</h2>
          <p>
            The Service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
            warranties of any kind, express or implied, including fitness for a particular
            purpose and non-infringement. To the maximum extent permitted by law, Agency Reports
            Inc. shall not be liable for indirect, incidental, special, or consequential damages,
            or for lost profits, revenue, or data, arising from your use of the Service. Our total
            liability for any claim shall not exceed the amount you paid us for the Service in
            the twelve months preceding the claim (or USD 50 if you have paid nothing).
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">9. Governing law</h2>
          <p>
            These Terms are governed by the laws of the State of Delaware, USA, without regard to
            conflict-of-law rules. Any dispute shall be resolved in the state or federal courts
            located in Delaware, and you consent to their jurisdiction.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">10. Changes to these Terms</h2>
          <p>
            We may update these Terms from time to time. Material changes will be announced on
            this page with an updated &ldquo;Last updated&rdquo; date. Continued use of the
            Service after changes take effect constitutes acceptance.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">11. Contact</h2>
          <p>
            Questions about these Terms:{" "}
            <a href="mailto:support@agency-reports.com" className="text-primary underline">
              support@agency-reports.com
            </a>
            .
          </p>
        </section>
      </div>

      <LegalFooter />
    </div>
  );
}
