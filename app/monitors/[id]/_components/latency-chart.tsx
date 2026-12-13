import { latency } from "../../../ui/data";
import { LocalTime } from "../../../ui/local-time";
import type { Bucket } from "../../../ui/types";

export function LatencyChart({ buckets }: { buckets: Bucket[] }) {
  const values = buckets.flatMap((bucket) =>
    bucket.avg_latency_ms == null ? [] : [bucket.avg_latency_ms],
  );
  if (!values.length) {
    return (
      <div className="flex min-h-[200px] items-center justify-center px-6 text-sm text-muted-foreground">
        No successful checks in this period.
      </div>
    );
  }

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
    <div className="chart relative px-5 pb-6 pt-4 sm:px-6">
      <div className="mb-2 text-xs text-muted-foreground">
        {latency(actualMax)}
      </div>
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
              <title>{`${new Date(bucket.start_at).toISOString()}: ${latency(bucket.avg_latency_ms)}`}</title>
            </circle>
          );
        })}
      </svg>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <LocalTime value={buckets[0].start_at} />
        <span>Now</span>
      </div>
    </div>
  );
}
