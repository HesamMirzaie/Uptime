import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  ApiError,
  getFeed,
  getIncidents,
  getMonitor,
  latency,
  percent,
} from "../../ui/data";
import { LocalTime } from "../../ui/local-time";
import { MonitorControls } from "../../ui/monitor-controls";
import {
  ErrorNotice,
  Incidents,
  MonitorStatus,
  PanelHeading,
  Shell,
  Status,
} from "../../ui/shared";
import type { Bucket, Feed, Incident, Monitor } from "../../ui/types";

export const dynamic = "force-dynamic";

function failureMessage(error: unknown) {
  return error instanceof Error ? error.message : "Could not load this data.";
}

function Chart({ buckets }: { buckets: Bucket[] }) {
  const values = buckets.flatMap((bucket) =>
    bucket.avg_latency_ms == null ? [] : [bucket.avg_latency_ms],
  );
  if (!values.length) {
    return (
      <div className="flex min-h-[200px] items-center justify-center px-6 text-sm text-muted-foreground">
        No successful checks in this period.
      </div>
    );
  }

  const actualMax = Math.max(...values);
  const max = Math.max(actualMax, 1);
  const point = (value: number, index: number) => ({
    x: 12 + (index * 576) / Math.max(buckets.length - 1, 1),
    y: 145 - (value / max) * 120,
  });
  const lines: string[][] = [];
  let line: string[] = [];

  buckets.forEach((bucket, index) => {
    if (bucket.avg_latency_ms == null) {
      if (line.length) lines.push(line);
      line = [];
      return;
    }

    const { x, y } = point(bucket.avg_latency_ms, index);
    line.push(`${x},${y}`);
  });
  if (line.length) lines.push(line);

  return (
    <div className="chart relative px-5 pb-6 pt-4 sm:px-6">
      <div className="mb-2 text-xs text-muted-foreground">
        {latency(actualMax)}
      </div>
      <svg
        viewBox="0 0 600 160"
        role="img"
        aria-label="Average successful check latency over time"
        preserveAspectRatio="none"
      >
        <line x1="12" x2="588" y1="25" y2="25" />
        <line x1="12" x2="588" y1="85" y2="85" />
        <line x1="12" x2="588" y1="145" y2="145" />
        {lines.map((segment, index) => (
          <polyline key={index} points={segment.join(" ")} />
        ))}
        {buckets.map((bucket, index) => {
          if (bucket.avg_latency_ms == null) return null;
          const { x, y } = point(bucket.avg_latency_ms, index);
          return (
            <circle key={bucket.start_at} cx={x} cy={y} r="3">
              <title>{`${new Date(bucket.start_at).toISOString()}: ${latency(bucket.avg_latency_ms)}`}</title>
            </circle>
          );
        })}
      </svg>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <LocalTime value={buckets[0].start_at} />
        <span>Now</span>
      </div>
    </div>
  );
}

type MonitorPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ window?: string; refresh?: string }>;
};

