import Link from "next/link";
import { Activity, ArrowUpRight, Plus, Radio } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { getIncidents, getMonitors, percent, statusOf } from "./ui/data";
import { MonitorForm } from "./ui/monitor-form";
import {
  CountBadge,
  ErrorNotice,
  Incidents,
  MonitorStatus,
  PanelHeading,
  Shell,
} from "./ui/shared";

export const dynamic = "force-dynamic";

const displayedStatuses = ["up", "down", "pending", "paused"] as const;

const statusDotStyles: Record<(typeof displayedStatuses)[number], string> = {
  up: "bg-status-up",
  down: "bg-status-down",
  pending: "bg-status-pending",
  paused: "bg-status-paused",
};

const pulseStyles = {
  up: "bg-status-up-soft text-status-up",
  down: "bg-status-down-soft text-status-down",
  pending: "bg-status-pending-soft text-status-pending",
  paused: "bg-status-paused-soft text-status-paused",
};

function failureMessage(error: unknown) {
  return error instanceof Error ? error.message : "Could not load this data.";
}

export default async function Dashboard() {
  const [monitorResult, incidentResult] = await Promise.allSettled([
    getMonitors(),
    getIncidents(),
  ]);
  const monitors =
    monitorResult.status === "fulfilled" ? monitorResult.value : [];
  const incidents =
    incidentResult.status === "fulfilled" ? incidentResult.value : [];
  const counts = Object.fromEntries(
    displayedStatuses.map((status) => [
      status,
      monitors.filter((item) => statusOf(item) === status).length,
    ]),
  ) as Record<(typeof displayedStatuses)[number], number>;
  const overallStatus =
    monitorResult.status === "rejected"
      ? "paused"
      : counts.down > 0
        ? "down"
        : counts.pending > 0
          ? "pending"
          : monitors.length > 0
            ? "up"
            : "paused";
  const overallLabel =
    monitorResult.status === "rejected"
      ? "Signal unavailable"
      : monitors.length === 0
        ? "Ready when you are"
        : counts.down > 0
          ? `${counts.down} need${counts.down === 1 ? "s" : ""} attention`
          : counts.pending > 0
            ? "Checks are settling"
            : "All systems steady";
  const retryHref = `/?refresh=${Date.now()}`;

  return (
    <Shell>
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
              {monitorResult.status === "fulfilled" ? monitors.length : "—"}
            </strong>
            <span className="pb-1.5 text-sm text-muted-foreground">/ 50 endpoints</span>
          </div>
          <Badge
            variant="secondary"
            className={cn(
              "mt-3 w-fit rounded-full px-3 py-1 font-semibold",
              pulseStyles[overallStatus],
            )}
          >
            <span
              className={cn("size-1.5 rounded-full", statusDotStyles[overallStatus])}
              aria-hidden="true"
            />
            {overallLabel}
          </Badge>
        </div>
      </section>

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
              {monitorResult.status === "fulfilled" ? counts[status] : "—"}
            </strong>
          </div>
        ))}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
          <PanelHeading
            title="Monitors"
            description="Current status and check-based uptime over 24 hours."
            action={
              <CountBadge>
                {monitorResult.status === "fulfilled"
                  ? `${monitors.length} / 50`
                  : "— / 50"}
              </CountBadge>
            }
          />
          {monitorResult.status === "rejected" ? (
            <ErrorNotice
              message={failureMessage(monitorResult.reason)}
              href={retryHref}
            />
          ) : monitors.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-secondary text-primary">
                <Radio className="size-5" aria-hidden="true" />
              </span>
              <strong className="text-base font-semibold">No monitors yet</strong>
              <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                Add your first endpoint and we’ll keep an eye on its signal.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/70 hover:bg-muted/70">
                  <TableHead className="px-6 text-xs text-muted-foreground">
                    Monitor
                  </TableHead>
                  <TableHead className="text-xs text-muted-foreground">
                    Status
                  </TableHead>
                  <TableHead className="text-xs text-muted-foreground">
                    Uptime, 24h
                  </TableHead>
                  <TableHead className="w-12" aria-label="Details" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {monitors.map((monitor) => (
                  <TableRow key={monitor.id}>
                    <TableCell className="whitespace-normal px-6 py-4">
                      <Link
                        className="block font-semibold hover:text-primary"
                        href={`/monitors/${monitor.id}`}
                      >
                        {monitor.name}
                      </Link>
                      <span className="font-code mt-1 block max-w-[300px] truncate text-xs text-muted-foreground">
                        {monitor.url}
                      </span>
                    </TableCell>
                    <TableCell>
                      <MonitorStatus monitor={monitor} />
                    </TableCell>
                    <TableCell className="font-heading font-semibold tabular-nums">
                      {percent(monitor.uptime_24h)}
                    </TableCell>
                    <TableCell>
                      <Link
                        className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                        aria-label={`View ${monitor.name}`}
                        href={`/monitors/${monitor.id}`}
                      >
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
          <PanelHeading
            title="Recent incidents"
            description="The latest changes across your monitors."
          />
          {incidentResult.status === "rejected" ? (
            <Alert variant="destructive" className="mx-5 my-5">
              <AlertDescription>
                {failureMessage(incidentResult.reason)}
              </AlertDescription>
            </Alert>
          ) : (
            <Incidents incidents={incidents} monitors={monitors} />
          )}
        </Card>
      </div>
    </Shell>
  );
}
