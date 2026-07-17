"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "加载失败",
  message = "请求数据时发生错误，请稍后重试。",
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <div className="w-12 h-12 rounded-full bg-[var(--negative-subtle)] flex items-center justify-center">
        <AlertCircle size={22} className="text-[var(--negative)]" />
      </div>
      <div className="text-center max-w-md">
        <p className="text-base font-medium text-[var(--foreground)]">
          {title}
        </p>
        <p className="text-sm text-[var(--muted)] mt-1 whitespace-pre-line">
          {message}
        </p>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="btn btn-secondary">
          <RefreshCw size={14} />
          重试
        </button>
      )}
    </div>
  );
}
