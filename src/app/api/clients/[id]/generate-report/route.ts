import { NextResponse } from "next/server";
import Groq from "groq-sdk";
import { createClient } from "@/lib/supabase/server";
import { TEMPLATES } from "@/lib/templates";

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

  // ---- Gather metrics summary ----
  const [{ data: daily }, { data: breakdown }] = await Promise.all([
    supabase
      .from("metrics_daily")
      .select("date, sessions, users, pageviews, conversions, revenue, spend")
      .eq("client_id", client.id)
      .order("date", { ascending: true }),
    supabase
      .from("metrics_breakdown")
      .select("kind, name, value")
      .eq("client_id", client.id),
  ]);

  const totals = (daily ?? []).reduce(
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
  const convRate = totals.sessions > 0 ? (totals.conversions / totals.sessions) * 100 : 0;
  const roas = totals.spend > 0 ? totals.revenue / totals.spend : null;

  const agg = new Map<string, number>();
  for (const b of breakdown ?? []) {
    const key = `${b.kind}:${b.name}`;
    agg.set(key, (agg.get(key) ?? 0) + Number(b.value ?? 0));
  }
  const topSources = Array.from(agg.entries())
    .filter(([k]) => k.startsWith("source:"))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, v]) => `${k.slice(7)}: ${v.toLocaleString()}`);
  const topPages = Array.from(agg.entries())
    .filter(([k]) => k.startsWith("page:"))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, v]) => `${k.slice(5)}: ${v.toLocaleString()}`);

  const dateRange =
    daily && daily.length > 0
      ? `${daily[0].date} to ${daily[daily.length - 1].date}`
      : "no data";

  const metricsSummary = [
    `Client: ${client.name}`,
    `Period: ${dateRange} (${daily?.length ?? 0} days of data)`,
    `Sessions: ${totals.sessions.toLocaleString()}`,
    `Users: ${totals.users.toLocaleString()}`,
    `Pageviews: ${totals.pageviews.toLocaleString()}`,
    `Conversions: ${totals.conversions.toLocaleString()} (${convRate.toFixed(2)}% conversion rate)`,
    `Revenue: $${totals.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
    `Ad spend: $${totals.spend.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
    roas !== null ? `ROAS: ${roas.toFixed(2)}` : null,
    topSources.length ? `Top traffic sources: ${topSources.join(", ")}` : null,
    topPages.length ? `Top pages: ${topPages.join(", ")}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const template = TEMPLATES.find((t) => t.id === client.template_id);
  const sectionSpecs = targets.map(({ s }) => ({
    title: s.title,
    description: s.description,
    metrics: s.metrics,
    insights: s.insights,
  }));

  const prompt = `You are a senior digital marketing analyst writing a client report for an agency.
Write professional, specific, data-driven content for each report section below.

CRITICAL — UNIQUENESS REQUIREMENT:
- Each section analyzes a DIFFERENT aspect of the data. No two sections may cover the same topic.
- Each section MUST reference its own "metrics" and "insights" fields — those define what that section is about.
- Vary sentence structure, opening phrases, and vocabulary between sections. Do NOT reuse the same opening sentence pattern or the same bullet phrasing across sections.
- "keyFindings" and "recommendations" must be specific to that section's focus — not generic advice repeated across sections.

Use ONLY the metrics provided — do not invent numbers. Where data is missing, say what should be tracked.
Each section: 2-4 short paragraphs of plain text (no markdown, no headers, no bullet characters).${
    totals.sessions === 0
      ? "\nNOTE: No metrics data is available yet — write the sections as an analytical framework describing what will be measured and how, without citing numbers."
      : ""
  }

CLIENT METRICS:
${metricsSummary}

TEMPLATE: ${template?.name ?? "Custom"} (${template?.category ?? "custom"})

SECTIONS TO WRITE (each entry's metrics/insights define its unique focus):
${JSON.stringify(sectionSpecs, null, 2)}

Respond with ONLY a JSON object: {"sections": [{"title": "<exact section title>", "content": "<2-4 paragraphs>", "summary": "<one-sentence summary, max 20 words>", "keyFindings": ["<finding with specific numbers>"], "recommendations": ["<actionable recommendation>"]}]} covering every section listed.
Rules: be specific with the numbers provided, write professionally, make recommendations actionable, do not invent metrics, and ensure every section is clearly distinct from the others.`;

  let generated: GeneratedSection[] = [];
  let usedFallback = false;
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    usedFallback = true;
  } else {
    try {
      const groq = new Groq({ apiKey });
      const completion = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.6,
        max_tokens: 8192,
      });

      const raw = completion.choices[0]?.message?.content ?? "{}";
      const parsed = JSON.parse(raw) as { sections?: GeneratedSection[] };
      generated = Array.isArray(parsed.sections) ? parsed.sections : [];
      if (generated.length === 0) usedFallback = true;
    } catch {
      usedFallback = true;
    }
  }

  // Fallback: deterministic content from real metrics when AI is unavailable
  if (usedFallback) {
    const convRateStr = convRate.toFixed(2);
    generated = targets.map(({ s }) => ({
      title: s.title,
      content: `Analysis for ${s.title}: the reporting period (${dateRange}) recorded ${totals.sessions.toLocaleString()} sessions from ${totals.users.toLocaleString()} unique users, ${totals.conversions.toLocaleString()} conversions (${convRateStr}% conversion rate), and $${totals.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })} in revenue${totals.spend > 0 ? ` against $${totals.spend.toLocaleString(undefined, { maximumFractionDigits: 0 })} ad spend` : ""}.${topSources.length ? ` Top traffic sources: ${topSources.join(", ")}.` : ""} This section covers: ${(s.metrics ?? []).join(", ") || "key performance indicators"}.`,
      summary: `${s.title}: ${totals.sessions.toLocaleString()} sessions, ${convRateStr}% conversion rate`,
      keyFindings: [
        `${totals.sessions.toLocaleString()} total sessions`,
        `${totals.conversions.toLocaleString()} conversions (${convRateStr}% rate)`,
        `$${totals.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })} revenue`,
      ],
      recommendations: [
        "Review top-performing channels and reallocate budget toward them",
        "Optimize the conversion funnel to improve conversion rate",
        "A/B test landing pages and ad creatives for better results",
      ],
    }));
  }

  // Merge generated content back by title
  let count = 0;
  const nextSections = sections.map((s) => {
    const hit = generated.find(
      (g) => g.title.trim().toLowerCase() === s.title.trim().toLowerCase()
    );
    if (hit?.content?.trim()) {
      count++;
      return {
        ...s,
        content: hit.content.trim(),
        summary: hit.summary?.trim() || undefined,
        keyFindings: hit.keyFindings?.length ? hit.keyFindings : undefined,
        recommendations: hit.recommendations?.length ? hit.recommendations : undefined,
      };
    }
    return s;
  });

  if (count === 0) {
    return NextResponse.json(
      { error: "AI returned no usable content" },
      { status: 502 }
    );
  }

  const { error: updateError } = await supabase
    .from("clients")
    .update({ template_sections: nextSections })
    .eq("id", client.id);

  if (updateError) {
    return NextResponse.json({ error: `Failed to save: ${updateError.message}` }, { status: 500 });
  }

  return NextResponse.json({
    generated: count,
    total: targets.length,
    fallback: usedFallback,
    sections: nextSections,
  });
}
