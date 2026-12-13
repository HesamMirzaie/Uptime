import { Card } from "@/components/ui/card";
import { Shell } from "./ui/shared";

export default function Loading() {
  return (
    <Shell>
      <div
        aria-label="Loading monitor data"
        aria-busy="true"
        className="motion-reduce:animate-none animate-pulse space-y-6"
      >
        <div className="grid gap-5 rounded-2xl border border-primary/15 bg-secondary p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-h-48 flex-col items-start justify-center gap-4">
            <div className="h-4 w-36 rounded-md bg-primary/15" />
            <div className="h-10 w-96 max-w-full rounded-md bg-muted" />
            <div className="h-4 w-80 max-w-full rounded-md bg-muted" />
            <div className="mt-2 h-9 w-32 rounded-lg bg-primary/20" />
          </div>
          <Card className="min-h-48 border-0 p-5 shadow-none ring-1 ring-primary/10 sm:p-6">
            <div className="h-4 w-28 rounded-md bg-muted" />
            <div className="mt-7 h-9 w-32 rounded-md bg-muted" />
            <div className="mt-4 h-6 w-36 rounded-full bg-muted" />
          </Card>
        </div>

        <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              className="flex h-16 items-center justify-between border-b border-r border-border px-4 sm:border-b-0 sm:px-5"
              key={index}
            >
              <div className="h-4 w-16 rounded-md bg-muted" />
              <div className="h-6 w-6 rounded-md bg-muted" />
            </div>
          ))}
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card className="h-80 border-0 p-0 shadow-none ring-1 ring-border" />
          <Card className="h-64 border-0 p-0 shadow-none ring-1 ring-border" />
        </div>
      </div>
    </Shell>
  );
}
