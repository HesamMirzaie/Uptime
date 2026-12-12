"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import {
  ApiError,
  Bucket,
  Feed,
  Incident,
  Monitor,
  MonitorInput,
  latency,
  localTime,
  percent,
  request,
  useResource,
} from "../../ui/data";
import { MonitorForm } from "../../ui/monitor-form";
import { Incidents, MonitorStatus, Shell, Status } from "../../ui/shared";

function Chart({ buckets }: { buckets: Bucket[] }) {
  const values = buckets.flatMap((bucket) =>
    bucket.avg_latency_ms == null ? [] : [bucket.avg_latency_ms],
  );
  if (!values.length)
    return (
      <div className="chart-empty">No successful checks in this period.</div>
    );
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
    <div className="chart">
      <div className="chart-label">{latency(actualMax)}</div>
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
              <title>
                {localTime(bucket.start_at)}: {latency(bucket.avg_latency_ms)}
              </title>
            </circle>
          );
        })}
      </svg>
      <div className="chart-axis">
        <span>{localTime(buckets[0].start_at)}</span>
        <span>Now</span>
      </div>
    </div>
  );
}

export default function MonitorDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [viewWindow, setWindow] = useState<"24h" | "7d">("24h");
  const detail = useResource<Monitor>(`/api/monitors/${id}`);
  const feed = useResource<Feed>(
    `/api/monitors/${id}/checks?window=${viewWindow}`,
  );
  const incidents = useResource<Incident[]>(`/api/incidents?monitor_id=${id}`);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const monitor = detail.data;
  async function mutate(method: string, body?: object) {
    setBusy(true);
    setActionError(null);
    try {
      await request(`/api/monitors/${id}`, {
        method,
        ...(body
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (method === "DELETE") {
        router.push("/");
        return;
      }
      setEditing(false);
      await Promise.all([
        detail.refresh(),
        feed.refresh(),
        incidents.refresh(),
      ]);
    } catch (error) {
      setActionError(
        error instanceof ApiError
          ? error
          : new ApiError("Could not connect. Try again.", 0),
      );
    } finally {
      setBusy(false);
    }
  }
  if (!monitor)
    return (
      <Shell>
        <div className="back">
          <Link href="/">← All monitors</Link>
        </div>
        <section className="panel empty">
          {detail.loading ? (
            "Loading monitor…"
          ) : detail.error?.status === 404 ? (
            <>
              <strong>Monitor not found</strong>
              <p>It may have been deleted.</p>
              <Link href="/" className="button secondary">
                Back to overview
              </Link>
            </>
          ) : (
            <span className="error" role="alert">
              {detail.error?.message || "Could not load this monitor."}{" "}
              <button
                className="text-button"
                onClick={() => void detail.refresh()}
              >
                Retry
              </button>
            </span>
          )}
        </section>
      </Shell>
    );
  const initial: MonitorInput = {
    name: monitor.name,
    url: monitor.url,
    method: monitor.method,
    interval_s: monitor.interval_s,
    timeout_s: monitor.timeout_s,
    expected_status: monitor.expected_status,
    failure_threshold: monitor.failure_threshold,
    recovery_threshold: monitor.recovery_threshold,
  };
  return (
    <Shell>
      <div className="back">
        <Link href="/">← All monitors</Link>
      </div>
      <div className="page-heading detail-heading">
        <div>
          <div className="detail-title">
            <h1>{monitor.name}</h1>
            <MonitorStatus monitor={monitor} />
          </div>
          <p className="detail-url">{monitor.url}</p>
        </div>
        <div className="heading-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => {
              setActionError(null);
              setEditing(!editing);
            }}
          >
            Edit
          </button>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => void mutate("PATCH", { paused: !monitor.paused })}
          >
            {monitor.paused ? "Resume" : "Pause"}
          </button>
          <button
            className="button danger"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Delete “${monitor.name}” and its history?`))
                void mutate("DELETE");
            }}
          >
            Delete
          </button>
        </div>
      </div>
      {actionError && !editing && (
        <p className="error action-error" role="alert">
          {actionError.message}
        </p>
      )}
      {detail.error && (
        <p className="inline-error" role="alert">
          Refresh failed. {detail.error.message}
        </p>
      )}
      {editing && (
        <section className="panel add-panel">
          <div className="panel-heading">
            <div>
              <h2>Edit monitor</h2>
              <p>Update the check configuration.</p>
            </div>
          </div>
          <MonitorForm
            initial={initial}
            busy={busy}
            error={actionError}
            onSubmit={(input) => mutate("PATCH", input)}
            onCancel={() => setEditing(false)}
          />
        </section>
      )}
      <section className="detail-metrics" aria-label="Uptime metrics">
        {(["24h", "7d"] as const).map((period) => (
          <div className="metric-group" key={period}>
            <div className="metric-heading">
              <h2>{period === "24h" ? "Last 24 hours" : "Last 7 days"}</h2>
              <span>{monitor.metrics[period].completed_checks} checks</span>
            </div>
            <div className="metric-values">
              <div>
                <span>
                  Uptime <small>check-based</small>
                </span>
                <strong>{percent(monitor.metrics[period].uptime)}</strong>
              </div>
              <div>
                <span>Average latency</span>
                <strong>
                  {latency(monitor.metrics[period].avg_latency_ms)}
                </strong>
              </div>
              <div>
                <span>Min / max</span>
                <strong className="minmax">
                  {monitor.metrics[period].min_latency_ms == null
                    ? "No data"
                    : `${latency(monitor.metrics[period].min_latency_ms)} / ${latency(monitor.metrics[period].max_latency_ms)}`}
                </strong>
              </div>
            </div>
          </div>
        ))}
      </section>
      <div className="detail-grid">
        <div className="detail-main">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Response time</h2>
                <p>Average latency of successful checks.</p>
              </div>
              <div className="segmented" aria-label="Chart window">
                {(["24h", "7d"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={viewWindow === value}
                    onClick={() => setWindow(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
            {feed.loading && !feed.data ? (
              <div className="chart-empty">Loading chart…</div>
            ) : feed.error && !feed.data ? (
              <div className="chart-empty error" role="alert">
                {feed.error.message}{" "}
                <button
                  className="text-button"
                  onClick={() => void feed.refresh()}
                >
                  Retry
                </button>
              </div>
            ) : (
              <Chart buckets={feed.data?.buckets || []} />
            )}
            {feed.data && feed.error && (
              <p className="inline-error" role="alert">
                Refresh failed. {feed.error.message}
              </p>
            )}
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Recent checks</h2>
                <p>Up to 50 checks in the selected window.</p>
              </div>
            </div>
            {feed.loading && !feed.data ? (
              <div className="empty compact">Loading checks…</div>
            ) : feed.error && !feed.data ? (
              <div className="empty compact error" role="alert">
                {feed.error.message}
              </div>
            ) : !feed.data?.checks.length ? (
              <div className="empty compact">No checks in this period.</div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Result</th>
                      <th>Status</th>
                      <th>Latency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feed.data.checks.map((check) => (
                      <tr key={check.id}>
                        <td>{localTime(check.checked_at)}</td>
                        <td>
                          <Status value={check.ok ? "up" : "down"} />{" "}
                          {!check.ok && (
                            <span className="check-error">
                              {check.error_code?.replaceAll("_", " ")}
                            </span>
                          )}
                        </td>
                        <td>{check.status_code ?? "—"}</td>
                        <td>{latency(check.latency_ms)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
        <aside className="detail-side">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Configuration</h2>
              </div>
            </div>
            <dl className="config-list">
              <div>
                <dt>Method</dt>
                <dd>{monitor.method}</dd>
              </div>
              <div>
                <dt>Check interval</dt>
                <dd>{monitor.interval_s / 60} min</dd>
              </div>
              <div>
                <dt>Timeout</dt>
                <dd>{monitor.timeout_s} sec</dd>
              </div>
              <div>
                <dt>Expected status</dt>
                <dd>{monitor.expected_status}</dd>
              </div>
              <div>
                <dt>Failures to alert</dt>
                <dd>{monitor.failure_threshold}</dd>
              </div>
              <div>
                <dt>Successes to recover</dt>
                <dd>{monitor.recovery_threshold}</dd>
              </div>
              <div>
                <dt>Next check</dt>
                <dd>
                  {monitor.paused ? "Paused" : localTime(monitor.next_check_at)}
                </dd>
              </div>
            </dl>
          </section>
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Incidents</h2>
              </div>
            </div>
            {incidents.loading && !incidents.data ? (
              <div className="empty compact">Loading incidents…</div>
            ) : incidents.error && !incidents.data ? (
              <div className="empty compact error" role="alert">
                {incidents.error.message}{" "}
                <button
                  className="text-button"
                  onClick={() => void incidents.refresh()}
                >
                  Retry
                </button>
              </div>
            ) : (
              <Incidents incidents={incidents.data || []} />
            )}
            {incidents.data && incidents.error && (
              <p className="inline-error" role="alert">
                Refresh failed. {incidents.error.message}
              </p>
            )}
          </section>
        </aside>
      </div>
    </Shell>
  );
}
