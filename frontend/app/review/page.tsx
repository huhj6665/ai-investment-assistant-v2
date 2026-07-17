"use client";

import { useEffect, useState, useCallback } from "react";
import { getReviewSummary, generateAIReview, getScenarios, getReview } from "@/lib/api";
import { formatCurrency, formatPercent } from "@/lib/utils";
import { StatCard } from "@/components/ui/StatCard";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { GeneratedContentNotice } from "@/components/common/GeneratedContentNotice";
import type { ReviewSummary, ScenarioItem, EquityPoint } from "@/types";
import { ResponsiveContainer, LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { Brain, TrendingUp, TrendingDown, BarChart3, Target, Activity, PieChart as PieChartIcon } from "lucide-react";

const PIE_COLORS = ["#2563B0", "#16A34A", "#D97706", "#7C3AED", "#DC2626", "#0891B2", "#EA580C", "#4F46E5"];

export default function ReviewPage() {
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState<number | null>(null);
  const [equityCurve, setEquityCurve] = useState<EquityPoint[]>([]);
  const [pnlDistribution, setPnlDistribution] = useState<number[]>([]);
  const [sectorConcentration, setSectorConcentration] = useState<Record<string, number>>({});
  const [aiReview, setAiReview] = useState("");
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, sc] = await Promise.all([
        getReviewSummary().catch(() => null),
        getScenarios().catch(() => []),
      ]);
      setSummary(s as ReviewSummary | null);
      setScenarios(sc as ScenarioItem[]);
    } catch (e: any) { setError(e.message || "加载复盘数据失败"); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (selectedScenarioId) {
      getReview(selectedScenarioId)
        .then((review: any) => {
          setEquityCurve(review.equity_curve || []);
          setPnlDistribution(review.pnl_distribution || []);
          setSectorConcentration(review.sector_concentration || {});
        })
        .catch(() => {});
    }
  }, [selectedScenarioId]);

  const handleGenerateAI = async () => {
    setAiLoading(true);
    try {
      const finished = scenarios.find((s) => s.status === "finished");
      if (finished) {
        const result = await generateAIReview(1, finished.id);
        setAiReview(result.review || "");
      } else {
        setAiReview("暂无可用的已完成训练场景。请先完成一次训练后再生成AI复盘。");
      }
    } catch (e: any) {
      setAiReview("AI 复盘生成失败: " + (e.message || "未知错误"));
    }
    setAiLoading(false);
  };

  if (loading) return <LoadingState text="加载复盘数据..." />;
  if (error && !summary) return <ErrorState message={error} onRetry={fetchData} />;
  if (!summary || summary.trade_count === 0) {
    return (
      <div className="space-y-6 pb-8">
        <PageHeader title="复盘报告" />
        <EmptyState title="暂无复盘数据" message="完成至少一次训练后，复盘报告将在这里展示。" />
        <Disclaimer />
      </div>
    );
  }

  const drawdownData = equityCurve.map((p) => ({ date: p.date, drawdown: p.drawdown }));
  const sectorData = Object.entries(sectorConcentration).map(([name, value]) => ({ name, value }));
  const pnlBarData = pnlDistribution.map((value, i) => ({ range: `区间${i + 1}`, pnl: value }));

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="复盘报告"
        description="全面的交易复盘分析，包括收益曲线、回撤分析、盈亏分布和行业集中度"
      />

      {scenarios.length > 0 && (
        <div className="flex items-center gap-3">
          <span className="text-xs text-[var(--muted)]">选择场景:</span>
          <select
            value={selectedScenarioId || ""}
            onChange={(e) => setSelectedScenarioId(e.target.value ? Number(e.target.value) : null)}
            className="input text-xs py-1.5 w-auto"
          >
            <option value="">整体复盘</option>
            {scenarios.filter((s) => s.status === "finished").map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Summary cards row 1 */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard
          label="总收益率"
          value={formatPercent(summary.total_return)}
          valueColor={summary.total_return >= 0 ? "var(--positive)" : "var(--negative)"}
          icon={summary.total_return >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
        />
        <StatCard
          label="最大回撤"
          value={formatPercent(summary.max_drawdown)}
          valueColor="var(--warning)"
          icon={<TrendingDown size={14} />}
        />
        <StatCard
          label="交易次数"
          value={String(summary.trade_count)}
          valueColor="var(--foreground)"
          icon={<BarChart3 size={14} />}
        />
        <StatCard
          label="胜率"
          value={`${summary.win_rate.toFixed(1)}%`}
          valueColor="var(--positive)"
          icon={<Target size={14} />}
        />
        <StatCard
          label="赢/输"
          value={`${summary.win_count} / ${summary.loss_count}`}
          valueColor="var(--foreground)"
          icon={<Activity size={14} />}
        />
        <StatCard
          label="计划完成率"
          value={`${summary.plan_completion_rate.toFixed(1)}%`}
          valueColor="var(--warning)"
          icon={<Brain size={14} />}
        />
      </div>

      {/* Summary cards row 2 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="平均盈利"
          value={formatCurrency(summary.avg_profit, 0)}
          valueColor="var(--positive)"
        />
        <StatCard
          label="平均亏损"
          value={formatCurrency(summary.avg_loss, 0)}
          valueColor="var(--negative)"
        />
        <StatCard
          label="最大单笔盈利"
          value={formatCurrency(summary.max_single_profit, 0)}
          valueColor="var(--positive)"
        />
        <StatCard
          label="最大单笔亏损"
          value={formatCurrency(summary.max_single_loss, 0)}
          valueColor="var(--negative)"
        />
      </div>

      {/* Charts: 2-col grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Equity curve */}
        <Panel>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: "var(--foreground)" }}>
            <TrendingUp size={14} style={{ color: "var(--positive)" }} />
            收益曲线
          </h3>
          {equityCurve.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={equityCurve} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
                <YAxis tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} tickFormatter={(v: number) => `${(v * 100).toFixed(1)}%`} />
                <Tooltip
                  contentStyle={{ backgroundColor: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" }}
                  formatter={(value: number) => [`${(value * 100).toFixed(2)}%`, "累计收益"]}
                />
                <Line type="monotone" dataKey="cumulative_return" stroke="var(--positive)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-[var(--muted)]">
              <span className="text-sm">选择一个已完成的场景以查看收益曲线</span>
            </div>
          )}
        </Panel>

        {/* Drawdown */}
        <Panel>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: "var(--foreground)" }}>
            <TrendingDown size={14} style={{ color: "var(--warning)" }} />
            回撤曲线
          </h3>
          {drawdownData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={drawdownData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
                <YAxis tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} tickFormatter={(v: number) => `${(v * 100).toFixed(1)}%`} />
                <Tooltip
                  contentStyle={{ backgroundColor: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" }}
                  formatter={(value: number) => [`${(value * 100).toFixed(2)}%`, "回撤"]}
                />
                <Area type="monotone" dataKey="drawdown" stroke="var(--negative)" fill="var(--negative)" fillOpacity={0.15} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-[var(--muted)]">
              <span className="text-sm">选择一个已完成的场景以查看回撤曲线</span>
            </div>
          )}
        </Panel>

        {/* P&L Distribution */}
        <Panel>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: "var(--foreground)" }}>
            <BarChart3 size={14} style={{ color: "var(--primary)" }} />
            盈亏分布
          </h3>
          {pnlBarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={pnlBarData} margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-light)" />
                <XAxis dataKey="range" tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
                <YAxis tick={{ fill: "var(--muted)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} tickFormatter={(v: number) => formatCurrency(v, 0)} />
                <Tooltip
                  contentStyle={{ backgroundColor: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" }}
                  formatter={(value: number) => [formatCurrency(value, 2), "盈亏"]}
                />
                <Bar dataKey="pnl" radius={[4, 4, 0, 0]}>
                  {pnlBarData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.pnl >= 0 ? "var(--positive)" : "var(--negative)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-[var(--muted)]">
              <span className="text-sm">选择一个已完成的场景以查看盈亏分布</span>
            </div>
          )}
        </Panel>

        {/* Sector Pie */}
        <Panel>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: "var(--foreground)" }}>
            <PieChartIcon size={14} style={{ color: "var(--foreground)" }} />
            行业集中度
          </h3>
          {sectorData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={sectorData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={3} dataKey="value">
                  {sectorData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" }}
                  formatter={(value: number) => [`${value.toFixed(1)}%`, "占比"]}
                />
                <Legend wrapperStyle={{ fontSize: 11, color: "var(--muted)" }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[280px] text-[var(--muted)]">
              <span className="text-sm">选择一个已完成的场景以查看行业分布</span>
            </div>
          )}
        </Panel>
      </div>

      {/* AI Review */}
      <Panel>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
            <Brain size={12} style={{ color: "var(--muted)" }} />
            分析总结
          </h2>
          <button onClick={handleGenerateAI} disabled={aiLoading} className="btn btn-secondary btn-sm text-xs">
            {aiLoading ? "生成中..." : "生成分析"}
          </button>
        </div>
        {aiReview ? (
          <div>
            <div
              className="text-sm leading-relaxed p-4 rounded-lg"
              style={{ backgroundColor: "var(--surface-subtle)", color: "var(--foreground)", whiteSpace: "pre-wrap" }}
            >
              {aiReview}
            </div>
            <div className="mt-3">
              <GeneratedContentNotice />
            </div>
          </div>
        ) : (
          <div
            className="text-sm p-4 rounded-lg text-center"
            style={{ backgroundColor: "var(--surface-subtle)", color: "var(--muted)" }}
          >
            点击&ldquo;生成分析&rdquo;获取 AI 交易行为分析和训练建议
          </div>
        )}
      </Panel>

      <Disclaimer />
    </div>
  );
}
