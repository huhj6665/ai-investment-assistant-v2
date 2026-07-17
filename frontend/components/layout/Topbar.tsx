"use client";

import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import { Menu, Server } from "lucide-react";
import { getAccount } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AccountOverview } from "@/types";

interface TopbarProps {
  onMenuToggle: () => void;
}

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "市场概览",
  "/scenarios": "训练场景",
  "/account": "模拟账户",
  "/trade": "模拟交易",
  "/orders": "交易记录",
  "/review": "复盘报告",
  "/behavior": "行为诊断",
  "/settings": "系统设置",
};

export function Topbar({ onMenuToggle }: TopbarProps) {
  const pathname = usePathname();
  const [account, setAccount] = useState<AccountOverview | null>(null);
  const isTrainingPage = pathname.startsWith("/training/");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const pageTitle =
    PAGE_TITLES[pathname] ||
    (pathname.startsWith("/training/") ? "模拟训练" : "");

  useEffect(() => {
    getAccount()
      .then(setAccount)
      .catch(() => setAccount(null));

    if (isTrainingPage) {
      intervalRef.current = setInterval(() => {
        getAccount()
          .then(setAccount)
          .catch(() => {});
      }, 15_000);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isTrainingPage]);

  return (
    <header className="h-12 flex items-center gap-3 px-4 border-b border-[var(--border)] bg-white flex-shrink-0">
      {/* Mobile menu button */}
      <button
        onClick={onMenuToggle}
        className="lg:hidden -ml-1 p-1.5 rounded-md hover:bg-[var(--surface-hover)] text-[var(--foreground-secondary)]"
        aria-label="打开菜单"
      >
        <Menu size={18} />
      </button>

      {/* Page title */}
      {pageTitle && (
        <span className="text-sm font-medium text-[var(--foreground)]">
          {pageTitle}
        </span>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Account summary (compact) */}
      {account && (
        <div className="hidden sm:flex items-center gap-4 text-xs tabular-nums">
          <span className="text-[var(--muted)]">
            总资产{" "}
            <span className="text-[var(--foreground)] font-medium">
              ¥{account.total_asset.toLocaleString("zh-CN", { maximumFractionDigits: 0 })}
            </span>
          </span>
          <span
            className={cn(
              account.floating_pnl >= 0
                ? "text-[var(--positive)]"
                : "text-[var(--negative)]"
            )}
          >
            盈亏 ¥{account.floating_pnl.toLocaleString("zh-CN", { maximumFractionDigits: 0 })}
          </span>
          <span
            className={cn(
              account.cumulative_return >= 0
                ? "text-[var(--positive)]"
                : "text-[var(--negative)]"
            )}
          >
            {account.cumulative_return >= 0 ? "+" : ""}
            {account.cumulative_return.toFixed(2)}%
          </span>
        </div>
      )}

      {/* Status indicator */}
      <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--positive)]" />
        <span className="hidden sm:inline">数据就绪</span>
      </div>
    </header>
  );
}
