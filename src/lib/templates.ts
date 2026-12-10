import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Search,
  Share2,
  DollarSign,
  LayoutDashboard,
  Target,
  FileText,
  ShoppingCart,
  GitMerge,
  Palette,
} from "lucide-react";
import type { Plan } from "@/lib/plan-access";

export interface Template {
  id: string;
  name: string;
  category: string;
  requiredPlan: Plan;
  description: string;
  icon: LucideIcon;
  fields: string[];
}

export const TEMPLATES: Template[] = [
  {
    id: "basic-monthly",
    name: "Basic Monthly Report",
    category: "Executive",
    requiredPlan: "free",
    description: "Simple monthly overview",
    icon: BarChart3,
    fields: ["Overview", "Key Metrics", "Summary", "Recommendations"],
  },
  {
    id: "seo-performance",
    name: "SEO Performance",
    category: "SEO",
    requiredPlan: "starter",
    description: "Complete SEO analysis",
    icon: Search,
    fields: ["Organic Traffic", "Keywords", "Backlinks", "Technical SEO", "Recommendations"],
  },
  {
    id: "social-media",
    name: "Social Media Analytics",
    category: "Social",
    requiredPlan: "starter",
    description: "All social platforms",
    icon: Share2,
    fields: ["Platform Overview", "Engagement", "Growth", "Top Posts", "Recommendations"],
  },
  {
    id: "ppc-campaign",
    name: "PPC Campaign Report",
    category: "PPC",
    requiredPlan: "starter",
    description: "Ad performance metrics",
    icon: DollarSign,
    fields: ["Campaign Overview", "Ad Performance", "Budget", "ROI", "Recommendations"],
  },
  {
    id: "executive-dashboard",
    name: "Executive Dashboard",
    category: "Executive",
    requiredPlan: "starter",
    description: "High-level overview",
    icon: LayoutDashboard,
    fields: ["Executive Summary", "KPIs", "Revenue", "Growth", "Strategic Recommendations"],
  },
  {
    id: "competitor-analysis",
    name: "Competitor Analysis",
    category: "SEO",
    requiredPlan: "pro",
    description: "Track competitors",
    icon: Target,
    fields: ["Market Overview", "Competitor Comparison", "Strengths", "Weaknesses", "Opportunities"],
  },
  {
    id: "content-marketing",
    name: "Content Marketing",
    category: "Content",
    requiredPlan: "pro",
    description: "Content performance",
    icon: FileText,
    fields: ["Content Overview", "Top Performing", "Engagement", "SEO Impact", "Content Calendar"],
  },
  {
    id: "ecommerce-report",
    name: "E-commerce Report",
    category: "E-commerce",
    requiredPlan: "pro",
    description: "Sales & conversions",
    icon: ShoppingCart,
    fields: ["Sales Overview", "Conversion Rate", "Top Products", "Customer Journey", "Recommendations"],
  },
  {
    id: "multi-channel",
    name: "Multi-Channel Attribution",
    category: "Advanced",
    requiredPlan: "pro",
    description: "Cross-channel insights",
    icon: GitMerge,
    fields: ["Channel Overview", "Attribution Model", "Performance by Channel", "ROI", "Optimization"],
  },
  {
    id: "custom-white-label",
    name: "Custom White-Label",
    category: "Custom",
    requiredPlan: "agency",
    description: "Fully branded template",
    icon: Palette,
    fields: ["Custom Sections", "Branding", "Metrics", "Analysis", "Recommendations"],
  },
];
