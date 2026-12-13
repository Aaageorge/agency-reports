import {
  LayoutDashboard,
  Users,
  CreditCard,
  User,
  Bell,
  Settings,
  HelpCircle,
  FileText,
  Shield,
  MessageCircle,
  LogOut,
  Sparkles,
  Plug,
  type LucideIcon,
} from "lucide-react";
import type { Plan } from "@/lib/plan-access";

export type { Plan };

export type NavItem = {
  name: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  planRequired?: Plan;
};

export const mainNavigation: NavItem[] = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Clients", href: "/clients", icon: Users },
  { name: "Reports", href: "/reports", icon: FileText, badge: "New" },
  { name: "Templates", href: "/templates", icon: Sparkles, planRequired: "starter" },
  { name: "Billing", href: "/billing", icon: CreditCard },
  { name: "Connections", href: "/dashboard/connections", icon: Plug },
];

export const accountNavigation: NavItem[] = [
  { name: "Profile", href: "/profile", icon: User },
  { name: "Notifications", href: "/notifications", icon: Bell },
  { name: "Settings", href: "/settings", icon: Settings },
];

export const helpNavigation: NavItem[] = [
  { name: "Help Center", href: "/help", icon: HelpCircle },
  { name: "FAQ", href: "/faq", icon: MessageCircle },
  { name: "Privacy Policy", href: "/privacy", icon: Shield },
  { name: "Terms of Service", href: "/terms", icon: FileText },
];

export const footerNavigation = [
  { name: "Sign out", href: "#", icon: LogOut },
];
