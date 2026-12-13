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
import { LocalTime } from "../../../ui/local-time";
import { ShortLocalTime } from "../../../ui/short-local-time";
import type { Bucket } from "../../../ui/types";

const chartWidth = 720;
const chartHeight = 230;
const plotLeft = 64;
const plotRight = 704;
const plotTop = 18;
const plotBottom = 184;

function scaleMaximum(value: number) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function initialBucketIndex(buckets: Bucket[]) {
  for (let index = buckets.length - 1; index >= 0; index -= 1) {
    if (buckets[index].successful_checks + buckets[index].failed_checks > 0) {
      return index;
    }
  }
  return Math.max(buckets.length - 1, 0);
}

function bucketLabel(bucket: Bucket) {
  return `${new Date(bucket.start_at).toISOString()} to ${new Date(bucket.end_at).toISOString()}, ${bucket.successful_checks} successful checks, ${bucket.failed_checks} failed checks`;
}

export function CheckOutcomesChart({ buckets }: { buckets: Bucket[] }) {
  const [selectedIndex, setSelectedIndex] = useState(() =>
    initialBucketIndex(buckets),
  );
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const tooltipId = useId();

  if (!buckets.length) {
    return (
      <p className="px-6 py-8 text-center text-sm text-muted-foreground">
        No check outcome buckets are available for this period.
      </p>
    );
  }

  const maximumCount = Math.max(
    ...buckets.map((bucket) => bucket.successful_checks + bucket.failed_checks),
    0,
  );
  const maximum = scaleMaximum(maximumCount);
  const plotHeight = plotBottom - plotTop;
  const plotWidth = plotRight - plotLeft;
  const slotWidth = plotWidth / buckets.length;
  const barWidth = Math.min(19, slotWidth * 0.64);
  const selectedBucket = buckets[selectedIndex];
  const selectedTotal =
    selectedBucket.successful_checks + selectedBucket.failed_checks;
  const selectedTop =
    plotBottom - (selectedTotal / maximum) * plotHeight;
  const xTicks = [0, Math.floor(buckets.length / 2), buckets.length - 1];
  const tickX = (index: number) =>
    plotLeft + index * slotWidth + slotWidth / 2;
  const selectAt = (clientX: number, element: HTMLDivElement) => {
    const bounds = element.getBoundingClientRect();
    const x = (clientX - bounds.left) * (chartWidth / bounds.width);
    const relativeX = Math.max(0, Math.min(plotWidth - 0.01, x - plotLeft));
    const index = Math.floor((relativeX / plotWidth) * buckets.length);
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
        Checks per bucket
      </div>
      <div
        className="relative w-full touch-pan-y focus-visible:rounded-lg"
        style={{ aspectRatio: `${chartWidth} / ${chartHeight}` }}
        role="group"
        tabIndex={0}
        aria-label="Check outcomes chart. Use the left and right arrow keys to inspect buckets."
        aria-describedby={tooltipVisible ? tooltipId : undefined}
        onPointerMove={(event) => selectAt(event.clientX, event.currentTarget)}
        onPointerDown={(event) => selectAt(event.clientX, event.currentTarget)}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") setTooltipVisible(false);
        }}
        onFocus={() => setTooltipVisible(true)}
        onBlur={() => setTooltipVisible(false)}
        onKeyDown={handleKeyDown}
      >
        <div className="pointer-events-none absolute left-0 top-[8%] bottom-[20%] z-10 flex w-[9%] flex-col justify-between pr-1 text-right text-[10px] leading-none text-muted-foreground">
          <span>{maximum}</span>
          <span>{Math.round(maximum / 2)}</span>
          <span>0</span>
        </div>
        <svg
          className="absolute inset-0 size-full"
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label="Successful and failed check counts by time bucket"
          preserveAspectRatio="none"
        >
          {[0, maximum / 2, maximum].map((tick) => {
            const y = plotBottom - (tick / maximum) * plotHeight;
            return <line key={tick} x1={plotLeft} x2={plotRight} y1={y} y2={y} />;
          })}
          {xTicks.map((index) => {
            const x = tickX(index);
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
          {buckets.map((bucket, index) => {
            const x = plotLeft + index * slotWidth + (slotWidth - barWidth) / 2;
            const successfulHeight =
              (bucket.successful_checks / maximum) * plotHeight;
            const failedHeight = (bucket.failed_checks / maximum) * plotHeight;
            const empty = bucket.successful_checks + bucket.failed_checks === 0;

            return (
              <g key={bucket.start_at}>
                {empty ? (
                  <rect
                    className="empty-bucket"
                    x={x}
                    y={plotBottom - 5}
                    width={barWidth}
                    height="5"
                    rx="2"
                  />
                ) : (
                  <>
                    {bucket.successful_checks > 0 && (
                      <rect
                        className="outcome-success"
                        x={x}
                        y={plotBottom - successfulHeight}
                        width={barWidth}
                        height={successfulHeight}
                        rx="2"
                      />
                    )}
                    {bucket.failed_checks > 0 && (
                      <rect
                        className="outcome-failure"
                        x={x}
                        y={plotBottom - successfulHeight - failedHeight}
                        width={barWidth}
                        height={failedHeight}
                        rx="2"
                      />
                    )}
                  </>
                )}
              </g>
            );
          })}
        </svg>
        {maximumCount === 0 && (
          <p className="pointer-events-none absolute inset-x-[10%] top-1/2 -translate-y-1/2 text-center text-xs text-muted-foreground">
            No checks recorded in this period.
          </p>
        )}
        {tooltipVisible && (
          <div
            className="pointer-events-none absolute z-20 rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
            id={tooltipId}
            role="tooltip"
            style={{
              width: "min(188px, calc(100% - 16px))",
              left: `clamp(8px, calc(${(tickX(selectedIndex) / chartWidth) * 100}% - 94px), calc(100% - 196px))`,
              top: `clamp(8px, calc(${(selectedTop / chartHeight) * 100}% - 40px), calc(100% - 56px))`,
            }}
          >
            <p className="font-semibold">
              <ShortLocalTime value={selectedBucket.start_at} />
              <span aria-hidden="true"> – </span>
              <ShortLocalTime value={selectedBucket.end_at} />
            </p>
            <p className="mt-2">
              {selectedBucket.successful_checks} successful checks
            </p>
            <p className="mt-1 text-muted-foreground">
              {selectedBucket.failed_checks} failed checks
              <br />
              {selectedTotal} total checks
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
          View check outcome data
        </summary>
        <div className="mt-3 max-h-64 overflow-auto">
          <Table>
            <caption className="sr-only">
              Successful and failed check counts for every time bucket
            </caption>
            <TableHeader>
              <TableRow>
                <TableHead>Time range</TableHead>
                <TableHead>Successful</TableHead>
                <TableHead>Failed</TableHead>
                <TableHead>Total</TableHead>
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
                  <TableCell>{bucket.successful_checks}</TableCell>
                  <TableCell>{bucket.failed_checks}</TableCell>
                  <TableCell>
                    {bucket.successful_checks + bucket.failed_checks}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>
    </div>
  );
}
