"use client";

import { useEffect, useState, useCallback } from "react";
import { getBehaviorDiagnosis, generateBehaviorDiagnosis } from "@/lib/api";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { StatusBadge } from "@/components/common/StatusBadge";
import { GeneratedContentNotice } from "@/components/common/GeneratedContentNotice";
import type { BehaviorDiagnosis } from "@/types";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ReTooltip,
  Cell,
} from "recharts";
import { CheckCircle, Info } from "lucide-react";

const LEVEL_CONFIG: Record<
  string,
  { variant: "positive" | "warning" | "negative"; label: string }
> = {
  low: { variant: "positive", label: "低" },
  medium: { variant: "warning", label: "中" },
  high: { variant: "negative", label: "高" },
};

const LEVEL_SCORES: Record<string, number> = { low: 1, medium: 2, high: 3 };
const LEVEL_COLORS: Record<string, string> = {
  low: "#16A34A",
  medium: "#D97706",
  high: "#DC2626",
};

export default function BehaviorPage() {
  const [data, setData] = useState<BehaviorDiagnosis | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const d = await getBehaviorDiagnosis();
      setData(d as BehaviorDiagnosis);
    } catch (e: any) {
      setError(e.message || "加载行为诊断数据失败");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleGenerateAI = async () => {
    setAiLoading(true);
    try {
      if (data?.session_id) {
        const result = await generateBehaviorDiagnosis(data.session_id);
        setData((prev) =>
          prev
            ? { ...prev, ai_summary: result.ai_summary || result.summary || "" }
            : prev
        );
      }
    } catch (e: any) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              ai_summary:
                "分析生成失败: " + (e.message || "未知错误"),
            }
          : prev
      );
    }
    setAiLoading(false);
  };

  if (loading) return <LoadingState text="加载行为诊断数据..." />;
  if (error && !data)
    return <ErrorState message={error} onRetry={fetchData} />;

  const dimensions = data?.dimensions || [];
  const hasData = dimensions.length > 0;
  const lowCount = dimensions.filter((d) => d.level === "low").length;
  const mediumCount = dimensions.filter((d) => d.level === "medium").length;
  const highCount = dimensions.filter((d) => d.level === "high").length;

  const chartData = dimensions.map((d) => ({
    name: d.label,
    score: LEVEL_SCORES[d.level] || 1,
    level: d.level,
  }));

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="行为诊断"
        description="基于你的模拟交易记录，从多个维度分析投资行为特征，帮助你了解自己的交易习惯和改进方向。"
      />

      {!hasData && data?.message ? (
        <Panel>
          <div className="text-center py-12">
            <Info
              size={28}
              className="mx-auto mb-3 text-[var(--muted-subtle)]"
            />
            <p className="text-sm text-[var(--muted)]">{data.message}</p>
          </div>
        </Panel>
      ) : !hasData ? (
        <EmptyState
          title="暂无行为诊断数据"
          message="完成至少一次训练后，行为诊断报告将在这里展示。"
        />
      ) : (
        <>
          {/* Level counts */}
          <div className="grid grid-cols-3 gap-3">
            {["low", "medium", "high"].map((level) => {
              const cfg = LEVEL_CONFIG[level];
              const count =
                level === "low"
                  ? lowCount
                  : level === "medium"
                  ? mediumCount
                  : highCount;
              return (
                <Panel key={level}>
                  <div className="text-center">
                    <div
                      className="text-2xl font-bold tabular-nums"
                      style={{
                        color:
                          level === "low"
                            ? "var(--positive)"
                            : level === "medium"
                            ? "var(--warning)"
                            : "var(--negative)",
                      }}
                    >
                      {count}
                    </div>
                    <div className="text-2xs text-[var(--muted)] mt-0.5">
                      {cfg.label}风险维度
                    </div>
                  </div>
                </Panel>
              );
            })}
          </div>

          {/* Bar Chart */}
          <Panel>
            <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
              行为维度概览
            </h3>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={320}>
                <BarChart
                  data={chartData}
                  margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                  layout="vertical"
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis
                    type="number"
                    domain={[0, 3]}
                    ticks={[1, 2, 3]}
                    tickFormatter={(v: number) =>
                      v === 1 ? "低" : v === 2 ? "中" : "高"
                    }
                    tick={{ fill: "#888888", fontSize: 10 }}
                    tickLine={false}
                    axisLine={{ stroke: "#E5E5E5" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fill: "#555555", fontSize: 10 }}
                    tickLine={false}
                    axisLine={{ stroke: "#E5E5E5" }}
                  />
                  <ReTooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E5E5E5",
                      borderRadius: 8,
                      fontSize: 12,
                      color: "#1A1A1A",
                    }}
                    formatter={(value: number) => [
                      value === 1
                        ? "低风险"
                        : value === 2
                        ? "中风险"
                        : "高风险",
                      "风险等级",
                    ]}
                  />
                  <Bar dataKey="score" radius={[0, 4, 4, 0]} barSize={20}>
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={LEVEL_COLORS[entry.level] || "#888888"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[320px] text-sm text-[var(--muted)]">
                暂无数据
              </div>
            )}
          </Panel>

          {/* Dimension cards */}
          <div>
            <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
              维度详细分析
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dimensions.map((dim) => {
                const cfg = LEVEL_CONFIG[dim.level] || LEVEL_CONFIG.low;
                return (
                  <Panel key={dim.key}>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-semibold text-[var(--foreground)]">
                        {dim.label}
                      </h4>
                      <StatusBadge variant={cfg.variant}>
                        {cfg.label}
                      </StatusBadge>
                    </div>
                    {dim.evidence && (
                      <div className="mb-3">
                        <span className="text-2xs font-medium text-[var(--muted)]">
                          数据证据
                        </span>
                        <p className="text-xs mt-1 text-[var(--foreground-secondary)]">
                          {dim.evidence}
                        </p>
                      </div>
                    )}
                    {dim.explanation && (
                      <div className="mb-3">
                        <span className="text-2xs font-medium text-[var(--muted)]">
                          原因分析
                        </span>
                        <p className="text-xs mt-1 text-[var(--foreground-secondary)] leading-relaxed">
                          {dim.explanation}
                        </p>
                      </div>
                    )}
                    {dim.suggestion && (
                      <div className="mt-auto p-2.5 rounded-md bg-[var(--positive-subtle)] flex items-start gap-1.5">
                        <CheckCircle
                          size={12}
                          className="text-[var(--positive)] mt-0.5 flex-shrink-0"
                        />
                        <span className="text-xs text-[var(--positive)]">
                          {dim.suggestion}
                        </span>
                      </div>
                    )}
                  </Panel>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* AI Analysis */}
      <Panel>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[var(--foreground)] flex items-center gap-2">
            分析总结
            {data?.ai_summary && <GeneratedContentNotice />}
          </h2>
          <button
            onClick={handleGenerateAI}
            disabled={aiLoading}
            className="btn btn-secondary btn-sm"
          >
            {aiLoading ? "生成中..." : "生成分析"}
          </button>
        </div>
        {data?.ai_summary ? (
          <div className="text-sm leading-relaxed p-4 rounded-md bg-[var(--surface-subtle)] text-[var(--foreground)] whitespace-pre-wrap">
            {data.ai_summary}
          </div>
        ) : (
          <div className="text-sm p-4 rounded-md text-center bg-[var(--surface-subtle)] text-[var(--muted)]">
            点击"生成分析"获取交易行为诊断总结。分析将结合你的交易数据，识别行为偏差并提供改进建议。
          </div>
        )}
      </Panel>

      <Disclaimer />
    </div>
  );
}
