import Link from "next/link";
import { Card } from "@/components/ui/card";
import { percent, statusOf } from "./data";
import { ErrorNotice } from "./error-notice";
import { PanelHeading } from "./panel-heading";
import { Status } from "./status";
import type { Monitor } from "./types";

const uptimeColors: Record<string, string> = {
  up: "bg-status-up",
  down: "bg-status-down",
  pending: "bg-status-pending",
  paused: "bg-status-paused",
};

function uptimeOrder(a: Monitor, b: Monitor) {
  const aUptime = a.uptime_24h;
  const bUptime = b.uptime_24h;

  if (aUptime == null && bUptime != null) return 1;
  if (aUptime != null && bUptime == null) return -1;
  if (aUptime != null && bUptime != null && aUptime !== bUptime) {
    return aUptime - bUptime;
  }
  return a.name.localeCompare(b.name);
}

export function ServiceUptimeChart({
  monitors,
  error,
  retryHref,
}: {
  monitors: Monitor[];
  error?: string;
  retryHref: string;
}) {
  const orderedMonitors = [...monitors].sort(uptimeOrder);
  const visibleMonitors = orderedMonitors.slice(0, 10);
  const remainingMonitors = orderedMonitors.slice(10);
  const renderRows = (rows: Monitor[]) =>
    rows.map((monitor) => {
      const uptime = monitor.uptime_24h;
      const progress =
        uptime == null ? null : Math.min(100, Math.max(0, uptime * 100));
      const status = statusOf(monitor);

      return (
        <div
          className="grid grid-cols-[minmax(7rem,1fr)_minmax(5rem,2fr)_4.5rem_auto] items-center gap-3 border-t border-border px-5 py-3 first:border-t-0 sm:grid-cols-[minmax(10rem,1fr)_minmax(8rem,2fr)_5rem_auto] sm:gap-4 sm:px-6"
          key={monitor.id}
        >
          <Link
            className="min-w-0 rounded-sm"
            href={`/monitors/${monitor.id}`}
          >
            <span className="block truncate text-sm font-semibold hover:text-primary">
              {monitor.name}
            </span>
            <span className="font-code mt-1 block truncate text-[11px] text-muted-foreground">
              {monitor.url}
            </span>
          </Link>
          {uptime == null ? (
            <div
              className="h-2.5 rounded-full bg-muted"
              aria-label={`${monitor.name}: no uptime data`}
            />
          ) : (
            <div
              className="h-2.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={`${monitor.name} 24-hour uptime`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress ?? 0}
              aria-valuetext={percent(uptime)}
            >
              <div
                className={`h-full rounded-full ${uptimeColors[status]}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
          <span className="font-code text-right text-xs font-medium tabular-nums">
            {percent(uptime)}
          </span>
          <Status value={status} />
        </div>
      );
    });

  return (
    <Card className="mb-6 overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
      <PanelHeading
        title="Service uptime"
        description="24-hour uptime, ranked lowest first."
      />
      {error !== undefined ? (
        <ErrorNotice message={error} href={retryHref} />
      ) : monitors.length === 0 ? (
        <p className="px-6 py-8 text-center text-sm text-muted-foreground">
          Uptime will appear after your first completed check.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(7rem,1fr)_minmax(5rem,2fr)_4.5rem_auto] items-end gap-3 px-5 pb-2 pt-4 text-[11px] text-muted-foreground sm:grid-cols-[minmax(10rem,1fr)_minmax(8rem,2fr)_5rem_auto] sm:gap-4 sm:px-6">
            <span>Service</span>
            <span className="flex justify-between">
              <span>0%</span>
              <span>100%</span>
            </span>
            <span className="text-right">Uptime</span>
            <span className="sr-only">Current status</span>
          </div>
          <div>{renderRows(visibleMonitors)}</div>
          {remainingMonitors.length > 0 && (
            <details className="border-t border-border">
              <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-primary marker:text-primary hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-6">
                Show all services
              </summary>
              <div className="border-t border-border">
                {renderRows(remainingMonitors)}
              </div>
            </details>
          )}
        </>
      )}
    </Card>
  );
}
