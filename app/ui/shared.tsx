"use client";

import Link from "next/link";
import { Incident, Monitor, localTime, statusOf } from "./data";

export function Shell({ children }: { children: React.ReactNode }) {
  return <><header className="topbar"><div className="topbar-inner"><Link href="/" className="brand"><span className="brand-mark" aria-hidden="true">✳</span> UptimeHQ <span>Lite</span></Link><span className="top-note"><span className="live-dot" /> Local monitor</span></div></header><main className="wrap">{children}</main></>;
}
export function Status({ value }: { value: string }) {
  const labels: Record<string, string> = { up: "Up", down: "Down", pending: "Pending", paused: "Paused" };
  return <span className={`status status-${value}`}><span className="status-dot" />{labels[value] || value}</span>;
}
export function Incidents({ incidents, monitors }: { incidents: Incident[]; monitors?: Monitor[] }) {
  if (!incidents.length) return <div className="empty compact">No incidents yet.</div>;
  return <div className="incident-list">{incidents.map(incident => {
    const monitor = monitors?.find(item => item.id === incident.monitor_id);
    return <div className="incident" key={incident.id}><span className={`incident-marker ${incident.resolved_at === null ? "open" : ""}`} /><div><strong>{incident.resolved_at === null ? "Incident open" : incident.resolution === "config_changed" ? "Configuration changed" : "Recovered"}</strong>{monitor && <Link className="incident-name" href={`/monitors/${monitor.id}`}>{monitor.name}</Link>}<p>Started {localTime(incident.started_at)}{incident.resolved_at !== null && <> · Resolved {localTime(incident.resolved_at)}</>}</p></div></div>;
  })}</div>;
}
export function MonitorStatus({ monitor }: { monitor: Monitor }) { return <Status value={statusOf(monitor)} />; }
