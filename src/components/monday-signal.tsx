import type { MondaySignal } from "@/lib/monday-signal";

// On-screen rendering of the Monday Signal — same content as the
// one-page PDF, used for previews (e.g. the /demo page).
export function MondaySignalCard({ signal }: { signal: MondaySignal }) {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border bg-card p-8 shadow-sm">
      <div className="border-b pb-4">
        <h2 className="text-2xl font-bold tracking-tight">
          {signal.clientName}
          <span className="ml-2 text-lg font-medium text-muted-foreground">
            — Monday Signal
          </span>
        </h2>
        {signal.weekLabel && (
          <p className="mt-1 text-sm text-muted-foreground">{signal.weekLabel}</p>
        )}
      </div>

      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
          Result
        </p>
        <p className="mt-1 text-base font-semibold">{signal.resultHeadline}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {signal.resultContext.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {signal.spendLine && (
          <p className="mt-2 text-sm font-medium">{signal.spendLine}</p>
        )}
      </div>

      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
          Decision
        </p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
          {signal.decisions.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ol>
      </div>

      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
          Next date
        </p>
        <p className="mt-1 text-sm">
          {signal.nextWhat}
          {signal.nextBy ? ` ${signal.nextBy}` : ""}.
        </p>
        {signal.contingency && (
          <p className="mt-1 text-sm text-muted-foreground">{signal.contingency}</p>
        )}
      </div>

      {signal.empty && signal.checklist.length > 0 && (
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Setup checklist
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {signal.checklist.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
        </div>
      )}

      <p className="mt-6 border-t pt-3 text-xs text-muted-foreground">
        — prepared by {signal.agencyName ?? "your agency"}
      </p>
    </div>
  );
}
