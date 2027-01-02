"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Eye, EyeOff, Save, Sparkles, ExternalLink, RefreshCw } from "lucide-react";
import type { Client } from "@/lib/types";
import { TEMPLATES } from "@/lib/templates";

interface Section {
  title: string;
  order: number;
  content: string;
  description?: string;
  metrics?: string[];
  charts?: string[];
  insights?: string[];
  summary?: string;
  keyFindings?: string[];
  recommendations?: string[];
}

export default function ReportEditorPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const supabase = createClient();
  const [client, setClient] = useState<Client | null>(null);
  const [tabSections, setTabSections] = useState<Record<number, Section[]>>({});
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genSeconds, setGenSeconds] = useState(0);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!generating) {
      setGenSeconds(0);
      return;
    }
    const timer = setInterval(() => setGenSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [generating]);

  useEffect(() => {
    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      // Team members act under the owner's agency_id — resolve it from
      // their own team_members row (RLS lets a member read their own row).
      const { data: member } = await supabase
        .from("team_members")
        .select("agency_id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .maybeSingle();
      const agencyId = (member?.agency_id as string | undefined) ?? user.id;
      const { data } = await supabase
        .from("clients")
        .select("*")
        .eq("id", params.id)
        .eq("agency_id", agencyId)
        .maybeSingle();
      if (!data) {
        setLoading(false);
        return;
      }
      setClient(data as Client);
      const map: Record<number, Section[]> = {};
      const normalize = (secs: Section[]) =>
        secs
          .slice()
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
          .map((s) => ({ ...s, content: s.content ?? "" }));
      map[0] = normalize((data.template_sections ?? []) as Section[]);
      ((data.templates_applied ?? []) as { template_sections?: Section[] }[]).forEach(
        (entry, i) => {
          map[i + 1] = normalize((entry.template_sections ?? []) as Section[]);
        }
      );
      setTabSections(map);
      const t = parseInt(searchParams.get("t") ?? "0", 10);
      if (t > 0 && map[t]) setActiveTab(t);
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  function flash(type: "success" | "error", text: string) {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  }

  async function saveSections(
    next: Section[],
    publish?: boolean,
    t = activeTab
  ) {
    setSaving(true);
    const body: Record<string, unknown> =
      t === 0
        ? { template_sections: next }
        : { template_index: t, template_sections: next };
    if (publish !== undefined) body.is_published = publish;

    try {
      const res = await fetch(`/api/clients/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        flash("error", d.error ?? `Failed to save (HTTP ${res.status})`);
        return false;
      }
      return true;
    } catch {
      flash("error", "Network error — changes were not saved.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    if (await saveSections(sections)) flash("success", "Report saved");
  }

  async function handleTogglePublish() {
    const next = !client?.is_published;
    // save sections first so publish always ships latest content
    if (await saveSections(sections, next)) {
      setClient((c) => (c ? { ...c, is_published: next } : c));
      flash("success", next ? "Report published" : "Report unpublished");
    }
  }

  async function handleGenerate(all = false) {
    setGenerating(true);
    const t = activeTab;
    try {
      const res = await fetch(`/api/clients/${params.id}/generate-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all, t }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash("error", data.error ?? "AI generation failed");
        return;
      }
      if (data.sections) {
        const generated = (data.sections as Section[]).map((s) => ({
          ...s,
          content: s.content ?? "",
        }));
        setTabSections((prev) => ({ ...prev, [t]: generated }));
      }
      flash(
        "success",
        data.generated === 0
          ? data.message ?? "Nothing to generate"
          : `${data.fallback ? "Generated" : "AI generated"} ${data.generated} section${data.generated === 1 ? "" : "s"}${data.fallback ? " (offline mode — add GROQ_API_KEY for AI)" : ""}`
      );
    } catch {
      flash("error", "AI generation failed — check your connection");
    } finally {
      setGenerating(false);
    }
  }

  function updateContent(index: number, content: string) {
    setTabSections((prev) => ({
      ...prev,
      [activeTab]: (prev[activeTab] ?? []).map((s, i) =>
        i === index ? { ...s, content } : s
      ),
    }));
  }

  if (loading) {
    return <div className="p-8 text-muted-foreground">Loading...</div>;
  }

  if (!client) {
    return (
      <div className="p-8">
        <p className="text-muted-foreground">Report not found.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/reports">Back to reports</Link>
        </Button>
      </div>
    );
  }

  const sections = tabSections[activeTab] ?? [];
  const tabs = [
    {
      index: 0,
      name:
        TEMPLATES.find((t) => t.id === client.template_id)?.name ?? "Main report",
    },
    ...((client.templates_applied ?? []) as { template_id: string }[]).map(
      (entry, i) => ({
        index: i + 1,
        name:
          TEMPLATES.find((t) => t.id === entry.template_id)?.name ??
          "Custom report",
      })
    ),
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link href="/reports">
              <ArrowLeft className="mr-1 h-4 w-4" /> Reports
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{client.name}</h1>
            <p className="text-sm text-muted-foreground">Report sections editor</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={client.is_published ? "default" : "secondary"}>
            {client.is_published ? "Published" : "Draft"}
          </Badge>
          <Button variant="outline" size="sm" onClick={handleTogglePublish} disabled={saving}>
            {client.is_published ? <EyeOff className="mr-1 h-4 w-4" /> : <Eye className="mr-1 h-4 w-4" />}
            {client.is_published ? "Unpublish" : "Publish"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleGenerate(false)}
            disabled={generating || saving}
            title="Fill empty sections with AI-generated content"
          >
            <Sparkles className="mr-1 h-4 w-4" />
            {generating ? "Generating..." : "Generate with AI"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleGenerate(true)}
            disabled={generating || saving}
            title="Regenerate ALL sections with AI, replacing existing content"
          >
            <RefreshCw className="mr-1 h-4 w-4" />
            Regenerate all
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            <Save className="mr-1 h-4 w-4" />
            {saving ? "Saving..." : "Save"}
          </Button>
          {client.is_published && (
            <Button asChild variant="outline" size="sm">
              <a
                href={`/client/${client.slug}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink className="mr-1 h-4 w-4" />
                View / PDF
              </a>
            </Button>
          )}
        </div>
      </div>

      {tabs.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.index}
              onClick={() => setActiveTab(tab.index)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                tab.index === activeTab
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:bg-accent"
              }`}
            >
              {tab.name}
            </button>
          ))}
        </div>
      )}

      {message && (
        <div
          className={`rounded-lg p-3 text-sm ${
            message.type === "success"
              ? "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300"
              : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
          }`}
        >
          {message.text}
        </div>
      )}

      {generating && (
        <Card className="border-purple-200 bg-purple-50/60 dark:border-purple-900 dark:bg-purple-950/30">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-purple-400 opacity-40" />
              <Sparkles className="relative h-6 w-6 text-purple-600 dark:text-purple-300" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-purple-900 dark:text-purple-200">
                AI is writing your report… {genSeconds}s
              </p>
              <p className="text-sm text-purple-700 dark:text-purple-300">
                Each section is generated individually with deep analysis — this
                usually takes 1–3 minutes. Please keep this tab open.
              </p>
            </div>
            <div className="hidden shrink-0 gap-1 sm:flex" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-2 w-2 animate-bounce rounded-full bg-purple-500"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {sections.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-muted-foreground">
            This report has no template sections. Create it from a template in{" "}
            <Link href="/templates" className="text-primary underline">
              Templates
            </Link>
            .
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {sections.map((section, i) => (
            <Card key={i}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{section.title}</CardTitle>
                  {section.summary && (
                    <Badge className="bg-green-100 text-green-700 hover:bg-green-100 dark:bg-green-950 dark:text-green-300">
                      ✨ AI Generated
                    </Badge>
                  )}
                </div>
                {section.description && (
                  <p className="text-sm text-muted-foreground">{section.description}</p>
                )}
                {section.metrics && section.metrics.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {section.metrics.map((m) => (
                      <Badge key={m} variant="outline" className="text-xs">
                        {m}
                      </Badge>
                    ))}
                  </div>
                )}
                {section.charts && section.charts.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {section.charts.map((c) => (
                      <Badge key={c} variant="secondary" className="text-xs">
                        📊 {c}
                      </Badge>
                    ))}
                  </div>
                )}
                {section.insights && section.insights.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-5 pt-1 text-xs text-muted-foreground">
                    {section.insights.map((ins) => (
                      <li key={ins}>{ins}</li>
                    ))}
                  </ul>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {section.summary && (
                  <div className="rounded-md border-l-4 border-blue-500 bg-blue-50 p-3 dark:bg-blue-950/40">
                    <p className="mb-1 text-xs font-semibold text-blue-700 dark:text-blue-300">
                      SUMMARY
                    </p>
                    <p className="text-sm text-blue-900 dark:text-blue-100">{section.summary}</p>
                  </div>
                )}
                <Textarea
                  value={section.content}
                  onChange={(e) => updateContent(i, e.target.value)}
                  placeholder={`Write the ${section.title} section...`}
                  rows={8}
                  className="resize-y"
                />
                {section.keyFindings && section.keyFindings.length > 0 && (
                  <div className="rounded-lg bg-yellow-50 p-4 dark:bg-yellow-950/40">
                    <h4 className="mb-2 font-semibold text-yellow-900 dark:text-yellow-200">
                      🔍 Key Findings
                    </h4>
                    <ul className="space-y-1">
                      {section.keyFindings.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-sm text-yellow-800 dark:text-yellow-200">
                          <span>•</span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {section.recommendations && section.recommendations.length > 0 && (
                  <div className="rounded-lg bg-green-50 p-4 dark:bg-green-950/40">
                    <h4 className="mb-2 font-semibold text-green-900 dark:text-green-200">
                      💡 Recommendations
                    </h4>
                    <ol className="list-inside list-decimal space-y-1">
                      {section.recommendations.map((r) => (
                        <li key={r} className="text-sm text-green-800 dark:text-green-200">
                          {r}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
