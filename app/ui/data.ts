"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Monitor = {
  id: string; name: string; url: string; method: string; interval_s: number;
  timeout_s: number; expected_status: number; failure_threshold: number;
  recovery_threshold: number; paused: boolean; state: "pending" | "up" | "down";
  failures: number; successes: number; next_check_at: number;
  created_at: number; updated_at: number; uptime_24h: number | null;
  metrics: Record<"24h" | "7d", Metrics>;
};
export type Metrics = {
  uptime: number | null; completed_checks: number; avg_latency_ms: number | null;
  min_latency_ms: number | null; max_latency_ms: number | null;
};
export type Incident = { id: string; monitor_id: string; started_at: number; resolved_at: number | null; resolution: string | null };
export type Check = { id: string; ok: boolean; status_code: number | null; latency_ms: number; error_code: string | null; checked_at: number };
export type Bucket = { start_at: number; end_at: number; avg_latency_ms: number | null };
export type Feed = { window: string; from: number; to: number; checks: Check[]; buckets: Bucket[] };
export type MonitorInput = Pick<Monitor, "name" | "url" | "method" | "interval_s" | "timeout_s" | "expected_status" | "failure_threshold" | "recovery_threshold">;

export class ApiError extends Error {
  constructor(message: string, public status: number, public field?: string) { super(message); }
}

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { cache: "no-store", ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(body?.error?.message || "The request failed. Try again.", response.status, body?.error?.field);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()).data as T;
}

export function useResource<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const version = ++sequence.current;
    try {
      const value = await request<T>(path, { signal: current.signal });
      if (sequence.current === version) { setData(value); setError(null); }
    } catch (err) {
      if (!current.signal.aborted && sequence.current === version) setError(err instanceof ApiError ? err : new ApiError("Could not connect. Try again.", 0));
    } finally {
      if (sequence.current === version) setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    setData(null);
    setError(null);
    setLoading(true);
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => { window.clearInterval(timer); controller.current?.abort(); sequence.current++; };
  }, [refresh]);
  return { data, error, loading, refresh };
}

export const percent = (value: number | null | undefined) => value == null ? "No data" : `${(value * 100).toFixed(2)}%`;
export const latency = (value: number | null | undefined) => value == null ? "No data" : `${Math.round(value)} ms`;
export const localTime = (value: number | null) => value == null ? "—" : new Date(value).toLocaleString();
export const statusOf = (monitor: Monitor) => monitor.paused ? "paused" : monitor.state;
