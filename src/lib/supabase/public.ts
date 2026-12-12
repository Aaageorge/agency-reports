import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// Cookie-less client for public, unauthenticated pages (e.g. /client/[slug]).
// Using this instead of the cookie-based server client keeps the page
// eligible for ISR/CDN caching.
export function createPublicClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
