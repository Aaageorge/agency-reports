"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

declare global {
  interface Window {
    Tawk_API?: Record<string, unknown>;
    Tawk_LoadStart?: Date;
  }
}

// Routes where the chat widget should not appear.
const EXCLUDED_PREFIXES = ["/login", "/signup", "/billing", "/client", "/demo"];

export function TawkChat() {
  const pathname = usePathname();
  const excluded = EXCLUDED_PREFIXES.some((p) => pathname.startsWith(p));

  useEffect(() => {
    if (excluded || typeof window === "undefined") return;
    if (document.querySelector('script[src*="embed.tawk.to"]')) return;

    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = new Date();

    const s1 = document.createElement("script");
    const s0 = document.getElementsByTagName("script")[0];
    s1.async = true;
    s1.src = "https://embed.tawk.to/6b2707d1fe041544077a2ee6/1ka87d3dl";
    s1.charset = "UTF-8";
    s1.setAttribute("crossorigin", "*");
    s0.parentNode?.insertBefore(s1, s0);
  }, [excluded, pathname]);

  // If the widget is already loaded and the user navigates to an excluded
  // route client-side, hide/show it via the Tawk.to JS API.
  useEffect(() => {
    const api = window.Tawk_API as { hideWidget?: () => void; showWidget?: () => void } | undefined;
    if (!api?.hideWidget) return;
    if (excluded) api.hideWidget();
    else api.showWidget?.();
  }, [excluded]);

  return null;
}
