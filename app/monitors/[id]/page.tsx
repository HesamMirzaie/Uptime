import { getFeed, getIncidents, getMonitor } from "../../ui/data";
import type { Feed, Incident, Monitor } from "../../ui/types";
import { Shell } from "../../ui/shell";
import { ConfigurationCard } from "./_components/configuration-card";
import { MonitorBackLink } from "./_components/monitor-back-link";
import { MonitorHeader } from "./_components/monitor-header";
import { MonitorIncidentsCard } from "./_components/monitor-incidents-card";
import { MonitorUnavailable } from "./_components/monitor-unavailable";
import { RecentChecksCard } from "./_components/recent-checks-card";
import { ServiceHistoryCard } from "./_components/service-history-card";
import { UptimeMetrics } from "./_components/uptime-metrics";

export const dynamic = "force-dynamic";

function failureMessage(error: unknown) {
  return error instanceof Error ? error.message : "Could not load this data.";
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
    return <MonitorUnavailable id={id} error={error} />;
  }

  const [feedResult, incidentResult] = await Promise.allSettled([
    getFeed(id, window),
    getIncidents(id),
  ]);
  const feed: Feed | undefined =
    feedResult.status === "fulfilled" ? feedResult.value : undefined;
  const incidents: Incident[] =
    incidentResult.status === "fulfilled" ? incidentResult.value : [];
  const feedError =
    feedResult.status === "rejected"
      ? failureMessage(feedResult.reason)
      : undefined;
  const incidentError =
    incidentResult.status === "rejected"
      ? failureMessage(incidentResult.reason)
      : undefined;
  const retryHref = `/monitors/${encodeURIComponent(id)}?window=${window}&refresh=${Date.now()}`;

  return (
    <Shell>
      <MonitorBackLink />
      <MonitorHeader monitor={monitor} />
      <UptimeMetrics metrics={monitor.metrics} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5">
          <ServiceHistoryCard
            monitorId={id}
            window={window}
            buckets={feed?.buckets ?? []}
            error={feedError}
            retryHref={retryHref}
          />
          <RecentChecksCard
            feed={feed}
            window={window}
            error={feedError}
            retryHref={retryHref}
          />
        </div>

        <aside className="grid gap-5">
          <ConfigurationCard monitor={monitor} />
          <MonitorIncidentsCard
            incidents={incidents}
            error={incidentError}
            retryHref={retryHref}
          />
        </aside>
      </div>
    </Shell>
  );
}
