import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MonitorBackLink() {
  return (
    <div className="mb-5">
      <Link
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "-ml-2 text-muted-foreground",
        )}
        href="/"
      >
        <ArrowLeft />
        All monitors
      </Link>
    </div>
  );
}
