import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import type { Incident, Monitor } from "./types";
import { Incidents, PanelHeading } from "./shared";

export function RecentIncidentsCard({
  incidents,
  monitors,
  error,
}: {
  incidents: Incident[];
  monitors: Monitor[];
  error?: string;
}) {
  return (
    <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
      <PanelHeading
        title="Recent incidents"
        description="The latest changes across your monitors."
      />
      {error !== undefined ? (
        <Alert variant="destructive" className="mx-5 my-5">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <Incidents incidents={incidents} monitors={monitors} />
      )}
    </Card>
  );
}
