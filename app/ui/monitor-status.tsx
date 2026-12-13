import { statusOf } from "./data";
import type { Monitor } from "./types";
import { Status } from "./status";

export function MonitorStatus({ monitor }: { monitor: Monitor }) {
  return <Status value={statusOf(monitor)} />;
}
