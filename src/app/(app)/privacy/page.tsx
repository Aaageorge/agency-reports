export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Privacy Policy</h1>
      <div className="space-y-4 text-sm leading-6 text-muted-foreground">
        <p>
          <strong className="text-foreground">Last updated:</strong> {new Date().getFullYear()}
        </p>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">1. Information we collect</h2>
          <p>
            We collect account information (email, agency name), client report configuration,
            and analytics data you connect (e.g., GA4, Meta Ads) solely to generate your reports.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">2. How we use it</h2>
          <p>
            Your data is used only to provide the service: storing report metrics, rendering
            client-facing reports, and processing billing through Stripe. We do not sell your
            data or use it for advertising.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">3. Data isolation</h2>
          <p>
            Every agency&apos;s data is isolated with row-level security. Client report data is
            only accessible to the agency that owns it and, where published, via its public link.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">4. Data retention & deletion</h2>
          <p>
            You can delete clients and reports at any time. On cancellation, account data is
            retained for 30 days, then permanently deleted.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">5. Contact</h2>
          <p>
            Questions about this policy? Email{" "}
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
