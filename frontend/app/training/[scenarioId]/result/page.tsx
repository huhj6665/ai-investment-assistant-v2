"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  getScenarioResult,
  getScenario,
  generateAIReview,
  getTrades,
  getEquityCurve,
} from "@/lib/api";
import { formatCurrency, formatPercent } from "@/lib/utils";
import { StatCard } from "@/components/ui/StatCard";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Panel } from "@/components/common/Panel";
import { StatusBadge } from "@/components/common/StatusBadge";
import { GeneratedContentNotice } from "@/components/common/GeneratedContentNotice";
import type { ScenarioResult, TradeRecord } from "@/types";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  BarChart3,
  Target,
  DollarSign,
  Activity,
} from "lucide-react";

export default function ResultPage() {
  const params = useParams();
  const router = useRouter();
  const scenarioId = Number(params.scenarioId);

  const [result, setResult] = useState<ScenarioResult | null>(null);
  const [scenario, setScenario] = useState<any>(null);
  const [trades, setTrades] = useState<TradeRecord[]>([]);
  const [equityCurve, setEquityCurve] = useState<any[]>([]);
  const [aiReview, setAiReview] = useState("");
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [r, s, t] = await Promise.all([
        getScenarioResult(scenarioId).catch(() => null),
        getScenario(scenarioId).catch(() => null),
        getTrades({ scenario_id: scenarioId }).catch(() => []),
      ]);
      setResult(r as ScenarioResult | null);
      setScenario(s);
      setTrades(t as TradeRecord[]);
      try {
        const eq = await getEquityCurve();
        setEquityCurve(eq || []);
      } catch {}
    } catch (e: any) {
      setError(e.message || "加载训练结果失败");
    }
    setLoading(false);
  }, [scenarioId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleGenerateAI = async () => {
    setAiLoading(true);
    try {
      if (result?.session_id) {
        const resp = await generateAIReview(result.session_id, scenarioId);
        setAiReview(resp.review || "");
      }
    } catch (e: any) {
      setAiReview("复盘生成失败: " + (e.message || "未知错误"));
    }
    setAiLoading(false);
  };

  if (loading) return <LoadingState text="加载训练结果..." />;
  if (error && !result)
    return <ErrorState message={error} onRetry={fetchData} />;
  if (!result) return <ErrorState message="暂无训练结果数据" />;

  const tradeSummary = buildTradeSummary(trades);
  const posColor = (v: number) =>
    v >= 0 ? "var(--positive)" : "var(--negative)";

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div>
          <h1 className="text-xl font-semibold text-[var(--foreground)]">
            训练结果
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            {result.scenario_name ||
              scenario?.name ||
              `场景 #${scenarioId}`}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => router.push(`/training/${scenarioId}`)}
            className="btn btn-primary btn-sm"
          >
            重新训练
          </button>
          <button
            onClick={() => router.push("/scenarios")}
            className="btn btn-secondary btn-sm"
          >
            返回场景库
          </button>
        </div>
      </div>

      {/* Summary Cards Row 1 */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        <Panel padding="sm">
          <div className="text-2xs text-[var(--muted)] uppercase tracking-wider">
            训练区间
          </div>
          <div className="text-sm tabular-nums mt-1 text-[var(--foreground)]">
            {result.start_date} → {result.end_date}
          </div>
        </Panel>
        <StatCard
          label="初始资金"
          value={formatCurrency(result.initial_cash, 0)}
          icon={<DollarSign size={14} />}
        />
        <StatCard
          label="最终资产"
          value={formatCurrency(result.final_asset, 0)}
          icon={<BarChart3 size={14} />}
        />
        <StatCard
          label="总收益率"
          value={formatPercent(result.total_return)}
          valueColor={posColor(result.total_return)}
          icon={
            result.total_return >= 0 ? (
              <TrendingUp size={14} />
            ) : (
              <TrendingDown size={14} />
            )
          }
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="最大回撤"
          value={formatPercent(result.max_drawdown)}
          valueColor="var(--warning)"
        />
        <StatCard
          label="交易次数"
          value={String(result.trade_count)}
        />
        <StatCard
          label="盈亏金额"
          value={`${result.total_return >= 0 ? "+" : ""}${formatCurrency(result.final_asset - result.initial_cash, 0)}`}
          valueColor={posColor(result.total_return)}
        />
        <StatCard
          label="胜率"
          value={`${tradeSummary.winRate}%`}
          valueColor="var(--positive)"
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="盈利笔数"
          value={String(tradeSummary.winCount)}
          valueColor="var(--positive)"
        />
        <StatCard
          label="亏损笔数"
          value={String(tradeSummary.lossCount)}
          valueColor="var(--negative)"
        />
        <StatCard
          label="平均盈利"
          value={formatCurrency(tradeSummary.avgWin, 0)}
          valueColor="var(--positive)"
        />
        <StatCard
          label="平均亏损"
          value={formatCurrency(tradeSummary.avgLoss, 0)}
          valueColor="var(--negative)"
        />
      </div>

      {/* Equity Curve */}
      <Panel>
        <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
          资产曲线
        </h3>
        {equityCurve.length > 0 ? (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart
              data={equityCurve}
              margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
              <XAxis
                dataKey="date"
                tick={{ fill: "#888888", fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: "#E5E5E5" }}
              />
              <YAxis
                tick={{ fill: "#888888", fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: "#E5E5E5" }}
                tickFormatter={(v: number) => formatCurrency(v, 0)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #E5E5E5",
                  borderRadius: 8,
                  fontSize: 12,
                  color: "#1A1A1A",
                }}
                formatter={(value: number) => [
                  formatCurrency(value, 2),
                  "总资产",
                ]}
              />
              <Line
                type="monotone"
                dataKey="total_asset"
                stroke="#2563B0"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex items-center justify-center h-[320px] text-sm text-[var(--muted)]">
            暂无可用的资产曲线数据
          </div>
        )}
      </Panel>

      {/* Trade Timeline */}
      {trades.length > 0 && (
        <Panel>
          <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
            交易时间线
          </h3>
          <div className="overflow-x-auto">
            <table className="data-table w-full">
              <thead>
                <tr>
                  <th>#</th>
                  <th>日期</th>
                  <th>类型</th>
                  <th>代码</th>
                  <th>名称</th>
                  <th>价格</th>
                  <th>数量</th>
                  <th>金额</th>
                  <th>理由</th>
                  <th>计划</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((t, i) => (
                  <tr key={t.id}>
                    <td className="text-xs text-[var(--muted)]">{i + 1}</td>
                    <td className="cell-mono text-xs text-[var(--muted)]">
                      {t.trade_date}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          t.trade_type === "buy"
                            ? "badge-positive"
                            : "badge-negative"
                        }`}
                      >
                        {t.trade_type === "buy" ? "买入" : "卖出"}
                      </span>
                    </td>
                    <td className="cell-mono text-xs text-[var(--primary)]">
                      {t.stock_code}
                    </td>
                    <td className="text-xs">{t.stock_name || "-"}</td>
                    <td className="cell-mono cell-right text-xs">
                      {t.price.toFixed(2)}
                    </td>
                    <td className="cell-mono cell-right text-xs">
                      {t.quantity}
                    </td>
                    <td className="cell-mono cell-right text-xs">
                      {formatCurrency(t.amount, 0)}
                    </td>
                    <td
                      className="text-xs text-[var(--muted)]"
                      style={{ maxWidth: 160 }}
                    >
                      {t.reason
                        ? t.reason.slice(0, 30) +
                          (t.reason.length > 30 ? "..." : "")
                        : "-"}
                    </td>
                    <td className="text-center">
                      {t.is_plan_followed ? (
                        <StatusBadge variant="positive">已执行</StatusBadge>
                      ) : (
                        <StatusBadge variant="warning">偏离</StatusBadge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Final Positions */}
      {result.final_positions && result.final_positions.length > 0 && (
        <Panel>
          <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
            最终持仓
          </h3>
          <div className="overflow-x-auto">
            <table className="data-table w-full">
              <thead>
                <tr>
                  <th>代码</th>
                  <th>名称</th>
                  <th>数量</th>
                  <th>现价</th>
                  <th>市值</th>
                  <th>浮动盈亏</th>
                </tr>
              </thead>
              <tbody>
                {result.final_positions.map((p: any, i: number) => (
                  <tr key={i}>
                    <td className="cell-mono text-xs text-[var(--primary)]">
                      {p.stock_code}
                    </td>
                    <td className="text-xs">{p.stock_name || "-"}</td>
                    <td className="cell-mono cell-right text-xs">
                      {p.quantity}
                    </td>
                    <td className="cell-mono cell-right text-xs">
                      {p.current_price?.toFixed(2) || "-"}
                    </td>
                    <td className="cell-mono cell-right text-xs">
                      {formatCurrency(p.market_value || 0, 0)}
                    </td>
                    <td
                      className="cell-mono cell-right text-xs font-medium"
                      style={{
                        color: posColor(p.floating_pnl || 0),
                      }}
                    >
                      {(p.floating_pnl || 0) >= 0 ? "+" : ""}
                      {formatCurrency(p.floating_pnl || 0, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* AI Review */}
      <Panel>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[var(--foreground)] flex items-center gap-2">
            分析总结
            {aiReview && <GeneratedContentNotice />}
          </h2>
          <button
            onClick={handleGenerateAI}
            disabled={aiLoading}
            className="btn btn-secondary btn-sm"
          >
            {aiLoading ? "生成中..." : "生成分析"}
          </button>
        </div>
        {aiReview ? (
          <div className="text-sm leading-relaxed p-4 rounded-md bg-[var(--surface-subtle)] text-[var(--foreground)] whitespace-pre-wrap">
            {aiReview}
          </div>
        ) : (
          <div className="text-sm p-4 rounded-md text-center bg-[var(--surface-subtle)] text-[var(--muted)]">
            分析总结可帮助你复盘交易行为、纪律执行和风险控制方面的表现。点击"生成分析"获取详细分析报告。
          </div>
        )}
      </Panel>

      <Disclaimer />
    </div>
  );
}

interface TradeSummary {
  winCount: number;
  lossCount: number;
  winRate: string;
  avgWin: number;
  avgLoss: number;
}

function buildTradeSummary(trades: TradeRecord[]): TradeSummary {
  let winCount = 0,
    lossCount = 0,
    totalWin = 0,
    totalLoss = 0;
  const paired = pairTrades(trades);
  for (const pair of paired) {
    const pnl = pair.reduce(
      (sum, t) => sum + (t.trade_type === "sell" ? t.amount : -t.amount),
      0
    );
    if (pnl > 0) {
      winCount++;
      totalWin += pnl;
    } else {
      lossCount++;
      totalLoss += Math.abs(pnl);
    }
  }
  const total = winCount + lossCount;
  return {
    winCount,
    lossCount,
    winRate: total > 0 ? ((winCount / total) * 100).toFixed(1) : "0.0",
    avgWin: winCount > 0 ? totalWin / winCount : 0,
    avgLoss: lossCount > 0 ? totalLoss / lossCount : 0,
  };
}

function pairTrades(trades: TradeRecord[]): TradeRecord[][] {
  const groups: TradeRecord[][] = [];
  let currentGroup: TradeRecord[] = [];
  for (const t of trades) {
    if (t.trade_type === "buy") {
      if (currentGroup.length > 0) groups.push(currentGroup);
      currentGroup = [t];
    } else {
      currentGroup.push(t);
    }
  }
  if (currentGroup.length > 0) groups.push(currentGroup);
  return groups;
}
