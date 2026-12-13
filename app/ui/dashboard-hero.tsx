import { Activity, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { MonitorForm } from "./monitor-form";

const statusDotStyles = {
  up: "bg-status-up",
  down: "bg-status-down",
  pending: "bg-status-pending",
  paused: "bg-status-paused",
} as const;

const pulseStyles = {
  up: "bg-status-up-soft text-status-up",
  down: "bg-status-down-soft text-status-down",
  pending: "bg-status-pending-soft text-status-pending",
  paused: "bg-status-paused-soft text-status-paused",
} as const;

export function DashboardHero({
  monitorCount,
  status,
  statusLabel,
}: {
  monitorCount?: number;
  status: keyof typeof statusDotStyles;
  statusLabel: string;
}) {
  return (
    <section className="mb-6 grid gap-5 rounded-2xl border border-primary/15 bg-secondary p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-stretch">
      <div className="flex flex-col items-start justify-center">
        <p className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-primary">
          <span className="size-2 rounded-sm bg-accent" aria-hidden="true" />
          Monitoring desk
        </p>
        <h1 className="max-w-2xl font-heading text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          A clear signal for every service.
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
          Keep availability, response time, and incidents in view without the
          noise.
        </p>
        <Dialog>
          <DialogTrigger asChild>
            <Button className="mt-6" size="lg">
              <Plus />
              Add monitor
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>Add a monitor</DialogTitle>
              <DialogDescription>
                Choose an endpoint and how often to check it.
              </DialogDescription>
            </DialogHeader>
            <MonitorForm />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex min-h-48 flex-col justify-between rounded-xl bg-card p-5 ring-1 ring-primary/10 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">System pulse</span>
          <span
            className="grid size-10 place-items-center rounded-xl bg-accent/20 text-accent-foreground"
            aria-hidden="true"
          >
            <Activity className="size-5" />
          </span>
        </div>
        <div className="mt-5 flex items-end gap-2">
          <strong className="font-heading text-4xl font-bold tabular-nums tracking-tight">
            {monitorCount ?? "—"}
          </strong>
          <span className="pb-1.5 text-sm text-muted-foreground">
            / 50 endpoints
          </span>
        </div>
        <Badge
          variant="secondary"
          className={cn(
            "mt-3 w-fit rounded-full px-3 py-1 font-semibold",
            pulseStyles[status],
          )}
        >
          <span
            className={cn("size-1.5 rounded-full", statusDotStyles[status])}
            aria-hidden="true"
          />
          {statusLabel}
        </Badge>
      </div>
    </section>
  );
}
