export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">Last updated: {new Date().getFullYear()}</p>
      </div>
      <div className="space-y-6 text-sm leading-6 text-muted-foreground">
        <section>
          <h2 className="mb-2 font-semibold text-foreground">1. Acceptance of terms</h2>
          <p>
            By using AgencyReports, you agree to these Terms of Service. If you don&apos;t
            agree, please don&apos;t use our service.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">2. Description of service</h2>
          <p>
            AgencyReports provides white-label reporting tools for marketing agencies —
            analytics dashboards, report publishing, and subscription billing. Features vary
            by subscription plan.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">3. Subscription & billing</h2>
          <p>
            Subscriptions are billed monthly through Stripe. You can upgrade, downgrade, or
            cancel anytime from the billing portal. Refunds are available within 14 days of
            purchase under our money-back guarantee.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">4. User responsibilities</h2>
          <p>
            You are responsible for maintaining account security, complying with applicable
            laws, respecting client data privacy, and ensuring you have the right to share
            any data you connect to the service.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">5. Acceptable use</h2>
          <p>
            You may not use the service to violate any law, infringe others&apos; rights, or
            attempt to access other agencies&apos; data.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">6. Limitation of liability</h2>
          <p>
            AgencyReports is provided &quot;as is&quot; without warranties of any kind. To the
            maximum extent permitted by law, our liability is limited to the amount you paid
            in the 12 months preceding the claim.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">7. Termination</h2>
          <p>
            We may terminate accounts that violate these terms. You may terminate your account
            at any time from Settings or by contacting support.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">8. Governing law</h2>
          <p>
            These terms are governed by the laws of the jurisdiction where AgencyReports is
            registered.
          </p>
        </section>
        <section>
          <h2 className="mb-2 font-semibold text-foreground">9. Contact</h2>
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
