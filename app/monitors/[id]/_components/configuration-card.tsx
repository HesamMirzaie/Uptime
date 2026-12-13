import { Card } from "@/components/ui/card";
import { LocalTime } from "../../../ui/local-time";
import type { Monitor } from "../../../ui/types";
import { PanelHeading } from "../../../ui/panel-heading";

export function ConfigurationCard({ monitor }: { monitor: Monitor }) {
  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "Method", value: monitor.method },
    { label: "Check interval", value: `${monitor.interval_s / 60} min` },
    { label: "Timeout", value: `${monitor.timeout_s} sec` },
    { label: "Expected status", value: monitor.expected_status },
    { label: "Failures to alert", value: monitor.failure_threshold },
    { label: "Successes to recover", value: monitor.recovery_threshold },
    {
      label: "Next check",
      value: monitor.paused ? "Paused" : <LocalTime value={monitor.next_check_at} />,
    },
  ];

  return (
    <Card className="overflow-hidden border-0 bg-card p-0 shadow-none ring-1 ring-border">
      <PanelHeading title="Configuration" />
      <dl className="divide-y divide-border px-6 pb-2">
        {rows.map(({ label, value }) => (
          <div className="flex justify-between gap-4 py-3 text-xs" key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-code m-0 text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
