import { Card } from "@/components/ui/card";
import type { Incident } from "../../../ui/types";
import { ErrorNotice } from "../../../ui/error-notice";
import { Incidents } from "../../../ui/incidents";
import { PanelHeading } from "../../../ui/panel-heading";

export function MonitorIncidentsCard({
  incidents,
  error,
  retryHref,
}: {
  incidents: Incident[];
  error?: string;
  retryHref: string;
}) {
  return (
    <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
      <PanelHeading title="Incidents" />
      {error !== undefined ? (
        <ErrorNotice message={error} href={retryHref} />
      ) : (
        <Incidents incidents={incidents} />
      )}
    </Card>
  );
}
