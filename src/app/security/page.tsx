import type { Metadata } from "next";
import Link from "next/link";
import { LegalFooter } from "@/components/legal-footer";

export const metadata: Metadata = {
  title: "Security",
};

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Security</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        How we protect your agency&rsquo;s data and your clients&rsquo; reports.
      </p>

      <div className="mt-10 space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Data isolation</h2>
          <p>
            Every agency workspace is isolated with row-level security in Supabase.
            Your clients&rsquo; data is never visible to other agencies, and public
            report links expose only the data you choose to publish.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Encryption</h2>
          <p>
            Data is encrypted in transit with TLS and at rest by our infrastructure
            provider. Integration access tokens are encrypted with AES-256-GCM before
            they are stored — plaintext tokens never touch our database.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Access control</h2>
          <p>
            Authentication is handled through Supabase Auth (email/password and
            Google sign-in). API routes verify the signed-in user on every request,
            and administrative operations run with scoped service credentials on
            the server only.
          </p>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-foreground">Reporting a vulnerability</h2>
          <p>
            Found a security issue? Email{" "}
            <a href="mailto:hello@agency-reports.app" className="text-primary hover:underline">
              hello@agency-reports.app
            </a>{" "}
            and we&rsquo;ll investigate promptly.
          </p>
        </section>

        <section>
          <p>
            For more detail, see our{" "}
            <Link href="/privacy" className="text-primary hover:underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms" className="text-primary hover:underline">
              Terms of Service
            </Link>
            .
          </p>
        </section>
      </div>

      <LegalFooter />
    </div>
  );
}
