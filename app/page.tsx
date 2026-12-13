import { getIncidents, getMonitors, statusOf } from "./ui/data";
import { DashboardHero } from "./ui/dashboard-hero";
import { DashboardStatusSummary } from "./ui/dashboard-status-summary";
import { MonitorListCard } from "./ui/monitor-list-card";
import { RecentIncidentsCard } from "./ui/recent-incidents-card";
import { ServiceUptimeChart } from "./ui/service-uptime-chart";
import { Shell } from "./ui/shell";

export const dynamic = "force-dynamic";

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
  const monitorError =
    monitorResult.status === "rejected"
      ? failureMessage(monitorResult.reason)
      : undefined;
  const incidentError =
    incidentResult.status === "rejected"
      ? failureMessage(incidentResult.reason)
      : undefined;
  const monitorAvailable = monitorResult.status === "fulfilled";
  const counts = {
    down: monitors.filter((monitor) => statusOf(monitor) === "down").length,
    pending: monitors.filter((monitor) => statusOf(monitor) === "pending").length,
  };
  const overallStatus =
    !monitorAvailable
      ? "paused"
      : counts.down > 0
        ? "down"
        : counts.pending > 0
          ? "pending"
          : monitors.length > 0
            ? "up"
            : "paused";
  const overallLabel = !monitorAvailable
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
      <DashboardHero
        monitorCount={monitorAvailable ? monitors.length : undefined}
        status={overallStatus}
        statusLabel={overallLabel}
      />
      <DashboardStatusSummary
        monitors={monitors}
        available={monitorAvailable}
      />
      <ServiceUptimeChart
        monitors={monitors}
        error={monitorError}
        retryHref={retryHref}
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <MonitorListCard
          monitors={monitors}
          error={monitorError}
          retryHref={retryHref}
        />
        <RecentIncidentsCard
          incidents={incidents}
          monitors={monitors}
          error={incidentError}
        />
      </div>
    </Shell>
  );
}
