"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, ChevronLeft, ChevronRight, Ellipsis, Lock, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { hasAccess, type Plan } from "@/lib/plan-access";
import {
  mainNavigation,
  accountNavigation,
  helpNavigation,
  footerNavigation,
  type NavItem,
} from "@/lib/navigation";

const adminNavItem: NavItem = {
  name: "Admin Dashboard",
  href: "/admin",
  icon: ShieldCheck,
  badge: "Admin",
};

function NavLink({
  item,
  pathname,
  userPlan,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  userPlan: Plan;
  collapsed: boolean;
}) {
  const locked = item.planRequired ? !hasAccess(userPlan, item.planRequired) : false;
  const active = pathname.startsWith(item.href);
  return (
    <Link
      href={item.href}
      title={collapsed ? item.name : undefined}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        collapsed && "justify-center px-2",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      )}
    >
      <item.icon className="h-4 w-4 shrink-0" />
      {!collapsed && (
        <>
          <span className="flex-1">{item.name}</span>
          {item.badge && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
              {item.badge}
            </span>
          )}
          {locked && <Lock className="h-3 w-3" />}
        </>
      )}
      {collapsed && locked && <Lock className="absolute right-1 h-3 w-3" />}
    </Link>
  );
}

function NavSection({
  title,
  items,
  pathname,
  userPlan,
  collapsed,
  children,
}: {
  title: string;
  items: NavItem[];
  pathname: string;
  userPlan: Plan;
  collapsed: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      {!collapsed && (
        <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
      )}
      {items.map((item) => (
        <NavLink
          key={item.href}
          item={item}
          pathname={pathname}
          userPlan={userPlan}
          collapsed={collapsed}
        />
      ))}
      {children}
    </div>
  );
}

// Prestige ring around the account avatar — highest paid tier gets gold,
// then silver, then copper; free plans get no frame.
const PLAN_FRAME: Partial<Record<Plan, string>> = {
  agency:
    "bg-gradient-to-tr from-yellow-200 via-amber-400 to-yellow-600 shadow-[0_0_12px_rgba(251,191,36,0.45)]",
  pro: "bg-gradient-to-tr from-slate-200 via-slate-400 to-slate-500",
  starter: "bg-gradient-to-tr from-amber-600 via-orange-700 to-amber-900",
};

