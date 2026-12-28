import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { createClient } from "@/lib/supabase/server";
import { TEMPLATES } from "@/lib/templates";
import { AI_SYSTEM_PROMPT, REPORT_LANGUAGE } from "@/lib/ai-system-prompt";
import { parseBody, generateReportBody } from "@/lib/validation";
import { authenticateApiKey } from "@/lib/api-key-auth";
import { rateLimit, hourlyApiLimiter } from "@/lib/rate-limit";

interface TemplateSection {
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
}

interface GeneratedSection {
  title: string;
  content: string;
  summary?: string;
  keyFindings?: string[];
  recommendations?: string[];
}

// Analytical lens per known section title — falls back to section.description
const SECTION_ANGLES: Record<string, string> = {
  "SEO Overview": "overall organic traffic trends, search visibility, and long-term SEO health",
  "Keyword Analysis": "keyword rankings, search volume, and keyword opportunities",
  "Technical SEO Audit": "site speed, mobile performance, crawlability, and technical issues",
  "Backlink Analysis": "backlink profile quality, domain authority, and link opportunities",
  "Content Performance": "top pages, content engagement, and content ROI",
  "Social Media Overview": "overall social presence, follower growth, and engagement trends",
  "Platform Breakdown": "performance comparison across social platforms",
  "Audience Insights": "demographics, geography, and user behavior patterns",
  "Campaign Performance": "campaign ROI, cost per result, and campaign effectiveness",
  "PPC Overview": "paid advertising performance, quality scores, and ad efficiency",
  "Google Ads Performance": "Google Ads metrics and search ad ROI",
  "Facebook Ads Performance": "Facebook/Instagram ad performance and creative effectiveness",
  "Ad Creative Analysis": "ad copy, creative formats, and creative fatigue",
  "E-commerce Overview": "store performance with sales, orders, and conversion metrics",
  "Product Performance": "individual product sales and performance analysis",
  "Customer Journey": "funnel analysis, cart abandonment, and checkout optimization",
  "Customer Analysis": "customer segments, lifetime value, and retention metrics",
  "Business Overview": "high-level KPIs, revenue, growth, and market position",
  "Financial Performance": "revenue breakdown, margins, and spend efficiency",
  "Customer Metrics": "acquisition, retention, and customer lifetime value",
  "Marketing Performance": "marketing ROI, channel effectiveness, and acquisition cost",
  "Strategic Recommendations": "long-term strategy, growth opportunities, and risks",
  "Attribution Overview": "multi-channel attribution and channel contribution",
  "Channel Performance": "cross-channel performance and ROI comparison",
  "Customer Journey Analysis": "multi-touch journey mapping and conversion paths",
  "Optimization Recommendations": "budget reallocation and growth opportunities",
};

interface DailyRow {
  date: string;
  sessions: number | null;
  users: number | null;
  pageviews: number | null;
  conversions: number | null;
  revenue: number | string | null;
  spend: number | string | null;
}

function calculateTrend(rows: DailyRow[]) {
  if (rows.length < 2) return { growth: "0", trend: "stable" };
  const sorted = [...rows].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  const mid = Math.floor(sorted.length / 2);
  const firstAvg =
    sorted.slice(0, mid).reduce((s, r) => s + (r.sessions ?? 0), 0) / mid;
  const secondAvg =
    sorted.slice(mid).reduce((s, r) => s + (r.sessions ?? 0), 0) /
    (sorted.length - mid);
  if (firstAvg === 0) return { growth: "0", trend: "stable" };
  const growth = ((secondAvg - firstAvg) / firstAvg) * 100;
  return {
    growth: growth.toFixed(1),
    trend: growth > 10 ? "upward" : growth < -10 ? "downward" : "stable",
  };
}

