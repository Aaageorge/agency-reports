"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HelpCircle, X, MessageCircleQuestion, BookOpen, Code2, LifeBuoy } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/faq", label: "Frequently asked questions", icon: MessageCircleQuestion },
  { href: "/help", label: "Help center", icon: BookOpen },
  { href: "/api-docs", label: "API documentation", icon: Code2 },
  { href: "/settings?tab=support", label: "Contact support (in-app ticket)", icon: LifeBuoy },
];

// Floating "?" button — quick links to help + the in-app support form.
// Sits above the Tawk.to bubble and the mobile bottom nav.
export function SupportWidget() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={ref} className="fixed bottom-24 right-4 z-40 md:bottom-6 md:right-6">
      {open && (
        <div className="absolute bottom-14 right-0 w-72 animate-in overflow-hidden rounded-xl border bg-popover shadow-xl slide-in-from-bottom-2 fade-in-0 duration-200">
          <div className="border-b px-4 py-3">
            <div className="text-sm font-semibold">Need help?</div>
            <div className="text-xs text-muted-foreground">
              Pro replies within 24h · Agency within 4h
            </div>
          </div>
          <ul className="p-1.5">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-accent"
                >
                  <l.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Help & support"
        className={cn(
          "flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95",
          open ? "bg-foreground text-background" : "bg-primary text-primary-foreground"
        )}
      >
        {open ? <X className="h-5 w-5" /> : <HelpCircle className="h-5 w-5" />}
      </button>
    </div>
  );
}
