import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";

const isSecure = process.env.NODE_ENV === "production";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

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
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, {
              ...options,
              path: "/",
              sameSite: "lax",
              secure: isSecure,
              maxAge: 60 * 60 * 24 * 7,
            })
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthRoute = request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/signup") ||
    request.nextUrl.pathname.startsWith("/forgot-password") ||
    (request.nextUrl.pathname.startsWith("/auth") && !request.nextUrl.pathname.startsWith("/auth/callback"));
  const isProtected =
    request.nextUrl.pathname.startsWith("/dashboard") ||
    request.nextUrl.pathname.startsWith("/clients") ||
    request.nextUrl.pathname.startsWith("/billing") ||
    request.nextUrl.pathname.startsWith("/admin");

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  // Admin routes: require BOTH profiles.role='admin' AND an email in the
  // ADMIN_ALLOWED_EMAILS allowlist (defense in depth — either alone is
  // insufficient). Empty allowlist = fallback to role-only check for now.
  if (user && request.nextUrl.pathname.startsWith("/admin")) {
    const allowedEmails = (process.env.ADMIN_ALLOWED_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const emailAllowed = !!user.email && allowedEmails.includes(user.email.toLowerCase());

    // Fallback: if allowlist not set, use role-only check (less secure but unblocks)
    const useRoleOnly = allowedEmails.length === 0;
    if (useRoleOnly) {
      console.warn(
        "[SECURITY] ADMIN_ALLOWED_EMAILS not set — using role-only admin check. This is less secure. Set the env var."
      );
    }

    let roleAllowed = false;
    if (emailAllowed || useRoleOnly) {
      const serviceDb = createServiceClient();
      const { data: profile } = await serviceDb
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      roleAllowed = profile?.role === "admin";
    }

    if (!roleAllowed) {
      console.warn(
        `[SECURITY] Unauthorized admin access attempt: ${user.email ?? user.id}`
      );
      try {
        await createServiceClient().from("audit_log").insert({
          actor_id: user.id,
          actor_email: user.email ?? null,
          action: "admin_access_denied",
          target_type: "admin_route",
          details: { path: request.nextUrl.pathname },
          ip_address: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
          user_agent: request.headers.get("user-agent"),
        });
      } catch {
        // audit must never block the redirect
      }
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
  }

  return response;
}