function fallbackContent(
  section: TemplateSection,
  totals: {
    sessions: number;
    revenue: number;
    convRate: string;
    roi: string;
    roas?: string | null;
  },
  bestSource: string
): GeneratedSection {
  const metrics = (section.metrics ?? []).slice(0, 3).join(", ");
  const sourceSentence =
    bestSource !== "N/A" ? ` Best performing source: ${bestSource}.` : "";
  return {
    title: section.title,
    content: `Analysis for ${section.title}: this section focuses on ${metrics || "key performance indicators"}. Overall performance showed ${totals.sessions.toLocaleString()} sessions with $${totals.revenue.toLocaleString()} revenue (${totals.convRate}% conversion rate).${sourceSentence}`,
    summary: `${section.title}: ${totals.sessions.toLocaleString()} sessions, ${totals.convRate}% conversion rate`,
    keyFindings: [
      `${totals.sessions.toLocaleString()} total sessions`,
      `${totals.convRate}% conversion rate`,
      ...(bestSource !== "N/A" ? [`Best source: ${bestSource}`] : []),
    ],
    recommendations: [
      `Review ${section.metrics?.[0] ?? "key metrics"} performance for this section`,
      `Optimize ${section.title.toLowerCase()} based on top-performing channels`,
      "Continue monitoring performance trends",
    ],
  };
}

