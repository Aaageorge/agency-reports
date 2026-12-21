import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { rateLimit, authLimiter } from "@/lib/rate-limit";
import type { NextRequest } from "next/server";

const isSecure = process.env.NODE_ENV === "production";

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, authLimiter);
  if (limited) return limited;

  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  console.log("Auth callback:", { code: !!code, origin, next });

  let response = NextResponse.next({ request });

  if (code) {
    const supabase = createServerClient(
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
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
            console.log("Setting cookies:", cookiesToSet.map(c => c.name));
            cookiesToSet.forEach(({ name, value, options }) => {
              request.cookies.set(name, value);
              response.cookies.set(name, value, {
                ...options,
                path: "/",
                sameSite: "lax",
                secure: isSecure,
                maxAge: 60 * 60 * 24 * 7,
              });
            });
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      console.log("Auth callback success");
      response = NextResponse.redirect(`${origin}${next}`);
    } else {
      console.error("Auth callback error:", error);
      response = NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`);
    }
  } else {
    console.error("Auth callback: no code");
    response = NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  return response;
}
