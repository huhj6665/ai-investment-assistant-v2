"use client";

interface LoadingStateProps {
  text?: string;
}

export function LoadingState({ text = "加载中..." }: LoadingStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <div className="w-8 h-8 border-2 border-[var(--border)] border-t-[var(--primary)] rounded-full animate-spin" />
      <span className="text-sm text-[var(--muted)]">{text}</span>
    </div>
  );
}
