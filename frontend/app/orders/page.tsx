"use client";

import { useEffect, useState, useCallback } from "react";
import { getTrades, getScenarios, getStocks } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatCard } from "@/components/ui/StatCard";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { FilterTabs } from "@/components/common/FilterTabs";
import type { TradeRecord, ScenarioItem, StockInfo } from "@/types";
import { FileText, Filter, X, ChevronDown, ChevronUp, Calendar } from "lucide-react";

const TRADE_TYPES = [
  { value: "all", label: "全部" },
  { value: "buy", label: "买入" },
  { value: "sell", label: "卖出" },
];

export default function OrdersPage() {
  const [trades, setTrades] = useState<TradeRecord[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [stocks, setStocks] = useState<StockInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [scenarioFilter, setScenarioFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortField, setSortField] = useState<keyof TradeRecord>("trade_date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [t, s, st] = await Promise.all([
        getTrades().catch(() => []),
        getScenarios().catch(() => []),
        getStocks().catch(() => []),
      ]);
      setTrades(t as TradeRecord[]);
      setScenarios(s as ScenarioItem[]);
      setStocks(st as StockInfo[]);
    } catch (e: any) { setError(e.message || "加载交易记录失败"); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const clearFilters = () => { setScenarioFilter("all"); setStockFilter("all"); setTypeFilter("all"); setStartDate(""); setEndDate(""); };

  const hasActiveFilters = scenarioFilter !== "all" || stockFilter !== "all" || typeFilter !== "all" || startDate !== "" || endDate !== "";

  const filteredTrades = trades
    .filter((t) => {
      if (scenarioFilter !== "all" && t.scenario_id !== Number(scenarioFilter)) return false;
      if (stockFilter !== "all" && t.stock_code !== stockFilter) return false;
      if (typeFilter !== "all" && t.trade_type !== typeFilter) return false;
      if (startDate && t.trade_date < startDate) return false;
      if (endDate && t.trade_date > endDate) return false;
      return true;
    })
    .sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

  const paginatedTrades = filteredTrades.slice(0, (page + 1) * PAGE_SIZE);
  const hasMore = paginatedTrades.length < filteredTrades.length;

  const handleSort = (field: keyof TradeRecord) => {
    if (sortField === field) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("desc"); }
  };

  const SortIcon = ({ field }: { field: keyof TradeRecord }) => {
    if (sortField !== field) return null;
    return sortDir === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />;
  };

  if (loading) return <LoadingState text="加载交易记录..." />;
  if (error && trades.length === 0) return <ErrorState message={error} onRetry={fetchData} />;

  const buyCount = filteredTrades.filter((t) => t.trade_type === "buy").length;
  const sellCount = filteredTrades.filter((t) => t.trade_type === "sell").length;
  const totalAmount = filteredTrades.reduce((sum, t) => sum + t.amount, 0);
  const totalFee = filteredTrades.reduce((sum, t) => sum + (t.fee || 0) + (t.tax || 0), 0);
  const planFollowed = filteredTrades.filter((t) => t.is_plan_followed).length;
  const planRate = filteredTrades.length > 0 ? ((planFollowed / filteredTrades.length) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="交易记录"
        description="查看和管理所有历史交易明细，支持多维度筛选与排序"
      />

      {/* Filters */}
      <Panel padding="md">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--muted)]">场景</span>
              <select
                value={scenarioFilter}
                onChange={(e) => setScenarioFilter(e.target.value)}
                className="input text-xs py-1.5 w-auto"
              >
                <option value="all">全部场景</option>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--muted)]">股票</span>
              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                className="input text-xs py-1.5 w-auto"
              >
                <option value="all">全部股票</option>
                {stocks.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--muted)]">类型</span>
              <FilterTabs
                tabs={TRADE_TYPES}
                value={typeFilter}
                onChange={setTypeFilter}
              />
            </div>

            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="btn-ghost text-xs px-3 py-1.5 rounded-md font-medium inline-flex items-center gap-1 text-[var(--negative)]"
              >
                <X size={12} />
                清除筛选
              </button>
            )}

            <span className="text-xs ml-auto text-[var(--muted)]">
              <Filter size={12} className="inline mr-1" />
              {filteredTrades.length} / {trades.length} 笔
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Calendar size={14} className="text-[var(--muted)]" />
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input text-xs py-1.5 w-auto"
              />
              <span className="text-[var(--muted)]">-</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input text-xs py-1.5 w-auto"
              />
            </div>
          </div>
        </div>
      </Panel>

      {/* Table */}
      {filteredTrades.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? "没有匹配的交易" : "暂无交易记录"}
          message={
            hasActiveFilters
              ? "没有符合当前筛选条件的交易记录，请尝试调整筛选条件。"
              : "还没有任何交易记录。从训练场景库开始一次模拟训练后，交易记录将在这里展示。"
          }
          icon={<FileText size={40} className="text-[var(--muted-subtle)]" />}
        />
      ) : (
        <Panel padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table w-full">
              <thead>
                <tr>
                  <th
                    className="cursor-pointer select-none"
                    onClick={() => handleSort("trade_date")}
                  >
                    <span className="inline-flex items-center gap-1">
                      日期 <SortIcon field="trade_date" />
                    </span>
                  </th>
                  <th>场景</th>
                  <th
                    className="cursor-pointer select-none"
                    onClick={() => handleSort("trade_type")}
                  >
                    <span className="inline-flex items-center gap-1">
                      类型 <SortIcon field="trade_type" />
                    </span>
                  </th>
                  <th
                    className="cursor-pointer select-none"
                    onClick={() => handleSort("stock_code")}
                  >
                    <span className="inline-flex items-center gap-1">
                      代码 <SortIcon field="stock_code" />
                    </span>
                  </th>
                  <th>名称</th>
                  <th
                    className="cursor-pointer select-none cell-right"
                    onClick={() => handleSort("price")}
                  >
                    <span className="inline-flex items-center gap-1">
                      价格 <SortIcon field="price" />
                    </span>
                  </th>
                  <th
                    className="cursor-pointer select-none cell-right"
                    onClick={() => handleSort("quantity")}
                  >
                    <span className="inline-flex items-center gap-1">
                      数量 <SortIcon field="quantity" />
                    </span>
                  </th>
                  <th
                    className="cursor-pointer select-none cell-right"
                    onClick={() => handleSort("amount")}
                  >
                    <span className="inline-flex items-center gap-1">
                      金额 <SortIcon field="amount" />
                    </span>
                  </th>
                  <th className="cell-right">佣金</th>
                  <th className="cell-right">印花税</th>
                  <th className="cell-right">总费用</th>
                  <th>理由</th>
                  <th className="text-center">计划</th>
                </tr>
              </thead>
              <tbody>
                {paginatedTrades.map((t) => {
                  const scenarioName =
                    scenarios.find((s) => s.id === t.scenario_id)?.name || "-";
                  const tf = (t.fee || 0) + (t.tax || 0);
                  return (
                    <tr key={t.id}>
                      <td className="cell-mono text-xs text-[var(--muted)]">
                        {t.trade_date}
                      </td>
                      <td
                        className="text-xs text-[var(--muted)]"
                        style={{ maxWidth: 120 }}
                      >
                        <span className="truncate block">{scenarioName}</span>
                      </td>
                      <td>
                        <span
                          className={`badge text-xs ${
                            t.trade_type === "buy"
                              ? "badge-positive"
                              : "badge-negative"
                          }`}
                        >
                          {t.trade_type === "buy" ? "买入" : "卖出"}
                        </span>
                      </td>
                      <td className="cell-mono text-xs font-medium text-[var(--primary)]">
                        {t.stock_code}
                      </td>
                      <td className="text-xs text-[var(--foreground)]">
                        {t.stock_name || "-"}
                      </td>
                      <td className="cell-mono text-xs cell-right text-[var(--foreground)]">
                        {t.price.toFixed(2)}
                      </td>
                      <td className="cell-mono text-xs cell-right text-[var(--foreground)]">
                        {formatNumber(t.quantity, 0)}
                      </td>
                      <td className="cell-mono text-xs cell-right text-[var(--foreground)]">
                        {formatCurrency(t.amount, 0)}
                      </td>
                      <td className="cell-mono text-xs cell-right text-[var(--muted)]">
                        {formatCurrency(t.fee || 0, 2)}
                      </td>
                      <td className="cell-mono text-xs cell-right text-[var(--muted)]">
                        {formatCurrency(t.tax || 0, 2)}
                      </td>
                      <td className="cell-mono text-xs cell-right text-[var(--warning)]">
                        {formatCurrency(tf, 2)}
                      </td>
                      <td
                        className="text-xs text-[var(--muted)]"
                        style={{ maxWidth: 200 }}
                      >
                        <span
                          className="line-clamp-1"
                          title={t.reason || ""}
                        >
                          {t.reason
                            ? t.reason.slice(0, 40) +
                              (t.reason.length > 40 ? "..." : "")
                            : "-"}
                        </span>
                      </td>
                      <td className="text-center">
                        {t.is_plan_followed ? (
                          <span className="badge badge-positive text-xs">
                            已执行
                          </span>
                        ) : (
                          <span className="badge badge-warning text-xs">
                            偏离
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {hasMore && (
            <div className="p-4 text-center">
              <button
                onClick={() => setPage((p) => p + 1)}
                className="btn btn-secondary text-xs"
              >
                加载更多 ({filteredTrades.length - paginatedTrades.length} 笔剩余)
              </button>
            </div>
          )}
        </Panel>
      )}

      {/* Summary stats */}
      {filteredTrades.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard
            label="总交易笔数"
            value={filteredTrades.length}
            valueColor="var(--foreground)"
          />
          <StatCard
            label="买入笔数"
            value={buyCount}
            valueColor="var(--positive)"
          />
          <StatCard
            label="卖出笔数"
            value={sellCount}
            valueColor="var(--negative)"
          />
          <StatCard
            label="总成交金额"
            value={formatCurrency(totalAmount, 0)}
            valueColor="var(--foreground)"
          />
          <StatCard
            label="总费用"
            value={formatCurrency(totalFee, 2)}
            valueColor="var(--warning)"
          />
          <StatCard
            label="计划执行率"
            value={planRate + "%"}
            valueColor="var(--primary)"
          />
        </div>
      )}

      <Disclaimer />
    </div>
  );
}
