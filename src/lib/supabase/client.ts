import { createBrowserClient } from "@supabase/ssr";

const isSecure = process.env.NODE_ENV === "production";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        name: "sb",
        path: "/",
        sameSite: "lax",
        secure: isSecure,
        maxAge: 60 * 60 * 24 * 7, // 7 days
      },
    }
  );
}
