import Link from "next/link";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ApiError } from "../../../ui/data";
import { ErrorNotice } from "../../../ui/error-notice";
import { PanelHeading } from "../../../ui/panel-heading";
import { Shell } from "../../../ui/shell";
import { MonitorBackLink } from "./monitor-back-link";

function failureMessage(error: unknown) {
  return error instanceof Error ? error.message : "Could not load this data.";
}

export function MonitorUnavailable({
  id,
  error,
}: {
  id: string;
  error: unknown;
}) {
  const notFound = error instanceof ApiError && error.status === 404;
  const retryHref = `/monitors/${encodeURIComponent(id)}?refresh=${Date.now()}`;

  return (
    <Shell>
      <MonitorBackLink />
      <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
        <PanelHeading title={notFound ? "Monitor not found" : "Monitor unavailable"} />
        {notFound ? (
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
