import { Badge } from "@/components/ui/badge";

export function CountBadge({ children }: { children: React.ReactNode }) {
  return (
    <Badge variant="outline" className="bg-background text-muted-foreground">
      {children}
    </Badge>
  );
}
