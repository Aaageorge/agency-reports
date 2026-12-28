import { redirect } from "next/navigation";
import Stripe from "stripe";
import { createClient } from "@/lib/supabase/server";
import { getPlan } from "@/lib/plans";
import { BillingPlans } from "@/components/billing-plans";
import { ManageSubscriptionButton } from "@/components/billing-actions";
import { getAgencyContext } from "@/lib/team";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface InvoiceRow {
  id: string;
  number: string | null;
  date: string;
  amount: number;
  currency: string;
  status: string | null;
  hosted_url: string | null;
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: { checkout?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ctx = await getAgencyContext(user.id);
  // Billing is owner-only — team members (incl. admins) can't manage it.
  if (!ctx.isOwner) redirect("/dashboard");

  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("agency_id", ctx.agencyId)
    .maybeSingle();

  const plan = getPlan(subscription?.plan);
  const hasActiveSub = subscription && ["active", "trialing", "past_due"].includes(subscription.status);

  // Fetch invoice history directly from Stripe (server-side)
  let invoices: InvoiceRow[] = [];
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (hasActiveSub && subscription.stripe_customer_id && secretKey) {
    try {
      const stripe = new Stripe(secretKey);
      const list = await stripe.invoices.list({
        customer: subscription.stripe_customer_id,
        limit: 12,
      });
      invoices = list.data.map((inv) => ({
        id: inv.id ?? "",
        number: inv.number,
        date: new Date(inv.created * 1000).toISOString(),
        amount: inv.amount_paid / 100,
        currency: inv.currency.toUpperCase(),
        status: inv.status,
        hosted_url: inv.hosted_invoice_url ?? null,
      }));
    } catch {
      // invoices are best-effort
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Billing</h1>
        <p className="text-muted-foreground">Manage your subscription and billing details.</p>
      </div>

      {searchParams.checkout === "success" && (
        <div className="rounded-xl border border-green-600/30 bg-green-600/10 p-4 text-sm text-green-700 dark:text-green-400">
          Checkout completed — your subscription will activate momentarily.
        </div>
      )}
      {subscription?.status === "past_due" && (
        <div className="rounded-xl border border-red-600/30 bg-red-600/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-red-700 dark:text-red-400">
                Payment failed — please update your card
              </h3>
              <p className="text-sm text-muted-foreground">
                We couldn&apos;t charge your card. Stripe will retry automatically, but update
                your payment method now to avoid losing access. If all retries fail, your account
                moves to the Free plan.
              </p>
            </div>
            {ctx.isOwner && subscription.stripe_customer_id && <ManageSubscriptionButton label="Update card" />}
          </div>
        </div>
      )}

      {searchParams.checkout === "cancelled" && (
        <div className="rounded-xl border bg-muted p-4 text-sm text-muted-foreground">
          Checkout was cancelled — no charges were made.
        </div>
      )}

      {/* Current plan */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle>Current plan</CardTitle>
              <CardDescription>
                {hasActiveSub
                  ? `You are on the ${plan?.name ?? subscription?.plan} plan`
                  : "You don't have an active subscription yet"}
              </CardDescription>
            </div>
            {hasActiveSub && (
              <Badge variant={subscription.status === "active" ? "success" : "secondary"} className="capitalize">
                {subscription.plan === "free" ? "Free" : subscription.status}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {hasActiveSub && plan && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-lg border p-3">
                <p className="text-2xl font-bold">
                  ${subscription.billing_interval === "year" ? plan.annualPrice : plan.price}
                </p>
                <p className="text-xs text-muted-foreground">
                  {subscription.billing_interval === "year" ? "per year" : "per month"}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-2xl font-bold">{plan.clientsLimit === 999 ? "∞" : plan.clientsLimit}</p>
                <p className="text-xs text-muted-foreground">clients</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-2xl font-bold capitalize">{subscription.status}</p>
                <p className="text-xs text-muted-foreground">status</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-2xl font-bold">
                  {subscription.current_period_end
                    ? new Date(subscription.current_period_end).toLocaleDateString()
                    : "—"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {subscription.cancel_at_period_end ? "access until" : "renews on"}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-2xl font-bold capitalize">
                  {subscription.billing_interval === "year" ? "Yearly" : "Monthly"}
                </p>
                <p className="text-xs text-muted-foreground">billing</p>
              </div>
            </div>
          )}
          {hasActiveSub && subscription.cancel_at_period_end && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              Your subscription is set to cancel
              {subscription.current_period_end
                ? ` on ${new Date(subscription.current_period_end).toLocaleDateString()}`
                : ""}
              . After that you&apos;ll be moved to the Free plan.
            </p>
          )}
          {ctx.isOwner && hasActiveSub && subscription.stripe_customer_id && <ManageSubscriptionButton />}
        </CardContent>
      </Card>

      {/* Invoice history */}
      {invoices.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Billing history</CardTitle>
            <CardDescription>Recent invoices from Stripe.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-mono text-xs">{inv.number ?? inv.id.slice(-8)}</TableCell>
                    <TableCell>{new Date(inv.date).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {inv.amount.toFixed(2)} {inv.currency}
                    </TableCell>
                    <TableCell className="capitalize">{inv.status}</TableCell>
                    <TableCell className="text-right">
                      {inv.hosted_url && (
                        <a
                          href={inv.hosted_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm text-primary hover:underline"
                        >
                          View
                        </a>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Available plans — billing is owner-only */}
      <div>
        <h2 className="mb-4 text-xl font-bold">Available plans</h2>
        {ctx.isOwner ? (
          <>
            <BillingPlans currentPlan={hasActiveSub ? (subscription?.plan ?? null) : null} />
            <p className="mt-2 text-xs text-muted-foreground">
              All plans include a 14-day free trial. Cancel anytime from the billing portal.
            </p>
          </>
        ) : (
          <p className="rounded-lg border bg-muted p-4 text-sm text-muted-foreground">
            Only the workspace owner can manage billing. Contact them to change the plan.
          </p>
        )}
      </div>
    </div>
  );
}
