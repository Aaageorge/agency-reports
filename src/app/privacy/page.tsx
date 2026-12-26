import type { Metadata } from "next";
import { LegalFooter } from "@/components/legal-footer";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: December 12, 2026</p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <p>
            Agency Reports (&ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) operates the
            website https://agency-reports.vercel.app and the Agency Reports application (the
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
              Supabase (authentication and database), Vercel (hosting), Stripe (payments — we
              never see or store full card numbers), Resend (transactional email), and, when you
              connect them, Meta (advertising data source).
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
            We retain your data while your account is active. You can export all of your data at
            any time (Settings → Security → Export data) and permanently delete your account and
            associated data yourself (Settings → Security → Delete account). Deletion cancels any
            active subscription, removes clients, integrations (including stored access tokens),
            reports, team memberships, and API keys, and deletes your sign-in credentials.
            Security audit logs are retained as required for legal and fraud-prevention purposes.
            Residual backups are purged on Supabase&apos;s normal backup rotation (up to 30 days).
            You can also revoke Agency Reports&apos; access to connected ad accounts at any time
            from the respective platform&apos;s settings.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">6. Your rights (GDPR &amp; CCPA)</h2>
          <p className="mb-3">Depending on your jurisdiction, you have the right to:</p>
          <ul className="list-disc space-y-3 pl-5">
            <li><strong className="text-foreground">Access</strong> — request a copy of the personal data we hold about you.</li>
            <li><strong className="text-foreground">Portability</strong> — download your data in a structured format (Settings → Security → Export data).</li>
            <li><strong className="text-foreground">Erasure</strong> — delete your account and data (Settings → Security → Delete account).</li>
            <li><strong className="text-foreground">Correction</strong> — update inaccurate profile or workspace data in Settings.</li>
            <li><strong className="text-foreground">Objection / restriction</strong> — object to processing or request restriction by contacting us.</li>
          </ul>
          <p className="mt-3">
            EU/UK residents may lodge a complaint with their local supervisory authority.
            California residents may request disclosure of categories of personal information
            collected and shared; we do not sell personal information.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">8. Cookies</h2>
          <p>
            We use strictly necessary cookies/local storage to keep you signed in and to secure the
            Service. We do not use third-party advertising cookies or analytics trackers.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">9. Children</h2>
          <p>
            The Service is intended for businesses and is not directed to children under 16. We do
            not knowingly collect data from children.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">10. Changes to this policy</h2>
          <p>
            We may update this policy from time to time. Material changes will be announced on this
            page with an updated &ldquo;Last updated&rdquo; date.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">11. Contact</h2>
          <p>
            Privacy questions and requests:{" "}
            <a href="mailto:privacy@agency-reports.com" className="text-primary underline">
              privacy@agency-reports.com
            </a>
            {" · "}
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
