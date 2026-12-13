import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const statusStyles: Record<string, string> = {
  up: "bg-status-up-soft text-status-up",
  down: "bg-status-down-soft text-status-down",
  pending: "bg-status-pending-soft text-status-pending",
  paused: "bg-status-paused-soft text-status-paused",
};

const statusLabels: Record<string, string> = {
  up: "Up",
  down: "Down",
  pending: "Pending",
  paused: "Paused",
};

export function Status({ value }: { value: string }) {
  return (
    <Badge
      variant="secondary"
      className={cn(
        "gap-1.5 rounded-full px-2.5 py-1 font-semibold",
        statusStyles[value] ?? "bg-secondary text-secondary-foreground",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {statusLabels[value] ?? value}
    </Badge>
  );
}
