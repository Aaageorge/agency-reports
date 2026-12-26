import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "API Documentation" };

const ENDPOINTS = [
  {
    method: "GET",
    path: "/api/v1/clients",
    desc: "List your clients (soft-deleted excluded).",
  },
  {
    method: "GET",
    path: "/api/v1/clients/{id}",
    desc: "Client detail + connected ad accounts + last 30 days of daily metrics.",
  },
  {
    method: "GET",
    path: "/api/v1/reports/{slug}",
    desc: "Full report JSON for a published client report.",
  },
];

export default function ApiDocsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">API Documentation</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Read-only REST API for your agency data. Available on Pro (100 req/hour)
        and Agency (1,000 req/hour) plans.
      </p>

      <h2 className="mt-10 text-lg font-semibold">Authentication</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Generate a key in{" "}
        <Link href="/settings" className="text-primary underline">
          Settings → API Keys
        </Link>
        , then send it on every request:
      </p>
      <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-4 text-xs">{`Authorization: Bearer ar_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
// or
x-api-key: ar_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`}</pre>

      <h2 className="mt-10 text-lg font-semibold">Endpoints</h2>
      <div className="mt-4 space-y-3">
        {ENDPOINTS.map((e) => (
          <div key={e.path} className="rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                {e.method}
              </span>
              <code className="text-sm font-medium">{e.path.replace("{id}", "123").replace("{slug}", "acme")}</code>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{e.desc}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-semibold">Errors & rate limits</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        <li><code>401</code> — missing or invalid API key</li>
        <li><code>404</code> — resource not found (or belongs to another agency)</li>
        <li><code>429</code> — hourly quota exceeded; retry after the window resets</li>
        <li>Base URL: <code>{typeof window !== "undefined" ? window.location.origin : ""}/api/v1</code></li>
      </ul>
    </div>
  );
}
