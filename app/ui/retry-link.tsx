import { buttonVariants } from "@/components/ui/button";

export function RetryLink({ href }: { href: string }) {
  return (
    <a
      className={buttonVariants({ variant: "outline", size: "sm" })}
      href={href}
    >
      Retry
    </a>
  );
}
