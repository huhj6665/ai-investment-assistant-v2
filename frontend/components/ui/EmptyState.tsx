"use client";

import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title?: string;
  message?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({
  title = "暂无数据",
  message = "还没有相关数据。",
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="w-14 h-14 rounded-full bg-[var(--surface-subtle)] flex items-center justify-center">
        {icon || <Inbox size={24} className="text-[var(--muted-subtle)]" />}
      </div>
      <div className="text-center max-w-sm">
        <p className="text-sm font-medium text-[var(--foreground-secondary)]">
          {title}
        </p>
        <p className="text-xs text-[var(--muted)] mt-1">{message}</p>
      </div>
      {action}
    </div>
  );
}
