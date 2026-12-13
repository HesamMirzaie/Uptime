import Link from "next/link";
import { ArrowUpRight, Radio } from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { percent } from "./data";
import type { Monitor } from "./types";
import { CountBadge, ErrorNotice, MonitorStatus, PanelHeading } from "./shared";

export function MonitorListCard({
  monitors,
  error,
  retryHref,
}: {
  monitors: Monitor[];
  error?: string;
  retryHref: string;
}) {
  return (
    <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
      <PanelHeading
        title="Monitors"
        description="Current status and check-based uptime over 24 hours."
        action={
          <CountBadge>
            {error !== undefined ? "— / 50" : `${monitors.length} / 50`}
          </CountBadge>
        }
      />
      {error !== undefined ? (
        <ErrorNotice message={error} href={retryHref} />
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
  );
}
