"use client";

import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import { Activity, TrendingUp, TrendingDown, Calendar, DollarSign } from "lucide-react";
import { getAccount } from "@/lib/api";
import type { AccountOverview } from "@/types";

export function TopTrainingBar() {
  const pathname = usePathname();
  const [account, setAccount] = useState<AccountOverview | null>(null);
  const isTrainingPage = pathname.startsWith("/training/");
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // Fetch immediately on mount
    getAccount()
      .then(setAccount)
      .catch(() => setAccount(null));

    // On training pages, poll every 15 seconds for account updates
    // On other pages, fetch once — no need for constant polling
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
  }, [isTrainingPage]); // only re-run when entering/leaving training pages

  if (!account) {
    return (
      <div
        className="h-12 flex items-center px-6 border-b text-xs"
        style={{ backgroundColor: "#0B1120", borderColor: "#1F2937", color: "#6B7280" }}
      >
        <Activity size={14} className="mr-2" />
        暂无账户数据 — 请先初始化系统
      </div>
    );
  }

  return (
    <div
      className="h-12 flex items-center px-6 border-b gap-6 text-xs data-mono"
      style={{ backgroundColor: "#0B1120", borderColor: "#1F2937" }}
    >
      {/* Total asset */}
      <div className="flex items-center gap-2">
        <DollarSign size={14} style={{ color: "#10B981" }} />
        <span style={{ color: "#9CA3AF" }}>总资产</span>
        <span style={{ color: "#F9FAFB", fontWeight: 600 }}>
          ¥{account.total_asset.toLocaleString("zh-CN", { maximumFractionDigits: 0 })}
        </span>
      </div>

      {/* Cash */}
      <div className="flex items-center gap-2">
        <span style={{ color: "#9CA3AF" }}>现金</span>
        <span style={{ color: "#F9FAFB" }}>
          ¥{account.current_cash.toLocaleString("zh-CN", { maximumFractionDigits: 0 })}
        </span>
      </div>

      {/* P&L */}
      <div className="flex items-center gap-2">
        {account.floating_pnl >= 0 ? (
          <TrendingUp size={14} style={{ color: "#22C55E" }} />
        ) : (
          <TrendingDown size={14} style={{ color: "#EF4444" }} />
        )}
        <span style={{ color: "#9CA3AF" }}>浮动盈亏</span>
        <span
          style={{
            color: account.floating_pnl >= 0 ? "#22C55E" : "#EF4444",
            fontWeight: 600,
          }}
        >
          ¥{account.floating_pnl.toLocaleString("zh-CN", { maximumFractionDigits: 0 })}
        </span>
      </div>

      {/* Return */}
      <div className="flex items-center gap-2">
        <span style={{ color: "#9CA3AF" }}>累计收益</span>
        <span
          style={{
            color: account.cumulative_return >= 0 ? "#22C55E" : "#EF4444",
            fontWeight: 600,
          }}
        >
          {account.cumulative_return >= 0 ? "+" : ""}
          {account.cumulative_return.toFixed(2)}%
        </span>
      </div>

      {/* Max drawdown */}
      <div className="flex items-center gap-2">
        <span style={{ color: "#9CA3AF" }}>最大回撤</span>
        <span style={{ color: "#F59E0B", fontWeight: 600 }}>
          {account.max_drawdown.toFixed(2)}%
        </span>
      </div>

      {/* Trades count */}
      <div className="flex items-center gap-2">
        <Calendar size={14} style={{ color: "#9CA3AF" }} />
        <span style={{ color: "#9CA3AF" }}>交易次数</span>
        <span style={{ color: "#F9FAFB" }}>{account.total_trades}</span>
      </div>

      {/* Push to end */}
      <div className="flex-1" />

      {/* Status indicator */}
      <div className="flex items-center gap-2">
        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: "#10B981" }} />
        <span style={{ color: "#10B981" }}>系统就绪</span>
      </div>
    </div>
  );
}
