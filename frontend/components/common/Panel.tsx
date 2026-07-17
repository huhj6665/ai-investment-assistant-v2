import { cn } from "@/lib/utils";

interface PanelProps {
  children: React.ReactNode;
  className?: string;
  variant?: "default" | "subtle";
  padding?: "none" | "sm" | "md" | "lg";
}

const paddingMap = {
  none: "",
  sm: "p-3",
  md: "p-4",
  lg: "p-5 sm:p-6",
};

export function Panel({
  children,
  className,
  variant = "default",
  padding = "md",
}: PanelProps) {
  return (
    <div
      className={cn(
        variant === "default" ? "panel" : "panel-subtle",
        paddingMap[padding],
        className
      )}
    >
      {children}
    </div>
  );
}
