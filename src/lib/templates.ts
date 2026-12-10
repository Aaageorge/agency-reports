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

export interface TemplateSection {
  title: string;
  description: string;
  metrics: string[];
  charts: string[];
  insights: string[];
}

export interface Template {
  id: string;
  name: string;
  category: string;
  requiredPlan: Plan;
  description: string;
  icon: LucideIcon;
  sections: TemplateSection[];
}

const s = (
  title: string,
  description: string,
  metrics: string[],
  charts: string[],
  insights: string[]
): TemplateSection => ({ title, description, metrics, charts, insights });

export const TEMPLATES: Template[] = [
  {
    id: "basic-monthly",
    name: "Basic Monthly Report",
    category: "Executive",
    requiredPlan: "free",
    description: "Simple monthly overview for small businesses",
    icon: BarChart3,
    sections: [
      s("Executive Summary", "High-level overview of monthly performance", ["Total Sessions", "Total Users", "Total Revenue", "Total Conversions"], ["Monthly Trend Line", "Revenue vs Spend"], ["Month-over-month growth", "Key achievements", "Areas for improvement"]),
      s("Traffic Overview", "Website traffic analysis", ["Sessions", "Users", "Pageviews", "Bounce Rate", "Avg Session Duration"], ["Daily Traffic", "Traffic by Source"], ["Traffic trends", "Peak days", "Traffic sources breakdown"]),
      s("Performance Metrics", "Key performance indicators", ["Conversions", "Conversion Rate", "Revenue", "ROI"], ["Conversion Funnel", "Revenue Trend"], ["Top performing channels", "Conversion optimization opportunities"]),
    ],
  },
  {
    id: "seo-performance",
    name: "SEO Performance",
    category: "SEO",
    requiredPlan: "starter",
    description: "Complete SEO analysis with keyword tracking and technical audit",
    icon: Search,
    sections: [
      s("SEO Overview", "Overall SEO health and performance", ["Organic Traffic", "Organic Conversions", "Keyword Rankings", "Domain Authority", "Backlinks"], ["Organic Traffic Trend", "Keyword Distribution", "Backlink Growth"], ["SEO score", "Top improvements needed", "Competitor comparison"]),
      s("Keyword Analysis", "Detailed keyword performance tracking", ["Total Keywords", "Keywords in Top 10", "Keywords in Top 100", "Keyword Gains", "Keyword Losses"], ["Keyword Rankings Over Time", "Keyword Distribution by Position", "Top Performing Keywords"], ["Best performing keywords", "Keywords to optimize", "New keyword opportunities"]),
      s("Technical SEO Audit", "Website technical health analysis", ["Page Speed Score", "Mobile Usability", "Crawl Errors", "Index Coverage", "Core Web Vitals"], ["Technical Issues Breakdown", "Page Speed Metrics", "Mobile vs Desktop Performance"], ["Critical issues to fix", "Technical recommendations", "Priority actions"]),
      s("Backlink Analysis", "Backlink profile and quality assessment", ["Total Backlinks", "Referring Domains", "Domain Rating", "New Backlinks", "Lost Backlinks"], ["Backlink Growth Over Time", "Top Referring Domains", "Backlink Quality Distribution"], ["High-quality backlinks", "Toxic backlinks to disavow", "Link building opportunities"]),
      s("Content Performance", "SEO content effectiveness analysis", ["Top Pages by Traffic", "Top Pages by Keywords", "Content Engagement", "Content ROI"], ["Top Performing Pages", "Content Traffic Distribution", "Content Engagement Metrics"], ["Best performing content", "Content gaps", "Content optimization opportunities"]),
    ],
  },
  {
    id: "social-media",
    name: "Social Media Analytics",
    category: "Social",
    requiredPlan: "starter",
    description: "Comprehensive social media performance across all platforms",
    icon: Share2,
    sections: [
      s("Social Media Overview", "Overall social media performance summary", ["Total Followers", "Total Reach", "Total Engagement", "Engagement Rate", "Total Posts"], ["Follower Growth", "Engagement Over Time", "Reach by Platform"], ["Overall social health", "Best performing platform", "Growth trends"]),
      s("Platform Breakdown", "Performance analysis per social platform", ["Facebook Metrics", "Instagram Metrics", "Twitter Metrics", "LinkedIn Metrics", "TikTok Metrics"], ["Platform Comparison", "Engagement by Platform", "Follower Growth by Platform"], ["Best platform for engagement", "Platform-specific recommendations", "Resource allocation"]),
      s("Content Performance", "Top performing posts and content analysis", ["Top Posts by Engagement", "Top Posts by Reach", "Content Type Performance", "Best Posting Times"], ["Top 10 Posts", "Content Type Breakdown", "Engagement by Time of Day"], ["Best content types", "Optimal posting schedule", "Content themes that work"]),
      s("Audience Insights", "Audience demographics and behavior", ["Audience Demographics", "Geographic Distribution", "Active Hours", "Audience Growth"], ["Audience Demographics", "Geographic Heatmap", "Active Hours Heatmap"], ["Target audience profile", "Geographic opportunities", "Best times to post"]),
      s("Campaign Performance", "Social media campaign analysis", ["Campaign Reach", "Campaign Engagement", "Campaign Conversions", "Campaign ROI", "Cost per Result"], ["Campaign Comparison", "Campaign Performance Over Time", "Campaign ROI"], ["Best performing campaigns", "Campaign optimization tips", "Budget allocation recommendations"]),
    ],
  },
  {
    id: "ppc-campaign",
    name: "PPC Campaign Report",
    category: "PPC",
    requiredPlan: "starter",
    description: "Paid advertising performance across Google Ads, Facebook Ads, and more",
    icon: DollarSign,
    sections: [
      s("PPC Overview", "Overall paid advertising performance", ["Total Spend", "Total Revenue", "ROAS", "Total Clicks", "Total Impressions", "CTR", "CPC", "CPA"], ["Spend vs Revenue", "ROAS Trend", "Performance Over Time"], ["Overall campaign health", "Best performing channel", "Budget efficiency"]),
      s("Google Ads Performance", "Google Ads campaign analysis", ["Google Spend", "Google Revenue", "Google ROAS", "Google Clicks", "Google Conversions", "Quality Score"], ["Google Ads Performance", "Keyword Performance", "Ad Group Comparison"], ["Top performing keywords", "Ad copy recommendations", "Bid optimization opportunities"]),
      s("Facebook Ads Performance", "Facebook and Instagram Ads analysis", ["Facebook Spend", "Facebook Revenue", "Facebook ROAS", "Facebook Reach", "Facebook CTR", "Frequency"], ["Facebook Ads Performance", "Audience Performance", "Creative Performance"], ["Best performing audiences", "Creative recommendations", "Placement optimization"]),
      s("Campaign Analysis", "Individual campaign performance breakdown", ["Campaign Spend", "Campaign Revenue", "Campaign ROAS", "Campaign CTR", "Campaign CPA"], ["Campaign Comparison", "Campaign Performance Over Time", "Campaign ROI"], ["Top campaigns", "Underperforming campaigns", "Budget reallocation recommendations"]),
      s("Ad Creative Analysis", "Ad creative performance and optimization", ["Top Ads by CTR", "Top Ads by Conversion", "Creative Engagement", "Creative Fatigue"], ["Ad Creative Performance", "Creative Type Comparison", "Creative Lifecycle"], ["Best performing creatives", "Creative refresh recommendations", "A/B test opportunities"]),
    ],
  },
  {
    id: "executive-dashboard",
    name: "Executive Dashboard",
    category: "Executive",
    requiredPlan: "starter",
    description: "High-level business metrics for C-suite and stakeholders",
    icon: LayoutDashboard,
    sections: [
      s("Business Overview", "Key business metrics at a glance", ["Total Revenue", "Total Profit", "Customer Acquisition Cost", "Lifetime Value", "Churn Rate", "MRR", "ARR"], ["Revenue Trend", "Profit Margin", "Key Metrics Dashboard"], ["Business health score", "Growth trajectory", "Key risks and opportunities"]),
      s("Financial Performance", "Detailed financial analysis", ["Revenue by Channel", "Revenue by Product", "Profit Margins", "Cash Flow", "Burn Rate"], ["Revenue Breakdown", "Profit Trend", "Cash Flow Analysis"], ["Revenue drivers", "Cost optimization opportunities", "Financial forecasts"]),
      s("Customer Metrics", "Customer acquisition and retention analysis", ["New Customers", "Customer Retention Rate", "NPS", "Customer Satisfaction", "Average Order Value"], ["Customer Growth", "Retention Cohorts", "NPS Trend"], ["Customer health", "Retention strategies", "Upsell opportunities"]),
      s("Marketing Performance", "Marketing ROI and effectiveness", ["Marketing Spend", "Marketing ROI", "Cost per Acquisition", "Lead Generation", "Conversion Rate"], ["Marketing ROI", "Channel Performance", "Funnel Analysis"], ["Best marketing channels", "Budget optimization", "Campaign recommendations"]),
      s("Strategic Recommendations", "Data-driven strategic insights", ["Growth Opportunities", "Risk Factors", "Competitive Position", "Market Trends"], ["SWOT Analysis", "Competitive Landscape", "Market Trends"], ["Strategic priorities", "Action items", "Long-term recommendations"]),
    ],
  },
  {
    id: "competitor-analysis",
    name: "Competitor Analysis",
    category: "SEO",
    requiredPlan: "pro",
    description: "Deep competitive intelligence and market positioning",
    icon: Target,
    sections: [
      s("Competitive Overview", "Market position and competitive landscape", ["Market Share", "Competitor Count", "Competitive Intensity", "Your Position"], ["Market Share Distribution", "Competitive Landscape Map", "Position Over Time"], ["Market position", "Competitive threats", "Opportunities"]),
      s("Competitor Profiles", "Detailed analysis of top competitors", ["Competitor Traffic", "Competitor Keywords", "Competitor Backlinks", "Competitor Content"], ["Competitor Comparison", "Traffic Comparison", "Keyword Overlap"], ["Competitor strengths", "Competitor weaknesses", "Gaps to exploit"]),
      s("Keyword Gap Analysis", "Keywords competitors rank for that you don't", ["Keyword Gaps", "Shared Keywords", "Unique Keywords", "Keyword Opportunities"], ["Keyword Gap Visualization", "Keyword Overlap", "Opportunity Keywords"], ["High-value keyword opportunities", "Quick wins", "Long-term targets"]),
      s("Content Gap Analysis", "Content opportunities based on competitor analysis", ["Content Gaps", "Top Competitor Content", "Content Performance", "Content Opportunities"], ["Content Gap Map", "Content Performance Comparison", "Topic Clusters"], ["Content opportunities", "Content strategy recommendations", "Priority topics"]),
      s("Backlink Gap Analysis", "Link building opportunities from competitor backlinks", ["Backlink Gaps", "Shared Backlinks", "Unique Backlinks", "Link Opportunities"], ["Backlink Gap Visualization", "Link Quality Comparison", "Link Building Opportunities"], ["High-value link opportunities", "Link building strategy", "Priority targets"]),
    ],
  },
  {
    id: "content-marketing",
    name: "Content Marketing",
    category: "Content",
    requiredPlan: "pro",
    description: "Content performance, SEO impact, and engagement analysis",
    icon: FileText,
    sections: [
      s("Content Overview", "Overall content marketing performance", ["Total Content Pieces", "Total Traffic", "Total Engagement", "Content ROI", "Avg Time on Page"], ["Content Performance Trend", "Traffic by Content Type", "Engagement Over Time"], ["Content health score", "Best content types", "ROI analysis"]),
      s("Top Performing Content", "Analysis of best performing content pieces", ["Top Posts by Traffic", "Top Posts by Engagement", "Top Posts by Conversions", "Top Posts by Shares"], ["Top 20 Content Pieces", "Performance Distribution", "Content Lifecycle"], ["Success patterns", "Content themes that work", "Repurposing opportunities"]),
      s("Content SEO Performance", "SEO impact of content marketing efforts", ["Organic Traffic from Content", "Keywords Ranked", "Backlinks Earned", "Content Authority"], ["SEO Performance Trend", "Keyword Growth", "Backlink Growth"], ["SEO opportunities", "Content optimization needs", "Keyword targets"]),
      s("Content Engagement", "Audience engagement with content", ["Avg Engagement Rate", "Comments", "Shares", "Time on Page", "Bounce Rate"], ["Engagement by Content Type", "Engagement Over Time", "Audience Behavior"], ["Engagement drivers", "Content format preferences", "Audience insights"]),
      s("Content Calendar & Planning", "Content planning and performance forecasting", ["Content Published", "Content Planned", "Content Performance Forecast", "Content ROI Projection"], ["Content Calendar", "Performance Forecast", "Resource Allocation"], ["Content strategy recommendations", "Publishing schedule optimization", "Resource planning"]),
    ],
  },
  {
    id: "ecommerce-report",
    name: "E-commerce Report",
    category: "E-commerce",
    requiredPlan: "pro",
    description: "Sales, conversions, and customer journey analysis for online stores",
    icon: ShoppingCart,
    sections: [
      s("E-commerce Overview", "Overall online store performance", ["Total Revenue", "Total Orders", "Average Order Value", "Conversion Rate", "Cart Abandonment Rate"], ["Revenue Trend", "Orders Over Time", "Conversion Funnel"], ["Store health score", "Growth trends", "Key opportunities"]),
      s("Product Performance", "Individual product sales and performance analysis", ["Top Products by Revenue", "Top Products by Units", "Product Conversion Rate", "Product Views"], ["Product Performance Comparison", "Revenue by Product", "Product Trends"], ["Best sellers", "Underperforming products", "Inventory recommendations"]),
      s("Customer Journey", "Analysis of customer purchase journey", ["Traffic Sources", "Add to Cart Rate", "Checkout Completion Rate", "Purchase Rate"], ["Customer Journey Funnel", "Drop-off Points", "Conversion by Channel"], ["Funnel optimization opportunities", "Checkout improvements", "Channel effectiveness"]),
      s("Customer Analysis", "Customer demographics and behavior", ["New vs Returning Customers", "Customer Lifetime Value", "Repeat Purchase Rate", "Average Order Value"], ["Customer Segments", "LTV Analysis", "Purchase Behavior"], ["Customer segments", "Retention strategies", "Upsell opportunities"]),
      s("Marketing & Promotions", "Marketing campaign and promotion effectiveness", ["Campaign Revenue", "Promotion Performance", "Discount Impact", "Marketing ROI"], ["Campaign Performance", "Promotion Impact", "Marketing ROI"], ["Best campaigns", "Promotion optimization", "Marketing budget allocation"]),
    ],
  },
  {
    id: "multi-channel",
    name: "Multi-Channel Attribution",
    category: "Advanced",
    requiredPlan: "pro",
    description: "Cross-channel performance and attribution modeling",
    icon: GitMerge,
    sections: [
      s("Attribution Overview", "Multi-channel attribution analysis", ["Total Conversions", "Total Revenue", "Attribution Model", "Channel Contribution"], ["Attribution Model Comparison", "Channel Contribution", "Customer Journey Paths"], ["Best attribution model", "Channel effectiveness", "Budget allocation"]),
      s("Channel Performance", "Performance analysis across all marketing channels", ["Channel Revenue", "Channel Conversions", "Channel ROI", "Channel CPA", "Channel ROAS"], ["Channel Comparison", "Channel Performance Over Time", "Channel ROI"], ["Best channels", "Underperforming channels", "Optimization opportunities"]),
      s("Customer Journey Analysis", "Multi-touch customer journey mapping", ["Touchpoints per Conversion", "Journey Length", "First Touch", "Last Touch", "Assisted Conversions"], ["Customer Journey Map", "Touchpoint Analysis", "Conversion Paths"], ["Common journey patterns", "Key touchpoints", "Journey optimization"]),
      s("Attribution Models Comparison", "Comparison of different attribution models", ["First-Touch Attribution", "Last-Touch Attribution", "Linear Attribution", "Time-Decay Attribution", "Position-Based Attribution"], ["Model Comparison", "Credit Distribution", "Model Impact"], ["Best model for your business", "Model recommendations", "Credit allocation"]),
      s("Optimization Recommendations", "Data-driven optimization strategies", ["Budget Reallocation Opportunities", "Channel Synergies", "Cross-Sell Opportunities"], ["Optimization Impact", "Budget Scenarios", "ROI Projections"], ["Budget optimization", "Channel strategy", "Growth opportunities"]),
    ],
  },
  {
    id: "custom-white-label",
    name: "Custom White-Label",
    category: "Custom",
    requiredPlan: "agency",
    description: "Fully customizable branded report with your agency identity",
    icon: Palette,
    sections: [
      s("Custom Executive Summary", "Fully branded executive summary with your agency insights", ["Custom KPIs", "Custom Metrics", "Custom Goals", "Custom Benchmarks"], ["Custom Charts", "Branded Visualizations", "White-Label Graphics"], ["Custom Analysis", "Branded Recommendations", "Agency Insights"]),
      s("Custom Data Sections", "Fully customizable data sections with your branding", ["Any Metrics", "Custom Calculations", "Custom Formulas"], ["Any Chart Type", "Custom Visualizations", "Branded Design"], ["Custom Analysis", "Tailored Recommendations", "Client-Specific Insights"]),
      s("Branded Presentation", "Complete white-label branding throughout the report", ["Your Logo", "Your Colors", "Your Fonts", "Your Domain"], ["Branded Charts", "Custom Themes", "White-Label Design"], ["Professional Presentation", "Brand Consistency", "Client Experience"]),
      s("Custom Recommendations", "Tailored strategic recommendations with your branding", ["Custom Strategies", "Custom Action Items", "Custom Roadmaps"], ["Custom Visualizations", "Branded Graphics", "Professional Layout"], ["Strategic Guidance", "Actionable Steps", "Long-term Vision"]),
      s("Appendix & Supporting Data", "Detailed supporting data and methodology", ["Data Sources", "Methodology", "Assumptions", "Limitations"], ["Supporting Charts", "Data Tables", "Technical Details"], ["Transparency", "Credibility", "Professional Documentation"]),
    ],
  },
];

export function getTemplate(id: string | null | undefined): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

/** Section titles for report creation (backward-compatible with `fields`). */
export function templateFields(t: Template): string[] {
  return t.sections.map((s) => s.title);
}
