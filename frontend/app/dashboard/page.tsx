"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Activity,
  Play,
  ClipboardList,
  Target,
} from "lucide-react";
import { getDashboard } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { StatCard } from "@/components/ui/StatCard";
import { ScenarioCard } from "@/components/ui/ScenarioCard";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import type { DashboardData } from "@/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getDashboard();
      setData(result);
    } catch (err: any) {
      setError(err?.message || "加载数据失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading)
    return (
      <>
        <PageHeader title="市场概览" description="加载中..." />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="panel p-4 space-y-3">
              <div className="skeleton h-3 w-1/3" />
              <div className="skeleton h-6 w-2/3" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="panel p-5">
            <div className="skeleton h-4 w-24 mb-4" />
            <div className="skeleton h-32 w-full" />
          </div>
          <div className="panel p-5">
            <div className="skeleton h-4 w-24 mb-4" />
            <div className="skeleton h-32 w-full" />
          </div>
        </div>
      </>
    );

  if (error)
    return (
      <>
        <PageHeader title="市场概览" />
        <ErrorState title="加载失败" message={error} onRetry={fetchData} />
      </>
    );

  const account = data?.account;
  const recentScenario = data?.recent_scenario;
  const recentReview = data?.recent_review;
  const recommendedScenarios = data?.recommended_scenarios || [];

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="市场概览"
        description={`数据更新时间：${new Date().toLocaleDateString("zh-CN")}`}
      />

      {/* Account stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="总资产"
          value={
            account
              ? formatCurrency(account.total_asset, 0)
              : "¥0"
          }
          icon={<Wallet size={15} />}
        />
        <StatCard
          label="可用现金"
          value={
            account
              ? formatCurrency(account.current_cash, 0)
              : "¥0"
          }
          subValue={
            account
              ? `现金占比 ${account.cash_ratio.toFixed(1)}%`
              : undefined
          }
        />
        <StatCard
          label="累计收益率"
          value={
            account
              ? `${account.cumulative_return >= 0 ? "+" : ""}${account.cumulative_return.toFixed(2)}%`
              : "0.00%"
          }
          valueColor={
            account
              ? account.cumulative_return >= 0
                ? "var(--positive)"
                : "var(--negative)"
              : undefined
          }
        />
        <StatCard
          label="最大回撤"
          value={
            account ? `${account.max_drawdown.toFixed(2)}%` : "0.00%"
          }
          valueColor="var(--warning)"
          subValue={account ? `${account.total_trades} 次交易` : undefined}
        />
      </div>

      {/* Recent training + review */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              最近训练
            </h2>
            <Link
              href="/scenarios"
              className="text-xs text-[var(--primary)] hover:underline"
            >
              训练场景库 →
            </Link>
          </div>
          {recentScenario ? (
            <ScenarioCard scenario={recentScenario} />
          ) : (
            <EmptyState
              title="还没有训练记录"
              message="前往场景库开始你的第一次模拟训练。"
              action={
                <Link href="/scenarios" className="btn btn-primary btn-sm">
                  前往场景库
                </Link>
              }
            />
          )}
        </Panel>

        <Panel>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              最近复盘
            </h2>
            {recentReview && (
              <Link
                href="/review"
                className="text-xs text-[var(--primary)] hover:underline"
              >
                查看全部 →
              </Link>
            )}
          </div>
          {recentReview ? (
            <div className="grid grid-cols-2 gap-3">
              <MiniMetric
                label="总收益率"
                value={`${recentReview.total_return >= 0 ? "+" : ""}${recentReview.total_return.toFixed(2)}%`}
                color={
                  recentReview.total_return >= 0
                    ? "var(--positive)"
                    : "var(--negative)"
                }
              />
              <MiniMetric
                label="交易次数"
                value={String(recentReview.trade_count)}
              />
              <MiniMetric
                label="胜率"
                value={`${recentReview.win_rate.toFixed(1)}%`}
                color="var(--positive)"
              />
              <MiniMetric
                label="最大回撤"
                value={`${recentReview.max_drawdown.toFixed(2)}%`}
                color="var(--warning)"
              />
            </div>
          ) : (
            <EmptyState
              title="还没有复盘数据"
              message="完成一次训练后会自动生成复盘报告。"
            />
          )}
        </Panel>
      </div>

      {/* Recommended Scenarios */}
      {recommendedScenarios.length > 0 && (
        <Panel>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">
              推荐训练场景
            </h2>
            <Link
              href="/scenarios"
              className="text-xs text-[var(--primary)] hover:underline"
            >
              查看全部 →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommendedScenarios.map((scenario) => (
              <ScenarioCard key={scenario.id} scenario={scenario} />
            ))}
          </div>
        </Panel>
      )}

      {/* Quick nav links */}
      <Panel variant="subtle">
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link
            href="/scenarios"
            className="text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors"
          >
            训练场景
          </Link>
          <Link
            href="/account"
            className="text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors"
          >
            模拟账户
          </Link>
          <Link
            href="/trade"
            className="text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors"
          >
            模拟交易
          </Link>
          <Link
            href="/orders"
            className="text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors"
          >
            交易记录
          </Link>
          <Link
            href="/review"
            className="text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors"
          >
            复盘报告
          </Link>
          <Link
            href="/behavior"
            className="text-[var(--foreground-secondary)] hover:text-[var(--primary)] transition-colors"
          >
            行为诊断
          </Link>
        </div>
      </Panel>

      <Disclaimer />
    </div>
  );
}

function MiniMetric({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="rounded-md p-3 bg-[var(--surface-subtle)]">
      <div className="text-2xs text-[var(--muted)]">{label}</div>
      <div
        className="text-base font-semibold tabular-nums mt-0.5"
        style={{ color: color || "var(--foreground)" }}
      >
        {value}
      </div>
    </div>
  );
}
