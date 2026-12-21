import { createBrowserClient } from "@supabase/ssr";

const isSecure = process.env.NODE_ENV === "production";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        name: "sb-auth-token",
        path: "/",
        sameSite: "lax",
        secure: isSecure,
      },
    }
  );
}
