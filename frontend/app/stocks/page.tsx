"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, ChevronRight } from "lucide-react";
import { getStocks } from "@/lib/api";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import type { StockInfo } from "@/types";

export default function StocksPage() {
  const router = useRouter();
  const [stocks, setStocks] = useState<StockInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const fetchStocks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getStocks();
      setStocks(data || []);
    } catch (e: any) {
      setError(e.message || "加载股票列表失败");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchStocks();
  }, [fetchStocks]);

  const filtered = stocks.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.code.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      (s.industry || "").toLowerCase().includes(q)
    );
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && filtered.length > 0) {
      router.push(`/stocks/${filtered[0].code}`);
    }
  };

  if (loading) return <LoadingState text="加载股票列表..." />;
  if (error && stocks.length === 0)
    return <ErrorState message={error} onRetry={fetchStocks} />;

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="股票查询"
        description="搜索和浏览A股股票基本信息"
      />

      {/* Search */}
      <div className="max-w-md">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)] pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="搜索股票代码、名称或行业..."
            className="input pl-9"
          />
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          title={search ? "未找到匹配股票" : "暂无股票数据"}
          message={
            search
              ? "没有符合搜索条件的股票，请尝试其他关键词。"
              : "股票列表为空，请先同步数据或初始化示例数据。"
          }
        />
      ) : (
        <Panel padding="none">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>股票代码</th>
                  <th>股票名称</th>
                  <th>市场</th>
                  <th>行业</th>
                  <th>地区</th>
                  <th>上市日期</th>
                  <th className="w-16"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 100).map((s) => (
                  <tr
                    key={s.code}
                    className="cursor-pointer"
                    onClick={() => router.push(`/stocks/${s.code}`)}
                  >
                    <td className="cell-mono text-sm font-medium text-[var(--primary)]">
                      {s.code}
                    </td>
                    <td className="text-sm font-medium text-[var(--foreground)]">
                      {s.name}
                    </td>
                    <td className="text-xs text-[var(--muted)]">
                      {s.market || "—"}
                    </td>
                    <td className="text-xs text-[var(--muted)]">
                      {s.industry || "—"}
                    </td>
                    <td className="text-xs text-[var(--muted)]">
                      {s.area || "—"}
                    </td>
                    <td className="cell-mono text-xs text-[var(--muted)]">
                      {s.list_date || "—"}
                    </td>
                    <td className="text-right">
                      <ChevronRight
                        size={14}
                        className="inline text-[var(--muted-subtle)]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > 100 && (
            <div className="p-3 text-center text-xs text-[var(--muted)] border-t border-[var(--border-light)]">
              显示前 100 条结果，请使用搜索功能精确查找
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
