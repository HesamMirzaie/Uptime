"use client";

import { useId, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { latency } from "../../../ui/format";
import { LocalTime } from "../../../ui/local-time";
import { ShortLocalTime } from "../../../ui/short-local-time";
import type { Bucket } from "../../../ui/types";

const chartWidth = 700;
const chartHeight = 230;
const plotLeft = 64;
const plotRight = 686;
const plotTop = 18;
const plotBottom = 184;

function scaleMaximum(value: number) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function axisValue(value: number) {
  return value >= 1000 ? `${Math.round(value / 1000)}k` : `${Math.round(value)}`;
}

function initialBucketIndex(buckets: Bucket[]) {
  for (let index = buckets.length - 1; index >= 0; index -= 1) {
    if (buckets[index].avg_latency_ms !== null) return index;
  }
  return Math.max(buckets.length - 1, 0);
}

function bucketLabel(bucket: Bucket) {
  return `${new Date(bucket.start_at).toISOString()} to ${new Date(bucket.end_at).toISOString()}, average successful latency ${latency(bucket.avg_latency_ms)}, ${bucket.successful_checks} successful checks, ${bucket.failed_checks} failed checks`;
}

export function LatencyChart({ buckets }: { buckets: Bucket[] }) {
  const [selectedIndex, setSelectedIndex] = useState(() =>
    initialBucketIndex(buckets),
  );
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const tooltipId = useId();

  if (!buckets.length) {
    return (
      <p className="px-6 py-8 text-center text-sm text-muted-foreground">
        No response time buckets are available for this period.
      </p>
    );
  }

  const values = buckets.flatMap((bucket) =>
    bucket.avg_latency_ms === null ? [] : [bucket.avg_latency_ms],
  );
  const maximum = scaleMaximum(Math.max(...values, 0));
  const plotHeight = plotBottom - plotTop;
  const plotWidth = plotRight - plotLeft;
  const points = buckets.map((bucket, index) => {
    if (bucket.avg_latency_ms === null) return null;

    return {
      bucket,
      x: plotLeft + (index * plotWidth) / Math.max(buckets.length - 1, 1),
      y: plotBottom - (bucket.avg_latency_ms / maximum) * plotHeight,
    };
  });
  const segments: string[][] = [];
  let segment: string[] = [];

  for (const point of points) {
    if (point === null) {
      if (segment.length > 1) segments.push(segment);
      segment = [];
      continue;
    }
    segment.push(`${point.x},${point.y}`);
  }
  if (segment.length > 1) segments.push(segment);

  const selectedBucket = buckets[selectedIndex];
  const selectedPoint = points[selectedIndex];
  const tooltipX = selectedPoint?.x ??
    plotLeft + (selectedIndex * plotWidth) / Math.max(buckets.length - 1, 1);
  const tooltipY = selectedPoint?.y ?? plotBottom;
  const xTicks = [0, Math.floor((buckets.length - 1) / 2), buckets.length - 1];
  const selectAt = (clientX: number, element: HTMLDivElement) => {
    const bounds = element.getBoundingClientRect();
    const x = (clientX - bounds.left) * (chartWidth / bounds.width);
    const relativeX = Math.max(0, Math.min(plotWidth, x - plotLeft));
    const index = Math.round(
      (relativeX / Math.max(plotWidth, 1)) * Math.max(buckets.length - 1, 0),
    );
    setSelectedIndex(index);
    setTooltipVisible(true);
  };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    let nextIndex: number | undefined;
    if (event.key === "ArrowLeft") nextIndex = selectedIndex - 1;
    if (event.key === "ArrowRight") nextIndex = selectedIndex + 1;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = buckets.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    setSelectedIndex(Math.max(0, Math.min(buckets.length - 1, nextIndex)));
    setTooltipVisible(true);
  };

  return (
    <div className="chart px-5 pb-5 pt-3 sm:px-6">
      <div className="mb-2 text-xs font-medium text-muted-foreground">
        Response time (ms)
      </div>
      <div
        className="relative w-full touch-pan-y focus-visible:rounded-lg"
        style={{ aspectRatio: `${chartWidth} / ${chartHeight}` }}
        role="group"
        tabIndex={0}
        aria-label="Response time chart. Use the left and right arrow keys to inspect buckets."
        aria-describedby={tooltipVisible ? tooltipId : undefined}
        onPointerMove={(event) =>
          selectAt(event.clientX, event.currentTarget)
        }
        onPointerDown={(event) =>
          selectAt(event.clientX, event.currentTarget)
        }
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") setTooltipVisible(false);
        }}
        onFocus={() => setTooltipVisible(true)}
        onBlur={() => setTooltipVisible(false)}
        onKeyDown={handleKeyDown}
      >
        <div className="pointer-events-none absolute left-0 top-[8%] bottom-[20%] z-10 flex w-[9%] flex-col justify-between pr-1 text-right text-[10px] leading-none text-muted-foreground">
          <span>{axisValue(maximum)}</span>
          <span>{axisValue(maximum / 2)}</span>
          <span>0</span>
        </div>
        <svg
          className="absolute inset-0 size-full"
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label="Average latency of successful checks over time"
          preserveAspectRatio="none"
        >
          {[0, maximum / 2, maximum].map((tick) => {
            const y = plotBottom - (tick / maximum) * plotHeight;
            return <line key={tick} x1={plotLeft} x2={plotRight} y1={y} y2={y} />;
          })}
          {xTicks.map((index) => {
            const x =
              plotLeft + (index * plotWidth) / Math.max(buckets.length - 1, 1);
            return (
              <line
                key={index}
                x1={x}
                x2={x}
                y1={plotBottom}
                y2={plotBottom + 5}
              />
            );
          })}
          {segments.map((line, index) => (
            <polyline key={index} points={line.join(" ")} />
          ))}
          {points.map((point) =>
            point ? (
              <circle
                className="latency-dot"
                cx={point.x}
                cy={point.y}
                key={point.bucket.start_at}
                r="4"
              />
            ) : null,
          )}
        </svg>
        {values.length === 0 && (
          <p className="pointer-events-none absolute inset-x-[10%] top-1/2 -translate-y-1/2 text-center text-xs text-muted-foreground">
            No successful checks in this period.
          </p>
        )}
        {tooltipVisible && (
          <div
            className="pointer-events-none absolute z-20 rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
            id={tooltipId}
            role="tooltip"
            style={{
              width: "min(188px, calc(100% - 16px))",
              left: `clamp(8px, calc(${(tooltipX / chartWidth) * 100}% - 94px), calc(100% - 196px))`,
              top: `clamp(8px, calc(${(tooltipY / chartHeight) * 100}% - 40px), calc(100% - 56px))`,
            }}
          >
            <p className="font-semibold">
              <ShortLocalTime value={selectedBucket.start_at} />
              <span aria-hidden="true"> – </span>
              <ShortLocalTime value={selectedBucket.end_at} />
            </p>
            <p className="mt-2">Average latency {latency(selectedBucket.avg_latency_ms)}</p>
            <p className="mt-1 text-muted-foreground">
              {selectedBucket.successful_checks} successful checks
              <br />
              {selectedBucket.failed_checks} failed checks
            </p>
          </div>
        )}
      </div>
      <div className="mt-2 grid grid-cols-3 text-[11px] text-muted-foreground">
        <span>
          <ShortLocalTime value={buckets[0].start_at} />
        </span>
        <span className="text-center">
          <ShortLocalTime value={buckets[xTicks[1]].start_at} />
        </span>
        <span className="text-right">
          <ShortLocalTime value={buckets[buckets.length - 1].end_at} />
        </span>
      </div>
      <details className="mt-3 border-t border-border pt-3">
        <summary className="cursor-pointer text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          View latency data
        </summary>
        <div className="mt-3 max-h-64 overflow-auto">
          <Table>
            <caption className="sr-only">
              Latency and outcome counts for every time bucket
            </caption>
            <TableHeader>
              <TableRow>
                <TableHead>Time range</TableHead>
                <TableHead>Average latency</TableHead>
                <TableHead>Successful</TableHead>
                <TableHead>Failed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {buckets.map((bucket) => (
                <TableRow key={bucket.start_at}>
                  <TableCell>
                    <LocalTime value={bucket.start_at} />
                    <span aria-hidden="true"> – </span>
                    <LocalTime value={bucket.end_at} />
                  </TableCell>
                  <TableCell>{latency(bucket.avg_latency_ms)}</TableCell>
                  <TableCell>{bucket.successful_checks}</TableCell>
                  <TableCell>{bucket.failed_checks}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </div>
  );
}
