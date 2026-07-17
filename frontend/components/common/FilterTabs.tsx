"use client";

import { cn } from "@/lib/utils";

interface FilterTab {
  value: string;
  label: string;
}

interface FilterTabsProps {
  tabs: FilterTab[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function FilterTabs({
  tabs,
  value,
  onChange,
  className,
}: FilterTabsProps) {
  return (
    <div className={cn("flex flex-wrap gap-1", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={cn(
            "text-xs px-3 py-1.5 rounded-md font-medium transition-colors border",
            value === tab.value
              ? "bg-[var(--primary-subtle)] text-[var(--primary)] border-[var(--primary)]/20"
              : "text-[var(--foreground-secondary)] border-transparent hover:bg-[var(--surface-hover)]"
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
