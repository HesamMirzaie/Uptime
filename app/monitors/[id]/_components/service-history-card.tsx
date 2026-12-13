import Link from "next/link";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Bucket } from "../../../ui/types";
import { ErrorNotice } from "../../../ui/error-notice";
import { PanelHeading } from "../../../ui/panel-heading";
import { CheckOutcomesChart } from "./check-outcomes-chart";
import { LatencyChart } from "./latency-chart";

export function ServiceHistoryCard({
  monitorId,
  window,
  buckets,
  error,
  retryHref,
}: {
  monitorId: string;
  window: "24h" | "7d";
  buckets: Bucket[];
  error?: string;
  retryHref: string;
}) {
  const bucketDescription = window === "24h" ? "hour" : "six-hour period";
  const rangeLabel = window === "24h" ? "24-hour" : "7-day";
  const latencyDescription = `Average latency from successful checks in each ${bucketDescription}, measured in milliseconds.`;

  return (
    <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
      <PanelHeading
        title="Service history"
        description={`Rolling ${rangeLabel} view. Range applies to both charts.`}
        action={
          <div
            className="flex items-center gap-2"
            role="group"
            aria-label="Chart time range"
          >
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Range
            </span>
            <div className="flex rounded-lg bg-muted p-1">
              {(["24h", "7d"] as const).map((value) => (
                <Link
                  className={cn(
                    buttonVariants({
                      variant: value === window ? "secondary" : "ghost",
                      size: "sm",
                    }),
                    "h-7 px-2.5",
                  )}
                  aria-current={value === window ? "page" : undefined}
                  href={`/monitors/${encodeURIComponent(monitorId)}?window=${value}`}
                  key={value}
                >
                  {value}
                </Link>
              ))}
            </div>
          </div>
        }
      />

      {error !== undefined ? (
        <ErrorNotice message={error} href={retryHref} />
      ) : (
        <>
          <section aria-labelledby="latency-chart-heading" className="py-4">
            <div className="px-5 sm:px-6">
              <h3
                id="latency-chart-heading"
                className="font-heading text-sm font-semibold"
              >
                Response time
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {latencyDescription}
              </p>
            </div>
            <LatencyChart buckets={buckets} key={window} />
          </section>

          <section
            aria-labelledby="check-outcomes-chart-heading"
            className="border-t border-border py-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 px-5 sm:px-6">
              <div>
                <h3
                  id="check-outcomes-chart-heading"
                  className="font-heading text-sm font-semibold"
                >
                  Check outcomes
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Completed checks in each {bucketDescription}.
                </p>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-2 rounded-sm bg-status-up"
                    aria-hidden="true"
                  />
                  Successful
                </span>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-2 rounded-sm bg-status-down"
                    aria-hidden="true"
                  />
                  Failed
                </span>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-2 rounded-sm border border-muted-foreground border-dashed"
                    aria-hidden="true"
                  />
                  No checks
                </span>
              </div>
            </div>
            <CheckOutcomesChart buckets={buckets} key={`${window}-outcomes`} />
          </section>
        </>
      )}
    </Card>
  );
}
