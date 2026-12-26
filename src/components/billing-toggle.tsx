"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function BillingToggle({
  annual,
  onChange,
}: {
  annual: boolean;
  onChange: (annual: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-center gap-4">
      <span className={cn("text-sm", !annual ? "font-semibold" : "text-muted-foreground")}>
        Monthly
      </span>
      <button
        type="button"
        onClick={() => onChange(!annual)}
        className={cn(
          "relative h-7 w-12 rounded-full transition-colors",
          annual ? "bg-primary" : "bg-muted"
        )}
        aria-label="Toggle annual billing"
        aria-pressed={annual}
      >
        <span
          className={cn(
            "absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform",
            annual ? "translate-x-6" : "translate-x-1"
          )}
        />
      </button>
      <span className={cn("text-sm", annual ? "font-semibold" : "text-muted-foreground")}>
        Annual
        <Badge variant="secondary" className="ml-2">Save 20%</Badge>
      </span>
    </div>
  );
}
