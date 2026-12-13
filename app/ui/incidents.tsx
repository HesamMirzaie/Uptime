import Link from "next/link";
import { LocalTime } from "./local-time";
import type { Incident, Monitor } from "./types";
import { cn } from "@/lib/utils";

export function Incidents({
  incidents,
  monitors,
}: {
  incidents: Incident[];
  monitors?: Monitor[];
}) {
  if (!incidents.length) {
    return (
      <p className="px-6 py-9 text-center text-sm text-muted-foreground">
        No incidents yet. That’s a good sign.
      </p>
    );
  }

  return (
    <div className="divide-y divide-border px-6">
      {incidents.map((incident) => {
        const monitor = monitors?.find(
          (item) => item.id === incident.monitor_id,
        );
        const label =
          incident.resolved_at === null
            ? "Incident open"
            : incident.resolution === "config_changed"
              ? "Configuration changed"
              : "Recovered";

        return (
          <div className="flex gap-3 py-4" key={incident.id}>
            <span
              className={cn(
                "mt-1 size-2.5 shrink-0 rounded-full ring-4",
                incident.resolved_at === null
                  ? "bg-status-down ring-status-down-soft"
                  : "bg-status-up ring-status-up-soft",
              )}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <strong className="text-sm font-semibold">{label}</strong>
              {monitor && (
                <Link
                  className="mt-1 block text-sm font-medium text-primary hover:underline"
                  href={`/monitors/${monitor.id}`}
                >
                  {monitor.name}
                </Link>
              )}
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Started <LocalTime value={incident.started_at} />
                {incident.resolved_at !== null && (
                  <>
                    <span aria-hidden="true"> · </span>
                    Resolved <LocalTime value={incident.resolved_at} />
                  </>
                )}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
