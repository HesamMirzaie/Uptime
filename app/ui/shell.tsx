import Link from "next/link";
import { Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-border/80 bg-background">
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-3 font-heading text-lg font-bold tracking-tight"
          >
            <span
              className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"
              aria-hidden="true"
            >
              <Activity className="size-5" strokeWidth={2.5} />
            </span>
            <span className="flex items-center gap-2">
              UptimeHQ
              <Badge variant="secondary" className="font-sans text-[11px]">
                Lite
              </Badge>
            </span>
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <span
              className="size-2 rounded-full bg-status-up ring-[3px] ring-status-up-soft"
              aria-hidden="true"
            />
            Local monitor
          </span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1240px] px-5 py-8 sm:px-8 sm:py-10">
        {children}
      </main>
    </>
  );
}
