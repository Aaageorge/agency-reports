"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { hasAccess, type Plan } from "@/lib/plan-access";
import { TEMPLATES, templateFields, type Template } from "@/lib/templates";
import { Lock, LayoutTemplate, Sparkles, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Client } from "@/lib/types";

interface TemplateLibraryProps {
  userPlan: Plan | string | null | undefined;
  clients?: Pick<Client, "id" | "name">[];
}

const NEW_CLIENT = "__new__";

export function TemplateLibrary({ userPlan, clients = [] }: TemplateLibraryProps) {
  const supabase = createClient();
  // Server-rendered list can be stale (e.g. client created after page load) —
  // refresh it client-side so the picker always shows every client.
  const [liveClients, setLiveClients] = useState(clients);
  useEffect(() => {
    supabase
      .from("clients")
      .select("id, name")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setLiveClients(data as Pick<Client, "id" | "name">[]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [clientChoice, setClientChoice] = useState<string>(NEW_CLIENT);
  const [clientName, setClientName] = useState("");
  const [autoGenerate, setAutoGenerate] = useState(true);
  const [creating, setCreating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genSeconds, setGenSeconds] = useState(0);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (!generating) {
      setGenSeconds(0);
      return;
    }
    const t = setInterval(() => setGenSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [generating]);

  const categories = ["all", ...Array.from(new Set(TEMPLATES.map((t) => t.category)))];
  const filtered = selectedCategory === "all" ? TEMPLATES : TEMPLATES.filter((t) => t.category === selectedCategory);
  const availableCount = TEMPLATES.filter((t) => hasAccess(userPlan, t.requiredPlan)).length;

  function openTemplate(template: Template) {
    setSelectedTemplate(template);
    setClientChoice(NEW_CLIENT);
    setClientName("");
    setAutoGenerate(true);
    setError("");
  }

  function buildSections(template: Template) {
    return template.sections.map((sec, i) => ({
      title: sec.title,
      order: i,
      content: "",
      description: sec.description,
      metrics: sec.metrics,
      charts: sec.charts,
      insights: sec.insights,
    }));
  }

  async function handleCreate() {
    if (!selectedTemplate) return;
    const isNew = clientChoice === NEW_CLIENT;
    if (isNew && !clientName.trim()) return;
    setCreating(true);
    setError("");

    let targetId: string | null = null;
    // Which report tab to generate/edit: 0 = primary, N = templates_applied[N-1]
    let targetTab = 0;

    try {
      if (isNew) {
        const res = await fetch("/api/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: clientName.trim(),
            template_id: selectedTemplate.id,
            template_sections: buildSections(selectedTemplate),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Failed to create report");
          return;
        }
        targetId = data.client.id;
      } else {
        const res = await fetch(`/api/clients/${clientChoice}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            template_id: selectedTemplate.id,
            template_sections: buildSections(selectedTemplate),
            append_template: {
              template_id: selectedTemplate.id,
              template_sections: buildSections(selectedTemplate),
            },
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Failed to apply template");
          return;
        }
        targetId = clientChoice;
        // The appended template lands at the end of templates_applied,
        // which is report tab index = applied.length (tab 0 is primary).
        const applied = Array.isArray(data.client?.templates_applied)
          ? data.client.templates_applied
          : [];
        targetTab = applied.length;
      }

      // Optionally fill sections with AI-generated content
      if (autoGenerate && targetId) {
        setCreating(false);
        setGenerating(true);
        try {
          await fetch(`/api/clients/${targetId}/generate-report`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ all: true, t: targetTab }),
          });
        } catch {
          // generation is best-effort — editor still opens with empty sections
        } finally {
          setGenerating(false);
        }
      }

      if (targetId) router.push(`/clients/${targetId}/report?t=${targetTab}`);
      router.refresh();
      // keep picker list fresh (e.g. just-created client)
      supabase
        .from("clients")
        .select("id, name")
        .order("created_at", { ascending: false })
        .then(({ data }) => {
          if (data) setLiveClients(data as Pick<Client, "id" | "name">[]);
        });
    } catch {
      setError("Something went wrong");
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <LayoutTemplate className="h-4 w-4 text-primary" />
            Template Library
          </CardTitle>
          <span className="text-sm text-muted-foreground">{availableCount} available</span>
        </CardHeader>
        <CardContent>
          <div className="mb-6 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={selectedCategory === cat ? "default" : "secondary"}
                className="rounded-full"
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((template) => {
              const Icon = template.icon;
              const isLocked = !hasAccess(userPlan, template.requiredPlan);
              return (
                <div
                  key={template.id}
                  className={cn(
                    "relative rounded-lg border p-4 transition",
                    isLocked
                      ? "border-border bg-muted/50 opacity-60"
                      : "border-border bg-card hover:border-primary/40 hover:shadow-md"
                  )}
                >
                  {isLocked && (
                    <Lock className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" />
                  )}
                  <Icon className="mb-2 h-8 w-8 text-primary" />
                  <h4 className="font-semibold">{template.name}</h4>
                  <p className="mb-1 text-sm text-muted-foreground">{template.description}</p>
                  <div className="mb-2 flex flex-wrap gap-1">
                    {template.sections.slice(0, 3).map((sec) => (
                      <Badge key={sec.title} variant="outline" className="text-[10px] font-normal">
                        {sec.title}
                      </Badge>
                    ))}
                    {template.sections.length > 3 && (
                      <Badge variant="outline" className="text-[10px] font-normal">
                        +{template.sections.length - 3} more
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary">{template.category}</Badge>
                    {isLocked ? (
                      <Link href="/pricing" className="text-xs font-medium capitalize text-primary hover:underline">
                        Upgrade to {template.requiredPlan}
                      </Link>
                    ) : (
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openTemplate(template)}>
                        Use Template
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!selectedTemplate} onOpenChange={(open) => !open && !generating && setSelectedTemplate(null)}>
        <DialogContent>
          {generating ? (
            <div className="flex flex-col items-center gap-5 py-12 text-center">
              <div className="relative flex h-16 w-16 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-purple-400 opacity-40" />
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-purple-400 opacity-30 [animation-delay:0.6s]" />
                <Sparkles className="relative h-8 w-8 text-purple-600 dark:text-purple-300" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">
                  AI is writing the best report for you…
                </h3>
                <p className="text-sm text-muted-foreground">
                  Our AI is analyzing the data and crafting every section with
                  deep insights. This usually takes 1–3 minutes.
                </p>
                <p className="text-xs font-medium uppercase tracking-wide text-purple-600 dark:text-purple-300">
                  {genSeconds}s elapsed — please be patient and keep this tab open
                </p>
              </div>
              <div className="w-full max-w-xs space-y-2 rounded-lg border bg-muted/40 p-4 text-left text-sm text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-500" />
                  Reading the client&rsquo;s metrics
                </p>
                <p className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-500" />
                  Writing analysis &amp; recommendations
                </p>
                <p className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-500" />
                  Polishing the final report
                </p>
              </div>
            </div>
          ) : (
          <>
          <DialogHeader>
            <DialogTitle>Use {selectedTemplate?.name}</DialogTitle>
            <DialogDescription>
              {selectedTemplate?.sections.length} sections will be added to the report.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {liveClients.length > 0 && (
              <div className="space-y-2">
                <Label>Apply to</Label>
                <Select value={clientChoice} onValueChange={setClientChoice}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NEW_CLIENT}>+ New client</SelectItem>
                    {liveClients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {clientChoice === NEW_CLIENT && (
              <div className="space-y-2">
                <Label htmlFor="report-client-name">Client name</Label>
                <Input
                  id="report-client-name"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Acme Corp"
                  onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                />
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-purple-50 p-3 dark:bg-purple-950/40">
              <input
                type="checkbox"
                checked={autoGenerate}
                onChange={(e) => setAutoGenerate(e.target.checked)}
                className="mt-1 h-4 w-4 rounded text-purple-600"
              />
              <div>
                <div className="font-medium text-purple-900 dark:text-purple-200">
                  🤖 Auto-generate with AI
                </div>
                <div className="text-sm text-purple-700 dark:text-purple-300">
                  Automatically fill all sections with AI analysis after applying template
                </div>
              </div>
            </label>

            {selectedTemplate && (
              <div className="flex flex-wrap gap-1 pt-1">
                {templateFields(selectedTemplate).map((f) => (
                  <Badge key={f} variant="outline" className="text-xs">
                    {f}
                  </Badge>
                ))}
              </div>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedTemplate(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={creating || generating || (clientChoice === NEW_CLIENT && !clientName.trim())}
            >
              {generating
                ? "Generating..."
                : creating
                  ? "Creating..."
                  : clientChoice === NEW_CLIENT
                    ? "Create report"
                    : "Apply template"}
            </Button>
          </DialogFooter>
          </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
