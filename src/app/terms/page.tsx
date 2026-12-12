import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service — AgencyReports",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: December 12, 2026</p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <p>
            These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of
            AgencyReports (the &ldquo;Service&rdquo;) at https://agency-reports.vercel.app. By
            creating an account or using the Service, you agree to these Terms.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">1. Accounts</h2>
          <p>
            You must provide accurate information and keep your credentials secure. You are
            responsible for all activity under your account. You must be at least 16 years old and
            authorized to act on behalf of the agency you register.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">2. The Service and trials</h2>
          <p>
            The Service lets marketing agencies connect advertising accounts, brand dashboards,
            and share live client reports. New accounts may include a 14-day free trial. We may
            change, suspend, or discontinue features with reasonable notice. Paid plans, if
            introduced, will be presented with their pricing before purchase.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">3. Your data and content</h2>
          <p>
            You retain all rights to the data, logos, and content you upload or connect
            (&ldquo;Your Content&rdquo;). You grant us a limited license to host, process, and
            display Your Content solely to provide the Service. You are responsible for having the
            rights and consents necessary to connect your clients&apos; advertising accounts and to
            share reports with them. We process data as described in our{" "}
            <Link href="/privacy" className="text-primary underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">4. Acceptable use</h2>
          <ul className="list-disc space-y-3 pl-5">
            <li>
              Do not misuse the Service, attempt to breach security, or access other agencies&apos;
              data.
            </li>
            <li>
              Do not use the Service for unlawful, deceptive, or infringing activity.
            </li>
            <li>
              Do not resell or scrape the Service except as permitted by us in writing.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">5. Third-party services</h2>
          <p>
            The Service integrates with third parties such as Google (sign-in and Analytics) and
            Meta (Ads). Your use of those services is governed by their own terms, and we are not
            responsible for their availability, accuracy, or policies.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">6. Termination</h2>
          <p>
            You may stop using the Service and request account deletion at any time by contacting{" "}
            <a href="mailto:aaageorgetoffi@gmail.com" className="text-primary underline">
              aaageorgetoffi@gmail.com
            </a>
            . We may suspend or terminate accounts that violate these Terms. Upon termination,
            Your Content is deleted in accordance with our{" "}
            <Link href="/privacy" className="text-primary underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">7. Disclaimers and liability</h2>
          <p>
            The Service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
            warranties of any kind, express or implied, including fitness for a particular purpose.
            Reports depend on third-party data sources and may contain inaccuracies or delays. To
            the maximum extent permitted by law, AgencyReports shall not be liable for indirect,
            incidental, or consequential damages, or for lost profits or data, arising from your
            use of the Service. Our total liability for any claim shall not exceed the amount you
            paid us for the Service in the twelve months preceding the claim (or USD 50 if you
            have paid nothing).
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">8. Changes to these Terms</h2>
          <p>
            We may update these Terms from time to time. Material changes will be announced on this
            page. Continued use of the Service after changes take effect constitutes acceptance.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">9. Contact</h2>
          <p>
            Questions about these Terms:{" "}
            <a href="mailto:aaageorgetoffi@gmail.com" className="text-primary underline">
              aaageorgetoffi@gmail.com
            </a>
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
