import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { latency } from "../../../ui/data";
import { LocalTime } from "../../../ui/local-time";
import { Status } from "../../../ui/status";
import type { Feed } from "../../../ui/types";
import { ErrorNotice, PanelHeading } from "../../../ui/shared";

export function RecentChecksCard({
  feed,
  window,
  error,
  retryHref,
}: {
  feed?: Feed;
  window: "24h" | "7d";
  error?: string;
  retryHref: string;
}) {
  return (
    <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
      <PanelHeading
        title="Recent checks"
        description={`Up to 50 checks in the selected ${window} window.`}
      />
      {error !== undefined ? (
        <ErrorNotice message={error} href={retryHref} />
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
  );
}
