import { MonitorControls } from "../../../ui/monitor-controls";
import { MonitorStatus } from "../../../ui/monitor-status";
import type { Monitor } from "../../../ui/types";

export function MonitorHeader({ monitor }: { monitor: Monitor }) {
  return (
    <div className="mb-7 flex flex-wrap items-center justify-between gap-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="break-words font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            {monitor.name}
          </h1>
          <MonitorStatus monitor={monitor} />
        </div>
        <p className="font-code mt-2 break-all text-xs text-muted-foreground sm:text-sm">
          {monitor.url}
        </p>
      </div>
      <MonitorControls monitor={monitor} />
    </div>
  );
}