export default async function MonitorDetail({
  params,
  searchParams,
}: MonitorPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const window = query.window === "7d" ? "7d" : "24h";
  let monitor: Monitor;

  try {
    monitor = await getMonitor(id);
  } catch (error) {
    const retryHref = `/monitors/${encodeURIComponent(id)}?refresh=${Date.now()}`;

    return (
      <Shell>
        <div className="mb-5">
          <Link
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "-ml-2 text-muted-foreground",
            )}
            href="/"
          >
            <ArrowLeft />
            All monitors
          </Link>
        </div>
        <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
          <PanelHeading
            title={
              error instanceof ApiError && error.status === 404
                ? "Monitor not found"
                : "Monitor unavailable"
            }
          />
          {error instanceof ApiError && error.status === 404 ? (
            <div className="px-6 py-8 text-center">
              <p className="text-sm text-muted-foreground">
                It may have been deleted.
              </p>
              <Link
                href="/"
                className={cn(buttonVariants({ variant: "outline" }), "mt-5")}
              >
                Back to overview
              </Link>
            </div>
          ) : (
            <ErrorNotice message={failureMessage(error)} href={retryHref} />
          )}
        </Card>
      </Shell>
    );
  }

  const [feedResult, incidentResult] = await Promise.allSettled([
    getFeed(id, window),
    getIncidents(id),
  ]);
  const feed: Feed | undefined =
    feedResult.status === "fulfilled" ? feedResult.value : undefined;
  const incidents: Incident[] =
    incidentResult.status === "fulfilled" ? incidentResult.value : [];
  const retryHref = `/monitors/${encodeURIComponent(id)}?window=${window}&refresh=${Date.now()}`;
  const metrics = monitor.metrics;

  return (
    <Shell>
      <div className="mb-5">
        <Link
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "-ml-2 text-muted-foreground",
          )}
          href="/"
        >
          <ArrowLeft />
          All monitors
        </Link>
      </div>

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

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5">
          <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
            <PanelHeading
              title="Response time"
              description="Average latency of successful checks."
              action={
                <div
                  className="flex rounded-lg bg-muted p-1"
                  aria-label="Chart window"
                >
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
                      href={`/monitors/${encodeURIComponent(id)}?window=${value}`}
                      key={value}
                    >
                      {value}
                    </Link>
                  ))}
                </div>
              }
            />
            {feedResult.status === "rejected" ? (
              <ErrorNotice
                message={failureMessage(feedResult.reason)}
                href={retryHref}
              />
            ) : (
              <Chart buckets={feed?.buckets ?? []} />
            )}
          </Card>

          <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
            <PanelHeading
              title="Recent checks"
              description={`Up to 50 checks in the selected ${window} window.`}
            />
            {feedResult.status === "rejected" ? (
              <ErrorNotice
                message={failureMessage(feedResult.reason)}
                href={retryHref}
              />
            ) : !feed?.checks.length ? (
              <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                No checks in this period.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
                    <TableHead className="px-6 text-xs text-muted-foreground">
                      Time
                    </TableHead>
                    <TableHead className="text-xs text-muted-foreground">
                      Result
                    </TableHead>
                    <TableHead className="text-xs text-muted-foreground">
                      Status
                    </TableHead>
                    <TableHead className="text-xs text-muted-foreground">
                      Latency
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {feed.checks.map((check) => (
                    <TableRow key={check.id}>
                      <TableCell className="px-6">
                        <LocalTime value={check.checked_at} />
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <Status value={check.ok ? "up" : "down"} />
                          {!check.ok && check.error_code && (
                            <span className="text-xs text-muted-foreground">
                              {check.error_code.replaceAll("_", " ")}
                            </span>
                          )}
                        </span>
                      </TableCell>
                      <TableCell>{check.status_code ?? "—"}</TableCell>
                      <TableCell>{latency(check.latency_ms)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>

        <aside className="grid gap-5">
          <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
            <PanelHeading title="Configuration" />
            <dl className="divide-y divide-border px-6 pb-2">
              <ConfigRow label="Method">{monitor.method}</ConfigRow>
              <ConfigRow label="Check interval">
                {monitor.interval_s / 60} min
              </ConfigRow>
              <ConfigRow label="Timeout">{monitor.timeout_s} sec</ConfigRow>
              <ConfigRow label="Expected status">
                {monitor.expected_status}
              </ConfigRow>
              <ConfigRow label="Failures to alert">
                {monitor.failure_threshold}
              </ConfigRow>
              <ConfigRow label="Successes to recover">
                {monitor.recovery_threshold}
              </ConfigRow>
              <ConfigRow label="Next check">
                {monitor.paused ? (
                  "Paused"
                ) : (
                  <LocalTime value={monitor.next_check_at} />
                )}
              </ConfigRow>
            </dl>
          </Card>

          <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
            <PanelHeading title="Incidents" />
            {incidentResult.status === "rejected" ? (
              <ErrorNotice
                message={failureMessage(incidentResult.reason)}
                href={retryHref}
              />
            ) : (
              <Incidents incidents={incidents} />
            )}
          </Card>
        </aside>
      </div>
    </Shell>
  );
}

function ConfigRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-4 py-3 text-xs">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-code m-0 text-right font-medium">{children}</dd>
    </div>
  );
}
