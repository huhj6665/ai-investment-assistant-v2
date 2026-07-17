"use client";

import { cn } from "@/lib/utils";

interface ProfitLossTextProps {
  value: number;
  isPercent?: boolean;
  className?: string;
  showIcon?: boolean;
}

export function ProfitLossText({
  value,
  isPercent = false,
  className,
  showIcon = false,
}: ProfitLossTextProps) {
  const isPositive = value > 0;
  const isNegative = value < 0;
  const color = isPositive
    ? "var(--positive)"
    : isNegative
    ? "var(--negative)"
    : "var(--muted)";
  const prefix = isPositive ? "+" : "";
  const suffix = isPercent ? "%" : "";
  const formatted = `${prefix}${value.toFixed(2)}${suffix}`;

  return (
    <span
      className={cn("inline-flex items-center gap-1 tabular-nums", className)}
      style={{ color }}
    >
      {formatted}
    </span>
  );
}
