import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy — AgencyReports",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: December 12, 2026</p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <p>
            AgencyReports (&ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) operates the
            website https://agency-reports.vercel.app and the AgencyReports application (the
            &ldquo;Service&rdquo;), a white-label client reporting platform for marketing
            agencies. This Privacy Policy explains what information we collect, how we use it,
            and the choices you have. By using the Service, you agree to this policy.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">1. Information we collect</h2>
          <ul className="list-disc space-y-3 pl-5">
            <li>
              <strong className="text-foreground">Account information.</strong> When you create an
              account with your email and password, we store your email address and a securely
              hashed password. When you sign in with Google, we receive your basic profile
              information (name, email address, and profile picture) from Google. We use this
              information only to create and identify your account and to secure access to it. We
              do not receive your Google password.
            </li>
            <li>
              <strong className="text-foreground">Agency workspace data.</strong> Agency name,
              logo, brand colors, client names, and report configuration that you upload or create
              in the Service.
            </li>
            <li>
              <strong className="text-foreground">Connected advertising data.</strong> If you
              choose to connect third-party accounts such as Google Analytics or Meta Ads, we
              retrieve the metrics you authorize (for example sessions, spend, impressions, and
              conversions) solely to generate the reports you request.
            </li>
            <li>
              <strong className="text-foreground">Usage data.</strong> Basic technical logs (such
              as IP address, browser type, and pages visited) used to operate, secure, and improve
              the Service.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">2. How we use Google user data</h2>
          <p className="mb-3">
            Our use of information received from Google APIs adheres to the{" "}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              className="text-primary underline"
              target="_blank"
              rel="noreferrer"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements. Specifically:
          </p>
          <ul className="list-disc space-y-3 pl-5">
            <li>
              Google sign-in data (name, email, profile picture) is used only to provide
              authentication and account identification within the Service.
            </li>
            <li>
              We do not sell Google user data, do not use it for advertising, and do not transfer
              it to third parties except as necessary to provide the Service (for example, our
              authentication and database provider), to comply with the law, or as part of a
              business transfer with your consent.
            </li>
            <li>
              No human reads your Google user data unless you give us explicit permission, it is
              required for security or legal reasons, or the data is aggregated and anonymized.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">3. How data is stored and protected</h2>
          <p>
            Data is stored in a managed PostgreSQL database provided by Supabase with row-level
            security, so each agency&apos;s data is isolated from every other agency. The
            application is hosted on Vercel. All traffic is encrypted in transit using HTTPS/TLS,
            and access to production systems is restricted. Public report links show only the
            data the agency explicitly chooses to publish; they never expose account credentials
            or data from other clients.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">4. Sharing of information</h2>
          <p className="mb-3">We share data only with:</p>
          <ul className="list-disc space-y-3 pl-5">
            <li>
              <strong className="text-foreground">Service providers (subprocessors):</strong>{" "}
              Supabase (authentication and database), Vercel (hosting), and, when you connect
              them, Google and Meta (advertising data sources).
            </li>
            <li>
              <strong className="text-foreground">Recipients you choose:</strong> anyone with whom
              you share a public report link can view that report.
            </li>
            <li>
              <strong className="text-foreground">Legal requirements:</strong> when required by
              applicable law or to protect the rights, safety, and security of our users and the
              Service.
            </li>
          </ul>
          <p className="mt-3">We do not sell your personal information.</p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">5. Data retention and deletion</h2>
          <p>
            We retain your data while your account is active. You may request deletion of your
            account and associated data at any time by emailing{" "}
            <a href="mailto:aaageorgetoffi@gmail.com" className="text-primary underline">
              aaageorgetoffi@gmail.com
            </a>
            . We will delete or anonymize your data within 30 days, except where retention is
            required by law. You can also revoke AgencyReports&apos; access to your Google account
            at any time from your{" "}
            <a
              href="https://myaccount.google.com/permissions"
              className="text-primary underline"
              target="_blank"
              rel="noreferrer"
            >
              Google account permissions page
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">6. Cookies</h2>
          <p>
            We use strictly necessary cookies/local storage to keep you signed in and to secure the
            Service. We do not use third-party advertising cookies.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">7. Children</h2>
          <p>
            The Service is intended for businesses and is not directed to children under 16. We do
            not knowingly collect data from children.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">8. Changes to this policy</h2>
          <p>
            We may update this policy from time to time. Material changes will be announced on this
            page with an updated &ldquo;Last updated&rdquo; date.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">9. Contact</h2>
          <p>
            Questions or requests regarding privacy:{" "}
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
