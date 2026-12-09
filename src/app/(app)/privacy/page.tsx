export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: {new Date().getFullYear()}</p>
      </div>
      <div className="space-y-6 text-sm leading-6 text-muted-foreground">
        <section>
          <h2 className="mb-2 font-semibold text-foreground">1. Information we collect</h2>
          <p>
            We collect information you provide directly — name, email, company details, and
            payment information (processed by Stripe) — plus usage data to improve the service.
            We also store analytics data you connect (GA4, Meta Ads) solely to generate reports.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">2. How we use your information</h2>
          <p>
            We use your information to provide and improve our services, process payments,
            send notifications, and comply with legal obligations. We do not sell your data or
            use it for advertising.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">3. Data sharing</h2>
          <p>
            We do not sell personal data. Data is shared only with service providers — Stripe
            for payments and Supabase for hosting — under strict confidentiality agreements.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">4. Data security</h2>
          <p>
            We implement industry-standard security measures: encryption in transit and at
            rest, row-level security isolating each agency&apos;s data, and secure hosting on
            Supabase infrastructure.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">5. Your rights (GDPR)</h2>
          <p>
            You have the right to access, correct, export, or delete your personal data at any
            time. Contact{" "}
            <a className="text-primary underline" href="mailto:privacy@agencyreports.app">
              privacy@agencyreports.app
            </a>
            .
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">6. Cookies</h2>
          <p>
            We use essential cookies for authentication and preferences. No third-party
            tracking cookies are used.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">7. Data retention & deletion</h2>
          <p>
            You can delete clients and reports at any time. On cancellation, account data is
            retained for 30 days, then permanently deleted.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">8. Contact us</h2>
          <p>
            For privacy concerns, contact{" "}
            <a className="text-primary underline" href="mailto:privacy@agencyreports.app">
              privacy@agencyreports.app
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
