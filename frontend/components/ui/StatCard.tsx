"use client";

import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon?: React.ReactNode;
  valueColor?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  subValue,
  icon,
  valueColor,
  className,
}: StatCardProps) {
  return (
    <div className={cn("panel p-3 sm:p-4", className)}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-2xs text-[var(--muted)] uppercase tracking-wider font-medium">
          {label}
        </span>
        {icon && (
          <span className="text-[var(--muted-subtle)] flex-shrink-0 ml-2">
            {icon}
          </span>
        )}
      </div>
      <div
        className="text-lg sm:text-xl font-semibold tabular-nums"
        style={{ color: valueColor || "var(--foreground)" }}
      >
        {value}
      </div>
      {subValue && (
        <div className="text-2xs text-[var(--muted)] mt-1">{subValue}</div>
      )}
    </div>
  );
}
