import Link from "next/link";
import { Activity } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LocalTime } from "./local-time";
import { statusOf } from "./data";
import type { Incident, Monitor } from "./types";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-border/80 bg-background">
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-3 font-heading text-lg font-bold tracking-tight"
          >
            <span
              className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"
              aria-hidden="true"
            >
              <Activity className="size-5" strokeWidth={2.5} />
            </span>
            <span className="flex items-center gap-2">
              UptimeHQ
              <Badge variant="secondary" className="font-sans text-[11px]">
                Lite
              </Badge>
            </span>
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <span
              className="size-2 rounded-full bg-status-up ring-[3px] ring-status-up-soft"
              aria-hidden="true"
            />
            Local monitor
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1240px] px-5 py-8 sm:px-8 sm:py-10">
        {children}
      </main>
    </>
  );
}

const statusStyles: Record<string, string> = {
  up: "bg-status-up-soft text-status-up",
  down: "bg-status-down-soft text-status-down",
  pending: "bg-status-pending-soft text-status-pending",
  paused: "bg-status-paused-soft text-status-paused",
};

const statusLabels: Record<string, string> = {
  up: "Up",
  down: "Down",
  pending: "Pending",
  paused: "Paused",
};

export function Status({ value }: { value: string }) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "gap-1.5 rounded-full px-2.5 py-1 font-semibold",
        statusStyles[value] ?? "bg-secondary text-secondary-foreground",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {statusLabels[value] ?? value}
    </Badge>
  );
}

export function MonitorStatus({ monitor }: { monitor: Monitor }) {
  return <Status value={statusOf(monitor)} />;
}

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

export function RetryLink({ href }: { href: string }) {
  return (
    <a
      className={buttonVariants({ variant: "outline", size: "sm" })}
      href={href}
    >
      Retry
    </a>
  );
}

export function ErrorNotice({
  message,
  href,
}: {
  message: string;
  href: string;
}) {
  return (
    <Alert variant="destructive" className="mx-5 my-5 items-center">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        <RetryLink href={href} />
      </AlertDescription>
    </Alert>
  );
}

export function PanelHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-5 sm:px-6">
      <div className="space-y-1">
        <h2 className="font-heading text-base font-semibold tracking-tight">
          {title}
        </h2>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function CountBadge({ children }: { children: React.ReactNode }) {
  return (
    <Badge variant="outline" className="bg-background text-muted-foreground">
      {children}
    </Badge>
  );
}
