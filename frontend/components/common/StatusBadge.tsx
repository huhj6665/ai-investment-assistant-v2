import { cn } from "@/lib/utils";

type BadgeVariant = "positive" | "negative" | "warning" | "primary" | "muted";

interface StatusBadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function StatusBadge({
  children,
  variant = "muted",
  className,
}: StatusBadgeProps) {
  return (
    <span className={cn("badge", `badge-${variant}`, className)}>
      {children}
    </span>
  );
}
