"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  getStock,
  getStockQuotes,
} from "@/lib/api";
import { formatVolume } from "@/lib/utils";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Panel } from "@/components/common/Panel";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { StockInfo, StockQuote } from "@/types";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { ChevronRight, TrendingUp, TrendingDown } from "lucide-react";

export default function StockDetailPage() {
  const params = useParams();
  const router = useRouter();
  const code = String(params.code);

  const [stock, setStock] = useState<StockInfo | null>(null);
  const [quotes, setQuotes] = useState<StockQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, q] = await Promise.all([
        getStock(code).catch(() => null),
        getStockQuotes(code).catch(() => []),
      ]);
      setStock(s as StockInfo | null);
      setQuotes(q as StockQuote[]);
      if (!s) setError("未找到该股票信息");
    } catch (e: any) {
      setError(e.message || "加载股票详情失败");
    }
    setLoading(false);
  }, [code]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const latestQuote = useMemo(() => {
    if (quotes.length === 0) return null;
    return quotes[quotes.length - 1];
  }, [quotes]);

  const chartData = useMemo(() => {
    return quotes.slice(-120).map((q) => ({
      date: q.trade_date,
      close: q.close,
    }));
  }, [quotes]);

  const posColor = (v: number) =>
    v >= 0 ? "var(--positive)" : v < 0 ? "var(--negative)" : "var(--muted)";

  if (loading) return <LoadingState text="加载股票详情..." />;
  if (error && !stock)
    return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div className="space-y-6 pb-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
        <Link href="/stocks" className="hover:text-[var(--primary)]">
          股票查询
        </Link>
        <ChevronRight size={12} />
        <span className="text-[var(--foreground)]">
          {stock?.name || code}
        </span>
      </div>

      {/* Stock Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-[var(--foreground)]">
              {stock?.name || code}
            </h1>
            <span className="cell-mono text-sm text-[var(--primary)] font-medium">
              {code}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-1 text-xs text-[var(--muted)]">
            {stock?.market && <span>{stock.market}</span>}
            {stock?.industry && (
              <>
                <span>·</span>
                <span>{stock.industry}</span>
              </>
            )}
            {stock?.area && (
              <>
                <span>·</span>
                <span>{stock.area}</span>
              </>
            )}
            {stock?.list_date && (
              <>
                <span>·</span>
                <span>上市 {stock.list_date}</span>
              </>
            )}
          </div>
        </div>
        <StatusBadge
          variant={stock?.is_active ? "positive" : "muted"}
        >
          {stock?.is_active ? "正常交易" : "已退市"}
        </StatusBadge>
      </div>

      {/* Latest Quote */}
      {latestQuote && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {[
            {
              label: "收盘价",
              value: latestQuote.close?.toFixed(2) || "—",
              color: "var(--foreground)",
            },
            {
              label: "涨跌幅",
              value:
                latestQuote.change_percent != null
                  ? `${latestQuote.change_percent >= 0 ? "+" : ""}${latestQuote.change_percent.toFixed(2)}%`
                  : "—",
              color: posColor(latestQuote.change_percent ?? 0),
            },
            {
              label: "开盘价",
              value: latestQuote.open?.toFixed(2) || "—",
              color: "var(--foreground)",
            },
            {
              label: "最高",
              value: latestQuote.high?.toFixed(2) || "—",
              color: "var(--positive)",
            },
            {
              label: "最低",
              value: latestQuote.low?.toFixed(2) || "—",
              color: "var(--negative)",
            },
            {
              label: "成交量",
              value: latestQuote.volume
                ? formatVolume(latestQuote.volume)
                : "—",
              color: "var(--foreground)",
            },
            {
              label: "成交额",
              value: latestQuote.amount
                ? formatVolume(latestQuote.amount)
                : "—",
              color: "var(--foreground)",
            },
            {
              label: "换手率",
              value:
                latestQuote.turnover_rate != null
                  ? `${latestQuote.turnover_rate.toFixed(2)}%`
                  : "—",
              color: "var(--foreground)",
            },
          ].map((item, idx) => (
            <Panel key={idx} padding="sm">
              <div className="text-2xs text-[var(--muted)]">{item.label}</div>
              <div
                className="text-sm font-semibold tabular-nums mt-1"
                style={{ color: item.color }}
              >
                {item.value}
              </div>
            </Panel>
          ))}
        </div>
      )}

      {/* Price Chart */}
      {chartData.length > 0 && (
        <Panel>
          <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
            价格走势 (最近 {chartData.length} 个交易日)
          </h3>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart
              data={chartData}
              margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
              <XAxis
                dataKey="date"
                tick={{ fill: "#888888", fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: "#E5E5E5" }}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={["auto", "auto"]}
                tick={{ fill: "#888888", fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: "#E5E5E5" }}
                tickFormatter={(v: number) => v.toFixed(2)}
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
                  value?.toFixed(2),
                  "收盘价",
                ]}
              />
              <Line
                type="monotone"
                dataKey="close"
                stroke="#2563B0"
                strokeWidth={1.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      )}

      {/* No data */}
      {!latestQuote && quotes.length === 0 && (
        <Panel>
          <div className="text-center py-12 text-sm text-[var(--muted)]">
            暂无行情数据，请先同步该股票的历史数据。
          </div>
        </Panel>
      )}
    </div>
  );
}
