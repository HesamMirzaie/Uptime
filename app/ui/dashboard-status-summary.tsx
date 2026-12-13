import { cn } from "@/lib/utils";
import { statusOf } from "./data";
import type { Monitor } from "./types";

const displayedStatuses = ["up", "down", "pending", "paused"] as const;

const statusDotStyles: Record<(typeof displayedStatuses)[number], string> = {
  up: "bg-status-up",
  down: "bg-status-down",
  pending: "bg-status-pending",
  paused: "bg-status-paused",
};

export function DashboardStatusSummary({
  monitors,
  available,
}: {
  monitors: Monitor[];
  available: boolean;
}) {
  return (
    <section
      className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4"
      aria-label="Monitor status summary"
    >
      {displayedStatuses.map((status) => (
        <div
          className="flex items-center justify-between gap-3 border-b border-r border-border p-4 last:border-r-0 sm:border-b-0 sm:px-5 sm:py-4"
          key={status}
        >
          <span className="flex items-center gap-2 text-sm font-medium capitalize text-muted-foreground">
            <span
              className={cn("size-2 rounded-full", statusDotStyles[status])}
              aria-hidden="true"
            />
            {status}
          </span>
          <strong className="font-heading text-xl font-semibold tabular-nums">
            {available
              ? monitors.filter((monitor) => statusOf(monitor) === status).length
              : "—"}
          </strong>
        </div>
      ))}
    </section>
  );
}
