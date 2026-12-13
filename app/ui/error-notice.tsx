import { Alert, AlertDescription } from "@/components/ui/alert";
import { RetryLink } from "./retry-link";

export function ErrorNotice({
  message,
  href,
}: {
  message: string;
  href: string;
}) {
  return (
    <Alert variant="destructive" className="mx-5 my-5 items-center">
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        <RetryLink href={href} />
      </AlertDescription>
    </Alert>
  );
}
