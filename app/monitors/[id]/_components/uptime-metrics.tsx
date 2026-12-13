import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { latency, percent } from "../../../ui/data";
import type { Metrics } from "../../../ui/types";

export function UptimeMetrics({
  metrics,
}: {
  metrics?: Record<"24h" | "7d", Metrics>;
}) {
  return (
    <section
      className="mb-6 grid gap-4 md:grid-cols-2"
      aria-label="Uptime metrics"
    >
      {(["24h", "7d"] as const).map((period) => {
        const periodMetrics = metrics?.[period];
        return (
          <Card
            className="border-0 bg-secondary p-5 shadow-none ring-1 ring-primary/10 sm:p-6"
            key={period}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-sm font-bold">
                {period === "24h" ? "Last 24 hours" : "Last 7 days"}
              </h2>
              <Badge
                variant="outline"
                className="border-border bg-background/60 text-muted-foreground"
              >
                {periodMetrics?.completed_checks ?? 0} checks
              </Badge>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-[1fr_1fr_1.2fr]">
              <div>
                <span className="block text-xs font-semibold text-muted-foreground">
                  Uptime <small className="font-normal">check-based</small>
                </span>
                <strong className="mt-1 block font-heading text-xl font-semibold tabular-nums tracking-tight">
                  {percent(periodMetrics?.uptime)}
                </strong>
              </div>
              <div>
                <span className="block text-xs font-semibold text-muted-foreground">
                  Average latency
                </span>
                <strong className="mt-1 block font-heading text-xl font-semibold tabular-nums tracking-tight">
                  {latency(periodMetrics?.avg_latency_ms)}
                </strong>
              </div>
              <div className="col-span-2 lg:col-span-1">
                <span className="block text-xs font-semibold text-muted-foreground">
                  Min / max
                </span>
                <strong className="font-code mt-1 block text-sm font-medium">
                  {periodMetrics?.min_latency_ms == null
                    ? "No data"
                    : `${latency(periodMetrics.min_latency_ms)} / ${latency(periodMetrics.max_latency_ms)}`}
                </strong>
              </div>
            </div>
          </Card>
        );
      })}
    </section>
  );
}
