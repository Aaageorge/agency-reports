import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small "?" affordance with a native tooltip — zero-JS-weight explanation. */
export function InfoTooltip({ text, className }: { text: string; className?: string }) {
  return (
    <span title={text} className={cn("inline-flex cursor-help", className)} aria-label={text}>
      <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
    </span>
  );
}
