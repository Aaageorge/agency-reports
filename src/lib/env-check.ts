// Server-side environment validation. Call once at startup/request time
// from a server component or route handler. Never import from client code.

const REQUIRED_ENV = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_APP_URL",
  "TOKEN_ENCRYPTION_KEY",
] as const;

const OPTIONAL_ENV = [
  "STRIPE_SECRET_KEY",
  "NEXT_PUBLIC_STRIPE_PRICE_PRO",
  "NEXT_PUBLIC_STRIPE_PRICE_AGENCY",
  "META_APP_SECRET",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "ADMIN_ALLOWED_EMAILS",
] as const;

let checked = false;

export function checkEnv(): void {
  if (checked) return;
  checked = true;

  const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
  const missingOptional = OPTIONAL_ENV.filter((k) => !process.env[k]);

  // Service-role key must never be exposed to the client bundle.
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const leaked = Object.keys(process.env).filter((k) => {
    if (!k.startsWith("NEXT_PUBLIC_")) return false;
    const v = process.env[k];
    return !!serviceKey && !!v && v === serviceKey;
  });
  const badName = Object.keys(process.env).filter((k) =>
    k.startsWith("NEXT_PUBLIC_") && /SERVICE_ROLE|SECRET/i.test(k)
  );

  if (missing.length || leaked.length || badName.length) {
    const problems = [
      ...missing.map((k) => `missing required: ${k}`),
      ...leaked.map((k) => `service-role key exposed via ${k}`),
      ...badName.map((k) => `suspicious public env name: ${k}`),
    ];
    throw new Error(`[env-check] ${problems.join("; ")}`);
  }

  if (missingOptional.length) {
    console.warn(`[env-check] optional vars not set: ${missingOptional.join(", ")}`);
  }
}
