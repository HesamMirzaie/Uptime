import Link from "next/link";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Bucket } from "../../../ui/types";
import { ErrorNotice, PanelHeading } from "../../../ui/shared";
import { LatencyChart } from "./latency-chart";

export function ResponseTimeCard({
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
  return (
    <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
      <PanelHeading
        title="Response time"
        description="Average latency of successful checks."
        action={
          <div className="flex rounded-lg bg-muted p-1" aria-label="Chart window">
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
        }
      />
      {error !== undefined ? (
        <ErrorNotice message={error} href={retryHref} />
      ) : (
        <LatencyChart buckets={buckets} />
      )}
    </Card>
  );
}
