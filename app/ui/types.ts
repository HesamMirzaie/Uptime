export type Metrics = {
  uptime: number | null;
  completed_checks: number;
  avg_latency_ms: number | null;
  min_latency_ms: number | null;
  max_latency_ms: number | null;
};

export type Monitor = {
  id: string;
  name: string;
  url: string;
  method: string;
  interval_s: number;
  timeout_s: number;
  expected_status: number;
  failure_threshold: number;
  recovery_threshold: number;
  paused: boolean;
  state: "pending" | "up" | "down";
  failures: number;
  successes: number;
  next_check_at: number;
  created_at: number;
  updated_at: number;
  uptime_24h?: number | null;
  metrics?: Record<"24h" | "7d", Metrics>;
};

export type Incident = {
  id: string;
  monitor_id: string;
  started_at: number;
  resolved_at: number | null;
  resolution: string | null;
};

export type Check = {
  id: string;
  ok: boolean;
  status_code: number | null;
  latency_ms: number;
  error_code: string | null;
  checked_at: number;
};

export type Bucket = {
  start_at: number;
  end_at: number;
  avg_latency_ms: number | null;
  successful_checks: number;
  failed_checks: number;
};

export type Feed = {
  window: string;
  from: number;
  to: number;
  checks: Check[];
  buckets: Bucket[];
};

export type MonitorInput = Pick<
  Monitor,
  | "name"
  | "url"
  | "method"
  | "interval_s"
  | "timeout_s"
  | "expected_status"
  | "failure_threshold"
  | "recovery_threshold"
>;

export type MonitorFormValues = {
  name: string;
  url: string;
  method: string;
  interval_s: string;
  timeout_s: string;
  expected_status: string;
  failure_threshold: string;
  recovery_threshold: string;
};

export type ActionState = {
  message?: string;
  field?: string;
  values?: MonitorFormValues;
};

export const emptyMonitorFormValues: MonitorFormValues = {
  name: "",
  url: "",
  method: "GET",
  interval_s: "60",
  timeout_s: "10",
  expected_status: "200",
  failure_threshold: "2",
  recovery_threshold: "1",
};
