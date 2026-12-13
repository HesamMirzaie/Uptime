import type { Monitor } from "./types";

export const percent = (value: number | null | undefined) =>
  value == null ? "No data" : `${(value * 100).toFixed(2)}%`;

export const latency = (value: number | null | undefined) =>
  value == null ? "No data" : `${Math.round(value)} ms`;

export const statusOf = (monitor: Monitor) =>
  monitor.paused ? "paused" : monitor.state;