async function generateOneSection(
  groq: Groq | null,
  section: TemplateSection,
  ctx: {
    clientName: string;
    templateName: string;
    dateRange: string;
    totals: {
      sessions: number;
      users: number;
      pageviews: number;
      conversions: number;
      revenue: number;
      spend: number;
      convRate: string;
      roi: string;
      roas: string | null;
      avgDailySessions: number;
      growthRate: string;
      avgOrderValue: string;
      bestDay: string;
      worstDay: string;
      bestDaySourceMix: string;
      worstDaySourceMix: string;
    };
    trend: { growth: string; trend: string };
    sourceBreakdown: {
      name: string;
      sessions: number;
      revenue: number;
      convRate: string;
      share: string;
    }[];
    totalSections: number;
  }
): Promise<GeneratedSection> {
  const { totals, trend, sourceBreakdown, totalSections } = ctx;
  const hasSources = sourceBreakdown.length > 0;
  const bestSource = hasSources ? sourceBreakdown[0].name : "N/A";
  const worstSource = hasSources
    ? sourceBreakdown[sourceBreakdown.length - 1].name
    : "N/A";
  const hasData = totals.sessions > 0;

  const prompt = `You are a senior marketing analyst. Generate a UNIQUE, DETAILED analysis for ONE report section only: "${section.title}"

## CRITICAL RULES:
1. Golden rule: this is section ${(section.order ?? 0) + 1} of ${totalSections} — every other section is generated by a separate call with its own focus. NEVER cover another section's topic.
2. Focus ONLY on the metrics relevant to "${section.title}" — do NOT repeat general stats verbatim.
3. Write in professional ${REPORT_LANGUAGE} (correct UTF-8).
4. Provide UNIQUE insights and recommendations for THIS section only — no repeated phrasing across sections.
5. Start with a strong opening sentence; close with a strategic summary.
6. ZERO SPECULATION: every statement must be directly supported by the data above. Do NOT guess causes, motivations, or events (no promotions, weekends, algorithm changes, content publishes, technical issues). Do NOT infer engagement quality, audience behavior, or business context that the data does not measure. If the data cannot answer a question, say "the data does not show this" and move on. Do NOT cite industry benchmarks, peer-group averages, or "typical" figures unless those numbers appear in the data — comparisons must use only the provided metrics. Recommendations may suggest general best practices but must not claim a specific cause for observed numbers.
${hasData ? "" : "7. No metrics data is available yet — write an analytical framework describing what will be measured and how, without citing numbers."}

## Report Context:
- Template: ${ctx.templateName}
- Client: ${ctx.clientName}
- Period: ${ctx.dateRange}

## Overall Performance:
- Total Sessions: ${totals.sessions.toLocaleString()}
- Avg Daily Sessions: ${totals.avgDailySessions.toLocaleString()}
- Total Users: ${totals.users.toLocaleString()}
- Total Pageviews: ${totals.pageviews.toLocaleString()}
- Total Conversions: ${totals.conversions.toLocaleString()}
- Conversion Rate: ${totals.convRate}%
- Revenue: $${totals.revenue.toLocaleString()}
- Ad Spend: $${totals.spend.toLocaleString()}
- ROI: ${totals.roi}%${totals.roas ? `\n- ROAS: ${totals.roas}` : ""}
- Avg Order Value: $${totals.avgOrderValue}
- Growth Rate: ${trend.growth}% (${trend.trend})
- Best Day: ${totals.bestDay}
- Worst Day: ${totals.worstDay}
- Source mix on best day: ${totals.bestDaySourceMix}
- Source mix on worst day: ${totals.worstDaySourceMix}

${hasSources ? `## Source Breakdown:\n${sourceBreakdown.map((s) => `- ${s.name}: ${s.sessions.toLocaleString()} sessions (${s.share}%), $${s.revenue.toLocaleString()} revenue, ${s.convRate}% conv rate`).join("\n")}\n- Best Source: ${bestSource}\n- Worst Source: ${worstSource}` : "## Source Breakdown:\n- No source-level data available — do not speculate about specific sources."}

## Data Coverage (your analysis is LIMITED to exactly this):
- Daily metrics: sessions, users, pageviews, conversions, revenue, spend — totals and day-level values only
- ${hasSources ? `Traffic sources: ${sourceBreakdown.length} sources with session counts and shares` : "Traffic sources: NONE — do not name or rank any source"}
- ${hasSources ? "Revenue/spend per source: NOT available" : "Revenue/spend per source: NOT available"}
- Keyword rankings, backlinks, domain authority, page speed, ad clicks/impressions/CTR/CPC, demographics, engagement rate, cart/checkout funnel steps: NOT available — NEVER cite numbers for these
- Revenue attribution per channel: NOT available
- External events (promotions, campaigns, site changes, holidays): NOT available

Analyze ONLY what the data above actually measures. Depth comes from careful calculation and comparison of the provided numbers — not from speculation about unmeasured dimensions.

## THIS SECTION: ${section.title}
Analytical Angle: ${SECTION_ANGLES[section.title] ?? section.description ?? `Analyze ${section.title} with focus on its specific metrics`}
Description: ${section.description ?? "N/A"}
Metrics to Analyze: ${(section.metrics ?? []).join(", ") || "N/A"}
Insights to Cover: ${(section.insights ?? []).join(", ") || "N/A"}

## Generate JSON matching this exact structure:
{
  "content": "600-800 word DETAILED ${REPORT_LANGUAGE} analysis for ${section.title} only, organized into 4-5 clear paragraphs separated by blank lines (8-12 substantial sentences each). Paragraph flow: (1) context and headline numbers, (2) deep data analysis with specific figures and comparisons, (3) trends, anomalies and root-cause reasoning, (4) risks and opportunities, (5) strategic closing takeaway. Reference specific numbers, trends and comparisons relevant to this section's focus. Do NOT repeat the overall stats block verbatim.",
  "summary": "One powerful sentence (15-20 words) specific to ${section.title}",
  "keyFindings": ["Finding 1: specific insight with numbers for this section", "Finding 2: trend or pattern in this area", "Finding 3: opportunity or risk identified"],
  "recommendations": ["Recommendation 1: specific action + expected impact + timeline", "Recommendation 2: different strategy for this section", "Recommendation 3: long-term improvement"]
}`;

  if (!groq) {
    return fallbackContent(section, totals, bestSource);
  }

  try {
    const completion = await groq.chat.completions.create({
      messages: [
        { role: "system", content: AI_SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      model: "openai/gpt-oss-120b",
      temperature: 0.6,
      max_tokens: 4500,
      top_p: 0.95,
      frequency_penalty: 0.8,
      presence_penalty: 0.8,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) throw new Error("No response");
    const parsed = JSON.parse(raw) as {
      content?: string;
      summary?: string;
      keyFindings?: string[];
      recommendations?: string[];
    };

    if (!parsed.content?.trim()) throw new Error("Empty content");

    return {
      title: section.title,
      content: parsed.content.trim(),
      summary: parsed.summary?.trim() || undefined,
      keyFindings: parsed.keyFindings?.length ? parsed.keyFindings : undefined,
      recommendations: parsed.recommendations?.length
        ? parsed.recommendations
        : undefined,
    };
  } catch (err) {
    console.error(`AI generation failed for "${section.title}":`, err);
    return fallbackContent(section, totals, bestSource);
  }
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  let supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // API-key auth (public v1 API): no session cookie, key identifies agency.
  let agencyId: string | null = null;
  if (user) {
    const { getAgencyContext, canWrite } = await import("@/lib/team");
    const teamCtx = await getAgencyContext(user.id);
    if (!canWrite(teamCtx)) {
      return NextResponse.json({ error: "Viewers have read-only access" }, { status: 403 });
    }
    agencyId = teamCtx.agencyId;
  }
  if (!user) {
    const apiAuth = await authenticateApiKey(request);
    if (!apiAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await rateLimit(
      request,
      hourlyApiLimiter(apiAuth.plan === "agency" ? 1000 : 100),
      `key:${apiAuth.keyId}`
    );
    if (limited) return limited;
    const { createServiceClient } = await import("@/lib/supabase/service");
    supabase = createServiceClient() as typeof supabase;
    agencyId = apiAuth.agencyId;
  }
  if (!agencyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: client } = await supabase
    .from("clients")
    .select("id, name, agency_id, template_id, template_sections, templates_applied")
    .eq("id", params.id)
    .eq("agency_id", agencyId)
    .maybeSingle();

  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const parsed = await parseBody(request, generateReportBody);
  if (!parsed.ok) return parsed.response;
  const regenerateAll = parsed.data.all === true;
  const templateIndex = Math.max(0, parseInt(String(parsed.data.t ?? "0"), 10) || 0);

  // Resolve which template report to generate: 0 = primary, N = applied[N-1]
  const applied = Array.isArray(client.templates_applied)
    ? (client.templates_applied as {
        template_id: string;
        template_sections: TemplateSection[];
      }[])
    : [];
  let targetTemplateId = client.template_id;
  let rawSections: TemplateSection[];
  if (templateIndex > 0) {
    const entry = applied[templateIndex - 1];
    if (!entry) {
      return NextResponse.json({ error: "Template report not found" }, { status: 404 });
    }
    targetTemplateId = entry.template_id;
    rawSections = entry.template_sections ?? [];
  } else {
    rawSections = (client.template_sections ?? []) as TemplateSection[];
  }

  const sections = rawSections
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  if (sections.length === 0) {
    return NextResponse.json(
      { error: "No template sections — apply a template first" },
      { status: 400 }
    );
  }

  const targets = sections
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => regenerateAll || !(s.content ?? "").trim());

  if (targets.length === 0) {
    return NextResponse.json({
      generated: 0,
      message: "All sections already have content. Pass { all: true } to regenerate.",
    });
  }

  // ---- Gather metrics ----
  const [{ data: daily }, { data: breakdown }] = await Promise.all([
    supabase
      .from("metrics_daily")
      .select("date, sessions, users, pageviews, conversions, revenue, spend")
      .eq("client_id", client.id)
      .order("date", { ascending: true }),
    supabase
      .from("metrics_breakdown")
      .select("kind, name, value, date")
      .eq("client_id", client.id),
  ]);

  const rows = (daily ?? []) as DailyRow[];

  const totals = rows.reduce(
    (acc, r) => ({
      sessions: acc.sessions + (r.sessions ?? 0),
      users: acc.users + (r.users ?? 0),
      pageviews: acc.pageviews + (r.pageviews ?? 0),
      conversions: acc.conversions + (r.conversions ?? 0),
      revenue: acc.revenue + Number(r.revenue ?? 0),
      spend: acc.spend + Number(r.spend ?? 0),
    }),
    { sessions: 0, users: 0, pageviews: 0, conversions: 0, revenue: 0, spend: 0 }
  );
  const convRate =
    totals.sessions > 0 ? ((totals.conversions / totals.sessions) * 100).toFixed(2) : "0";
  const roi =
    totals.spend > 0
      ? (((totals.revenue - totals.spend) / totals.spend) * 100).toFixed(1)
      : "0";
  const roas = totals.spend > 0 ? (totals.revenue / totals.spend).toFixed(2) : null;

  // Aggregate breakdown by source (breakdown stores session counts per source)
  const sourceMap = new Map<string, number>();
  for (const b of breakdown ?? []) {
    if (b.kind !== "source") continue;
    sourceMap.set(b.name, (sourceMap.get(b.name) ?? 0) + Number(b.value ?? 0));
  }
  const sourceBreakdown = Array.from(sourceMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, sessions]) => ({
      name,
      sessions: Math.round(sessions),
      revenue: 0,
      convRate: convRate,
      share:
        totals.sessions > 0
          ? ((sessions / totals.sessions) * 100).toFixed(1)
          : "0",
    }));

  const trend = calculateTrend(rows);
  const dateRange =
    rows.length > 0 ? `${rows[0].date} to ${rows[rows.length - 1].date}` : "no data";
  const template = TEMPLATES.find((t) => t.id === targetTemplateId);

  const apiKey = process.env.GROQ_API_KEY;
  const groq = apiKey ? new Groq({ apiKey }) : null;

  const bestDayRow = rows.length
    ? rows.reduce((a, b) => ((b.sessions ?? 0) > (a.sessions ?? 0) ? b : a))
    : null;
  const worstDayRow = rows.length
    ? rows.reduce((a, b) => ((b.sessions ?? 0) < (a.sessions ?? 0) ? b : a))
    : null;
  const dayLabel = (r: DailyRow | null) =>
    r ? `${r.date} (${(r.sessions ?? 0).toLocaleString()} sessions)` : "N/A";

  // Real per-day source mix so the model can compare best/worst days
  // with actual data instead of guessing channel correlations
  const daySourceMix = (date?: string) => {
    if (!date) return "N/A";
    const dayRows = (breakdown ?? []).filter(
      (b) => b.kind === "source" && b.date === date
    );
    const dayTotal = dayRows.reduce((s, b) => s + Number(b.value ?? 0), 0);
    if (!dayTotal) return "no source data for this day";
    return dayRows
      .sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0))
      .slice(0, 3)
      .map(
        (b) =>
          `${b.name} ${((Number(b.value ?? 0) / dayTotal) * 100).toFixed(1)}%`
      )
      .join(", ");
  };

  const ctx = {
    clientName: client.name,
    templateName: template?.name ?? "Custom Report",
    dateRange,
    totals: {
      ...totals,
      convRate,
      roi,
      roas,
      avgDailySessions:
        rows.length > 0 ? Math.round(totals.sessions / rows.length) : 0,
      growthRate: trend.growth,
      avgOrderValue:
        totals.conversions > 0
          ? (totals.revenue / totals.conversions).toFixed(2)
          : "0",
      bestDay: dayLabel(bestDayRow),
      worstDay: dayLabel(worstDayRow),
      bestDaySourceMix: daySourceMix(bestDayRow?.date),
      worstDaySourceMix: daySourceMix(worstDayRow?.date),
    },
    trend,
    sourceBreakdown,
    totalSections: sections.length,
  };

  // Generate per section — one focused call each so content stays unique.
  // Run with bounded concurrency: sequential awaits made large templates
  // take minutes; parallel calls cut that to ~1/concurrency of the time.
  const CONCURRENCY = 6;
  const generatedByTitle = new Map<string, GeneratedSection>();
  const queue = targets.map(({ s }) => s);
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      while (queue.length > 0) {
        const section = queue.shift()!;
        const result = await generateOneSection(groq, section, ctx);
        generatedByTitle.set(section.title.trim().toLowerCase(), result);
      }
    })
  );

  let count = 0;
  let fallbackCount = 0;
  const nextSections = sections.map((s) => {
    const hit = generatedByTitle.get(s.title.trim().toLowerCase());
    if (hit?.content?.trim()) {
      count++;
      if (!groq) fallbackCount++;
      return {
        ...s,
        content: hit.content.trim(),
        summary: hit.summary,
        keyFindings: hit.keyFindings,
        recommendations: hit.recommendations,
      };
    }
    return s;
  });

  if (count === 0) {
    return NextResponse.json(
      { error: "Generation produced no content" },
      { status: 502 }
    );
  }

  // Persist back to the same template report we generated from
  const updatePayload =
    templateIndex === 0
      ? { template_sections: nextSections }
      : {
          templates_applied: applied.map((entry, i) =>
            i === templateIndex - 1
              ? { ...entry, template_sections: nextSections }
              : entry
          ),
        };

  const { error: updateError } = await supabase
    .from("clients")
    .update(updatePayload)
    .eq("id", client.id);

  if (updateError) {
    return NextResponse.json(
      { error: `Failed to save: ${updateError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    generated: count,
    total: targets.length,
    fallback: !groq || fallbackCount === count,
    sections: nextSections,
  });
}
