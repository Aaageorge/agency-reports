import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { createClient } from "@/lib/supabase/server";
import { TEMPLATES } from "@/lib/templates";

// Set to "English" if reports should be generated in English
const REPORT_LANGUAGE = "Arabic";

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
  return {
    title: section.title,
    content: `Analysis for ${section.title}: this section focuses on ${metrics || "key performance indicators"}. Overall performance showed ${totals.sessions.toLocaleString()} sessions with $${totals.revenue.toLocaleString()} revenue (${totals.convRate}% conversion rate, ${totals.roas ?? totals.roi}% ROI). Best performing source: ${bestSource}.`,
    summary: `${section.title}: ${totals.sessions.toLocaleString()} sessions, ${totals.convRate}% conversion rate`,
    keyFindings: [
      `${totals.sessions.toLocaleString()} total sessions`,
      `${totals.convRate}% conversion rate`,
      `Best source: ${bestSource}`,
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
    };
    trend: { growth: string; trend: string };
    sourceBreakdown: {
      name: string;
      sessions: number;
      revenue: number;
      convRate: string;
    }[];
  }
): Promise<GeneratedSection> {
  const { totals, trend, sourceBreakdown } = ctx;
  const bestSource = sourceBreakdown[0]?.name ?? "Unknown";
  const worstSource =
    sourceBreakdown[sourceBreakdown.length - 1]?.name ?? "Unknown";
  const hasData = totals.sessions > 0;

  const prompt = `You are a senior marketing analyst. Generate a UNIQUE, DETAILED analysis for ONE report section only: "${section.title}"

## CRITICAL RULES:
1. This is section ${(section.order ?? 0) + 1} of the report — other sections are written separately by other calls.
2. Focus ONLY on the metrics relevant to "${section.title}" — do NOT repeat general stats or cover other sections' topics.
3. Write in professional ${REPORT_LANGUAGE}.
4. Provide UNIQUE insights and recommendations for THIS section only.
${hasData ? "" : "5. No metrics data is available yet — write an analytical framework describing what will be measured and how, without citing numbers."}

## Report Context:
- Template: ${ctx.templateName}
- Client: ${ctx.clientName}
- Period: ${ctx.dateRange}

## Overall Performance:
- Total Sessions: ${totals.sessions.toLocaleString()}
- Total Users: ${totals.users.toLocaleString()}
- Total Pageviews: ${totals.pageviews.toLocaleString()}
- Total Conversions: ${totals.conversions.toLocaleString()}
- Conversion Rate: ${totals.convRate}%
- Revenue: $${totals.revenue.toLocaleString()}
- Ad Spend: $${totals.spend.toLocaleString()}
- ROI: ${totals.roi}%${totals.roas ? `\n- ROAS: ${totals.roas}` : ""}
- Trend: ${trend.trend} (${trend.growth}% growth)

## Source Breakdown:
${sourceBreakdown.map((s) => `- ${s.name}: ${s.sessions.toLocaleString()} sessions, $${s.revenue.toLocaleString()} revenue, ${s.convRate}% conv rate`).join("\n") || "- No source data available"}
- Best Source: ${bestSource}
- Worst Source: ${worstSource}

## THIS SECTION: ${section.title}
Description: ${section.description ?? "N/A"}
Metrics to Analyze: ${(section.metrics ?? []).join(", ") || "N/A"}
Insights to Cover: ${(section.insights ?? []).join(", ") || "N/A"}

## Generate JSON:
{
  "content": "Detailed UNIQUE ${REPORT_LANGUAGE} analysis (200-300 words) for ${section.title} only. Reference specific numbers, trends and comparisons relevant to this section. Do NOT repeat the overall stats block verbatim.",
  "summary": "One sentence summary (max 20 words) specific to ${section.title}",
  "keyFindings": ["Finding 1 specific to this section", "Finding 2: trend or pattern in this area", "Finding 3: opportunity or risk"],
  "recommendations": ["Action 1 specific to this section", "Action 2: different strategy", "Action 3: long-term improvement"]
}`;

  if (!groq) {
    return fallbackContent(section, totals, bestSource);
  }

  try {
    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `You are a professional marketing analyst. Always respond with valid JSON only. Write in ${REPORT_LANGUAGE}. Be specific and data-driven.`,
        },
        { role: "user", content: prompt },
      ],
      model: "llama-3.3-70b-versatile",
      temperature: 0.9,
      max_tokens: 2000,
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
  } catch {
    return fallbackContent(section, totals, bestSource);
  }
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: client } = await supabase
    .from("clients")
    .select("id, name, agency_id, template_id, template_sections")
    .eq("id", params.id)
    .eq("agency_id", user.id)
    .maybeSingle();

  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const sections = ((client.template_sections ?? []) as TemplateSection[])
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  if (sections.length === 0) {
    return NextResponse.json(
      { error: "No template sections — apply a template first" },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const regenerateAll = body?.all === true;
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
    }));

  const trend = calculateTrend(rows);
  const dateRange =
    rows.length > 0 ? `${rows[0].date} to ${rows[rows.length - 1].date}` : "no data";
  const template = TEMPLATES.find((t) => t.id === client.template_id);

  const apiKey = process.env.GROQ_API_KEY;
  const groq = apiKey ? new Groq({ apiKey }) : null;

  const ctx = {
    clientName: client.name,
    templateName: template?.name ?? "Custom Report",
    dateRange,
    totals: { ...totals, convRate, roi, roas },
    trend,
    sourceBreakdown,
  };

  // Generate per section — one focused call each so content stays unique
  const generatedByTitle = new Map<string, GeneratedSection>();
  for (const { s } of targets) {
    const result = await generateOneSection(groq, s, ctx);
    generatedByTitle.set(s.title.trim().toLowerCase(), result);
  }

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

  const { error: updateError } = await supabase
    .from("clients")
    .update({ template_sections: nextSections })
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
