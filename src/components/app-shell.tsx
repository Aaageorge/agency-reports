"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BarChart3, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { hasAccess, type Plan } from "@/lib/plan-access";
import { getPlan } from "@/lib/plans";
import {
  mainNavigation,
  accountNavigation,
  helpNavigation,
  footerNavigation,
  type NavItem,
} from "@/lib/navigation";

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

export function AppShell({
  children,
  userPlan = "free",
  userEmail = "",
}: {
  children: React.ReactNode;
  userPlan?: Plan;
  userEmail?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const planName = getPlan(userPlan)?.name ?? "Free";
  const SignOutIcon = footerNavigation[0].icon;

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
            <BarChart3 className="h-5 w-5 shrink-0 text-primary" />
            {!collapsed && <span>AgencyReports</span>}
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
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
                {userEmail.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{userEmail}</div>
                <div className="text-xs capitalize text-muted-foreground">{planName} plan</div>
              </div>
            </div>
          </div>
        )}

        <nav className="flex-1 space-y-4 overflow-y-auto p-4">
          <NavSection title="Main" items={mainNavigation} pathname={pathname} userPlan={userPlan} collapsed={collapsed} />
          <NavSection title="Account" items={accountNavigation} pathname={pathname} userPlan={userPlan} collapsed={collapsed}>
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
              © {new Date().getFullYear()} AgencyReports
            </p>
          )}
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b px-6">
          <div className="flex items-center gap-2 font-bold md:hidden">
            <BarChart3 className="h-5 w-5 text-primary" />
            AgencyReports
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <span className="text-sm capitalize text-muted-foreground">{planName} plan</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="outline" size="sm" className="md:hidden" onClick={handleSignOut}>
              <SignOutIcon className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="flex-1 overflow-auto p-6">{children}</main>
        <nav className="flex border-t md:hidden">
          {mainNavigation.map((item) => {
            const locked = item.planRequired ? !hasAccess(userPlan, item.planRequired) : false;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-1 items-center justify-center gap-2 py-3 text-sm font-medium",
                  pathname.startsWith(item.href) ? "text-primary" : "text-muted-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {locked && <Lock className="h-3 w-3" />}
                <span className="hidden sm:inline">{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
