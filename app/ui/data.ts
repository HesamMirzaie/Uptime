import "server-only";

import type { Bucket, Feed, Incident, Monitor } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public field?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function apiOrigin() {
  if (process.env.UPTIMEHQ_INTERNAL_ORIGIN) {
    return process.env.UPTIMEHQ_INTERNAL_ORIGIN.replace(/\/$/, "");
  }

  return `http://127.0.0.1:${process.env.PORT || "3000"}`;
}

export async function requestApi<T>(path: string, options?: RequestInit) {
  try {
    const response = await fetch(new URL(path, apiOrigin()), {
      cache: "no-store",
      ...options,
    });
    const body = await response.json().catch(() => null);

    if (!response.ok) {
      throw new ApiError(
        body?.error?.message || "The request failed. Try again.",
        response.status,
        body?.error?.field || undefined,
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return body.data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError("Could not connect. Try again.", 0);
  }
}

export function getMonitors() {
  return requestApi<Monitor[]>("/api/monitors");
}

export function getIncidents(monitorId?: string) {
  const query = monitorId ? `?monitor_id=${encodeURIComponent(monitorId)}` : "";
  return requestApi<Incident[]>(`/api/incidents${query}`);
}

export function getMonitor(id: string) {
  return requestApi<Monitor>(`/api/monitors/${encodeURIComponent(id)}`);
}

export function getFeed(id: string, window: "24h" | "7d") {
  return requestApi<Feed>(
    `/api/monitors/${encodeURIComponent(id)}/checks?window=${window}`,
  );
}

export const percent = (value: number | null | undefined) =>
  value == null ? "No data" : `${(value * 100).toFixed(2)}%`;

export const latency = (value: number | null | undefined) =>
  value == null ? "No data" : `${Math.round(value)} ms`;

export const statusOf = (monitor: Monitor) =>
  monitor.paused ? "paused" : monitor.state;

export function toISOString(value: number) {
  return new Date(value).toISOString();
}

export type { Bucket, Feed, Incident, Monitor } from "./types";