function PlanAvatar({
  email,
  plan,
  avatarUrl,
}: {
  email: string;
  plan: Plan;
  avatarUrl?: string | null;
}) {
  const frame = PLAN_FRAME[plan];
  return (
    <div className={cn("shrink-0 rounded-full", frame && "bg-gradient-to-tr p-[2.5px]", frame)}>
      <div className="h-9 w-9 overflow-hidden rounded-full bg-primary/10">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm font-bold text-primary">
            {email.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );
}

export function AppShell({
  children,
  userPlan = "free",
  userEmail = "",
  avatarUrl = null,
  needsAgencyName = false,
  isAdmin = false,
}: {
  children: React.ReactNode;
  userPlan?: Plan;
  userEmail?: string;
  avatarUrl?: string | null;
  needsAgencyName?: boolean;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [agencyPromptDismissed, setAgencyPromptDismissed] = useState(false);

  // Restore persisted dismiss state (survives refreshes/navigation)
  useEffect(() => {
    try {
      if (localStorage.getItem("agency-name-banner-dismissed") === "1") {
        setAgencyPromptDismissed(true);
      }
    } catch {
      // localStorage unavailable (private mode) — banner just won't persist
    }
  }, []);
  const SignOutIcon = footerNavigation[0].icon;
  const accountItems = accountNavigation;

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  async function handleSignOut() {
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "sticky top-0 hidden h-screen flex-col border-r bg-card transition-all duration-300 md:flex",
          collapsed ? "w-20" : "w-60"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b",
            collapsed ? "justify-center px-2" : "justify-between px-4"
          )}
        >
          <Link href="/dashboard" className="flex items-center gap-2 font-bold">
            {collapsed ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/brand/logo-icon.svg" alt="Agency Reports" className="h-7 w-7 shrink-0" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/brand/logo.svg" alt="Agency Reports" className="h-8 w-auto" />
            )}
          </Link>
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setCollapsed(true)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
        </div>
        {collapsed && (
          <div className="flex justify-center border-b py-2">
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCollapsed(false)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {!collapsed && userEmail && (
          <div className="border-b p-4">
            <div className="flex items-center gap-3">
              <PlanAvatar email={userEmail} plan={userPlan} avatarUrl={avatarUrl} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{userEmail}</span>
                  {isAdmin && (
                    <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Admin
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <nav className="flex-1 space-y-4 overflow-y-auto p-4">
          <NavSection title="Main" items={mainNavigation} pathname={pathname} userPlan={userPlan} collapsed={collapsed} />
          {isAdmin && (
            <div className="space-y-1">
              {!collapsed && (
                <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Admin
                </p>
              )}
              <Link
                href="/admin"
                title={collapsed ? "Admin Dashboard" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-2",
                  pathname.startsWith("/admin")
                    ? "bg-amber-500 text-white"
                    : "text-amber-600 hover:bg-amber-50 hover:text-amber-700 dark:text-amber-400 dark:hover:bg-amber-950/40 dark:hover:text-amber-300"
                )}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {!collapsed && (
                  <>
                    <span className="flex-1">Admin Dashboard</span>
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-600 dark:text-amber-400">
                      Admin
                    </span>
                  </>
                )}
              </Link>
            </div>
          )}
          <NavSection title="Account" items={accountItems} pathname={pathname} userPlan={userPlan} collapsed={collapsed}>
            <Button
              variant="ghost"
              className={cn(
                "w-full justify-start text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40",
                collapsed && "justify-center px-2"
              )}
              onClick={handleSignOut}
              title={collapsed ? "Sign out" : undefined}
            >
              <SignOutIcon className="h-4 w-4" />
              {!collapsed && footerNavigation[0].name}
            </Button>
          </NavSection>
          <NavSection title="Help" items={helpNavigation} pathname={pathname} userPlan={userPlan} collapsed={collapsed} />
        </nav>
        <div className="border-t p-3">
          {!collapsed && (
            <p className="text-center text-xs text-muted-foreground">
              © {new Date().getFullYear()} Agency Reports
            </p>
          )}
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-background/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2 font-bold md:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo.svg" alt="Agency Reports" className="h-8 w-auto" />
          </div>
          <div className="hidden items-center gap-2 md:flex" />
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" asChild aria-label="Notifications">
              <Link href="/notifications" className={cn(pathname.startsWith("/notifications") && "bg-accent")}>
                <Bell className="h-4 w-4" />
              </Link>
            </Button>
            <ThemeToggle />
            <Button variant="outline" size="sm" className="md:hidden" onClick={handleSignOut}>
              <SignOutIcon className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:p-6 md:pb-6">
          {needsAgencyName && !agencyPromptDismissed && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                You haven&rsquo;t set your agency name yet — add it so your reports look professional.
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <Link
                  href="/profile"
                  className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
                >
                  Set name
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setAgencyPromptDismissed(true);
                    try {
                      localStorage.setItem("agency-name-banner-dismissed", "1");
                    } catch {}
                  }}
                  className="rounded-md px-2 py-1.5 text-xs text-amber-800/70 transition-colors hover:text-amber-900 dark:text-amber-300/70 dark:hover:text-amber-200"
                >
                  Dismiss
                </button>
              </span>
            </div>
          )}
          {children}
        </main>

        {/* Mobile bottom navigation */}
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
          <div className="flex h-16 items-stretch">
            {[...mainNavigation.slice(0, 3), { name: "More", href: "#more", icon: Ellipsis }].map(
              (item) => {
                const isMore = item.href === "#more";
                const locked = !isMore && item.planRequired ? !hasAccess(userPlan, item.planRequired) : false;
                const active = !isMore && pathname.startsWith(item.href);
                const cls = cn(
                  "relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-all active:scale-95",
                  active || (isMore && moreOpen) ? "text-primary" : "text-muted-foreground"
                );
                const inner = (
                  <>
                    {active && (
                      <span className="absolute top-1.5 h-1 w-8 rounded-full bg-primary" />
                    )}
                    <span
                      className={cn(
                        "relative flex h-8 w-14 items-center justify-center rounded-full transition-colors",
                        active && "bg-primary/10"
                      )}
                    >
                      <item.icon className="h-5 w-5" />
                      {locked && <Lock className="absolute -right-0.5 -top-0.5 h-3 w-3 text-muted-foreground" />}
                    </span>
                    <span className="max-w-full truncate px-1">{item.name}</span>
                  </>
                );
                return isMore ? (
                  <button key="more" type="button" onClick={() => setMoreOpen(true)} className={cls}>
                    {inner}
                  </button>
                ) : (
                  <Link key={item.href} href={item.href} className={cls}>
                    {inner}
                  </Link>
                );
              }
            )}
          </div>
        </nav>

        {/* Mobile "More" sheet */}
        {moreOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="absolute inset-0 animate-in bg-black/50 backdrop-blur-sm fade-in-0 duration-200"
              onClick={() => setMoreOpen(false)}
            />
            <div className="absolute inset-x-0 bottom-0 max-h-[85vh] animate-in overflow-y-auto rounded-t-3xl border-t bg-background pb-[env(safe-area-inset-bottom)] shadow-2xl slide-in-from-bottom duration-300">
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-muted" />
              {userEmail && (
                <div className="flex items-center gap-3 border-b px-5 py-4">
                  <PlanAvatar email={userEmail} plan={userPlan} avatarUrl={avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{userEmail}</span>
                      {isAdmin && (
                        <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          Admin
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-1 p-3">
                {[
                  ...mainNavigation.slice(3),
                  ...(isAdmin ? [adminNavItem] : []),
                  ...accountItems,
                  ...helpNavigation,
                ].map(
                  (item) => {
                    const locked = item.planRequired ? !hasAccess(userPlan, item.planRequired) : false;
                    const active = pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors active:bg-accent",
                          active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-accent"
                        )}
                      >
                        <item.icon className="h-5 w-5 shrink-0" />
                        <span className="flex-1">{item.name}</span>
                        {item.badge && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                            {item.badge}
                          </span>
                        )}
                        {locked && <Lock className="h-4 w-4 text-muted-foreground" />}
                      </Link>
                    );
                  }
                )}
              </div>
              <div className="border-t p-3">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    handleSignOut();
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 active:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <SignOutIcon className="h-5 w-5 shrink-0" />
                  {footerNavigation[0].name}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
