export interface Client {
  id: string;
  agency_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  is_published: boolean;
  template_id: string | null;
  template_sections:
    | {
        title: string;
        order: number;
        content?: string;
        description?: string;
        metrics?: string[];
        charts?: string[];
        insights?: string[];
        summary?: string;
        keyFindings?: string[];
        recommendations?: string[];
      }[]
    | null;
  templates_applied?: {
    template_id: string;
    template_sections: {
      title: string;
      order: number;
      content?: string;
      description?: string;
      metrics?: string[];
      charts?: string[];
      insights?: string[];
      summary?: string;
      keyFindings?: string[];
      recommendations?: string[];
    }[];
    created_at?: string;
  }[] | null;
  created_at: string;
}

export interface MetricsDaily {
  client_id: string;
  date: string;
  sessions: number;
  users: number;
  pageviews: number;
  conversions: number;
  revenue: number;
  spend: number;
}

export interface MetricsBreakdown {
  client_id: string;
  date: string;
  kind: "source" | "page";
  name: string;
  value: number;
}

// One connected ad/analytics platform, aggregated across the client's
// integrations of that type (from integration_metrics_daily).
export interface PlatformReport {
  platform: string; // meta_ads | facebook_page | instagram | ...
  label: string; // "Meta Ads", "Facebook Page", "Instagram"
  totals: Record<string, number>;
  overTime: { date: string; metrics: Record<string, number> }[];
}

// Per-campaign totals aggregated from campaign_metrics_daily — used by
// the Monday Signal to name the cheapest and most expensive campaigns.
export interface CampaignReport {
  name: string;
  spend: number;
  conversions: number;
}

export interface PublicReportData {
  client: {
    agency_id?: string;
    agency_name?: string | null;
    name: string;
    slug: string;
    logo_url: string | null;
    primary_color: string;
    secondary_color: string;
  };
  totals: {
    sessions: number;
    users: number;
    conversions: number;
    revenue: number;
    conversionRate: number;
  };
  // Aggregated ad metrics from connected integrations (absent when none).
  ads?: {
    spend: number;
    impressions: number;
    clicks: number;
    reach: number;
  };
  // Daily ad metrics for the spend-over-time chart (Meta Ads integrations).
  adsOverTime?: {
    date: string;
    spend: number;
    impressions: number;
    clicks: number;
    reach: number;
  }[];
  // Per-platform aggregates (only platforms with data are included).
  platforms?: PlatformReport[];
  // Per-campaign aggregates (Meta Ads only; absent when no campaign data).
  campaigns?: CampaignReport[];
  trafficOverTime: { date: string; sessions: number; users: number }[];
  trafficSources: { name: string; value: number }[];
  topPages: { name: string; views: number }[];
  lastUpdated: string;
  dateRange?: { from: string; to: string };
  templateId?: string | null;
  templates?: { index: number; id: string | null; name: string }[];
  sections?: {
    title: string;
    content: string;
    description?: string;
    metrics?: string[];
    charts?: string[];
    insights?: string[];
    summary?: string;
    keyFindings?: string[];
    recommendations?: string[];
  }[];
}
