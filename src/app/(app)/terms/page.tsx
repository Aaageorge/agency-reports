export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Terms of Service</h1>
      <div className="space-y-4 text-sm leading-6 text-muted-foreground">
        <p>
          <strong className="text-foreground">Last updated:</strong> {new Date().getFullYear()}
        </p>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">1. The service</h2>
          <p>
            AgencyReports provides automated client reporting tools for digital agencies,
            including analytics dashboards, report publishing, and subscription billing.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">2. Accounts</h2>
          <p>
            You are responsible for keeping your account credentials secure and for all activity
            under your account. You must provide accurate information when registering.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">3. Billing & plans</h2>
          <p>
            Paid plans are billed monthly through Stripe. You may upgrade, downgrade, or cancel
            at any time from the billing portal. Fees are non-refundable except as required by
            law or covered by our money-back guarantee.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">4. Acceptable use</h2>
          <p>
            You may not use the service to violate any law, infringe others&apos; rights, or
            attempt to access other agencies&apos; data. We may suspend accounts that abuse the
            service.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">5. Limitation of liability</h2>
          <p>
            The service is provided &quot;as is&quot; without warranties of any kind. To the
            maximum extent permitted by law, our liability is limited to the amount you paid in
            the 12 months preceding the claim.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">6. Contact</h2>
          <p>
            Questions about these terms? Email{" "}
            <a className="text-primary underline" href="mailto:legal@agencyreports.app">
              legal@agencyreports.app
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
