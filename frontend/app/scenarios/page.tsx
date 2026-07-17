"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Filter, X, Library } from "lucide-react";
import { getScenarios, startScenario } from "@/lib/api";
import { ScenarioCard } from "@/components/ui/ScenarioCard";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { FilterTabs } from "@/components/common/FilterTabs";
import { SearchInput } from "@/components/common/SearchInput";
import { SCENARIO_TYPE_LABELS } from "@/types";
import type { ScenarioItem } from "@/types";

const DIFFICULTY_TABS = [
  { value: "all", label: "全部难度" },
  { value: "basic", label: "基础" },
  { value: "intermediate", label: "中等" },
  { value: "advanced", label: "进阶" },
];

const TYPE_TABS = [
  { value: "all", label: "全部类型" },
  { value: "hot_chase", label: "热点追涨" },
  { value: "position_control", label: "仓位控制" },
  { value: "stop_loss", label: "止损纪律" },
  { value: "earnings_reaction", label: "财报反应" },
  { value: "range_bound", label: "震荡行情" },
  { value: "market_down", label: "市场下跌" },
  { value: "high_volume_risk", label: "高位放量" },
  { value: "good_news_fade", label: "利好兑现" },
];

export default function ScenariosPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [startingId, setStartingId] = useState<number | null>(null);
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchScenarios = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getScenarios();
      setScenarios(data || []);
    } catch (e: any) {
      setError(e.message || "加载训练场景失败");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchScenarios();
  }, [fetchScenarios]);

  const handleStart = async (id: number) => {
    setStartingId(id);
    try {
      await startScenario(id);
      router.push(`/training/${id}`);
    } catch (e: any) {
      alert(e.message || "启动训练失败，请重试");
      setStartingId(null);
    }
  };

  const clearFilters = () => {
    setDifficultyFilter("all");
    setTypeFilter("all");
    setSearchQuery("");
  };

  const hasActiveFilters =
    difficultyFilter !== "all" ||
    typeFilter !== "all" ||
    searchQuery.trim() !== "";

  const filteredScenarios = scenarios.filter((s) => {
    if (difficultyFilter !== "all" && s.difficulty !== difficultyFilter)
      return false;
    if (typeFilter !== "all" && s.scenario_type !== typeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q) ||
        (s.stock_name || "").toLowerCase().includes(q) ||
        (s.stock_code || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (loading) return <LoadingState text="加载训练场景库..." />;
  if (error && scenarios.length === 0)
    return <ErrorState message={error} onRetry={fetchScenarios} />;

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="训练场景库"
        description="选择不同的市场场景，在真实A股历史行情中训练你的投资分析与决策能力"
      />

      {/* Filters */}
      <Panel padding="sm">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              onClear={() => setSearchQuery("")}
              placeholder="搜索场景名称、股票代码..."
              className="w-full sm:w-64"
            />
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="btn btn-ghost btn-sm text-[var(--negative)]"
              >
                <X size={12} />
                清除筛选
              </button>
            )}
            <span className="text-xs text-[var(--muted)] ml-auto">
              <Filter size={12} className="inline mr-1" />
              {filteredScenarios.length} / {scenarios.length} 个场景
            </span>
          </div>
          <FilterTabs
            tabs={DIFFICULTY_TABS}
            value={difficultyFilter}
            onChange={setDifficultyFilter}
          />
          <FilterTabs
            tabs={TYPE_TABS}
            value={typeFilter}
            onChange={setTypeFilter}
          />
        </div>
      </Panel>

      {filteredScenarios.length === 0 ? (
        <EmptyState
          title={
            hasActiveFilters ? "没有匹配的场景" : "暂无训练场景"
          }
          message={
            hasActiveFilters
              ? "没有符合当前筛选条件的场景，请尝试调整筛选条件。"
              : "当前还没有可用的训练场景，请初始化系统演示数据。"
          }
          icon={<Library size={24} className="text-[var(--muted-subtle)]" />}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredScenarios.map((scenario) => (
            <ScenarioCard
              key={scenario.id}
              scenario={scenario}
              onStart={handleStart}
            />
          ))}
        </div>
      )}

      {/* Training tips */}
      {filteredScenarios.length > 0 && (
        <Panel variant="subtle">
          <p className="text-xs font-medium text-[var(--foreground-secondary)] mb-2">
            训练建议
          </p>
          <ul className="space-y-1 text-xs text-[var(--muted)] list-disc list-inside">
            <li>建议从「基础」难度开始，逐步挑战更高难度场景。</li>
            <li>
              开启「盲测模式」后股票名称将被隐藏，更贴近真实投资决策环境。
            </li>
            <li>
              每次训练结束后，务必查看复盘报告和行为诊断，发现并改善投资偏差。
            </li>
            <li>
              建议每天完成 1-2 个场景训练，保持持续学习和复盘的习惯。
            </li>
          </ul>
        </Panel>
      )}

      {/* Start overlay */}
      {startingId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="panel p-6 text-center shadow-lg">
            <div className="w-8 h-8 mx-auto mb-3 border-2 border-[var(--border)] border-t-[var(--primary)] rounded-full animate-spin" />
            <p className="text-sm text-[var(--foreground)]">
              正在启动训练场景...
            </p>
          </div>
        </div>
      )}

      <Disclaimer />
    </div>
  );
}
