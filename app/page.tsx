"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ApiError,
  Incident,
  Monitor,
  MonitorInput,
  percent,
  request,
  statusOf,
  useResource,
} from "./ui/data";
import { MonitorForm } from "./ui/monitor-form";
import { Incidents, MonitorStatus, Shell } from "./ui/shared";

export default function Dashboard() {
  const monitors = useResource<Monitor[]>("/api/monitors");
  const incidents = useResource<Incident[]>("/api/incidents");
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<ApiError | null>(null);
  const items = monitors.data || [];
  async function add(input: MonitorInput) {
    setBusy(true);
    setSaveError(null);
    try {
      await request("/api/monitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      setShowForm(false);
      await monitors.refresh();
    } catch (error) {
      setSaveError(
        error instanceof ApiError
          ? error
          : new ApiError("Could not connect. Try again.", 0),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Shell>
      <div className="page-heading">
        <div>
          <div className="breadcrumb">Overview</div>
          <h1>Monitor overview</h1>
          <p>Keep an eye on the endpoints that matter.</p>
        </div>
        <button
          className="button primary"
          disabled={busy}
          onClick={() => {
            setSaveError(null);
            setShowForm(!showForm);
          }}
        >
          {showForm ? "Close form" : "+ Add monitor"}
        </button>
      </div>
      {showForm && (
        <section className="panel add-panel">
          <div className="panel-heading">
            <div>
              <h2>Add a monitor</h2>
              <p>Choose a URL and how often to check it.</p>
            </div>
          </div>
          <MonitorForm
            busy={busy}
            error={saveError}
            onSubmit={add}
            onCancel={() => setShowForm(false)}
          />
        </section>
      )}
      <section className="summary" aria-label="Monitor summary">
        <div>
          <span>Monitors</span>
          <strong>{monitors.data ? items.length : "—"}</strong>
        </div>
        {(["up", "down", "pending", "paused"] as const).map((status) => (
          <div key={status}>
            <span className="summary-label">
              <i className={`summary-dot ${status}`} />
              {status[0].toUpperCase() + status.slice(1)}
            </span>
            <strong>
              {monitors.data
                ? items.filter((item) => statusOf(item) === status).length
                : "—"}
            </strong>
          </div>
        ))}
      </section>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Monitors</h2>
              <p>Current status and check-based uptime over 24 hours.</p>
            </div>
            <span className="count">
              {monitors.data ? items.length : "—"} / 50
            </span>
          </div>
          {monitors.loading && !monitors.data ? (
            <div className="empty">Loading monitors…</div>
          ) : !monitors.data && monitors.error ? (
            <div className="empty error" role="alert">
              {monitors.error.message}{" "}
              <button
                className="text-button"
                onClick={() => void monitors.refresh()}
              >
                Retry
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">⌁</div>
              <strong>No monitors yet</strong>
              <p>Add your first URL to start checking its availability.</p>
              <button
                className="button secondary"
                onClick={() => setShowForm(true)}
              >
                Add a monitor
              </button>
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Monitor</th>
                    <th>Status</th>
                    <th>Uptime, 24h</th>
                    <th aria-label="Details" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link
                          className="monitor-link"
                          href={`/monitors/${item.id}`}
                        >
                          {item.name}
                        </Link>
                        <span className="subtle-url">{item.url}</span>
                      </td>
                      <td>
                        <MonitorStatus monitor={item} />
                      </td>
                      <td className="metric-cell">
                        {percent(item.uptime_24h)}
                      </td>
                      <td>
                        <Link
                          className="row-link"
                          aria-label={`View ${item.name}`}
                          href={`/monitors/${item.id}`}
                        >
                          ↗
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {monitors.data && monitors.error && (
            <p className="inline-error" role="alert">
              Refresh failed. {monitors.error.message}
            </p>
          )}
        </section>
        <section className="panel activity">
          <div className="panel-heading">
            <div>
              <h2>Recent incidents</h2>
              <p>Latest changes across your monitors.</p>
            </div>
          </div>
          {incidents.loading && !incidents.data ? (
            <div className="empty compact">Loading incidents…</div>
          ) : !incidents.data && incidents.error ? (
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
            <Incidents incidents={incidents.data || []} monitors={items} />
          )}
          {incidents.data && incidents.error && (
            <p className="inline-error" role="alert">
              Refresh failed. {incidents.error.message}
            </p>
          )}
        </section>
      </div>
    </Shell>
  );
}
