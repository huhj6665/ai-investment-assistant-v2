"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import type { StockQuote } from "@/types";

function sampleData<T>(data: T[], maxPoints: number): T[] {
  if (data.length <= maxPoints) return data;
  const step = data.length / maxPoints;
  const result: T[] = [];
  for (let i = 0; i < maxPoints; i++) {
    result.push(data[Math.floor(i * step)]);
  }
  if (result[result.length - 1] !== data[data.length - 1]) {
    result.push(data[data.length - 1]);
  }
  return result;
}

interface ReplayChartProps {
  quotes: StockQuote[];
  currentDate?: string;
  isBlindMode?: boolean;
}

export function ReplayChart({ quotes, currentDate, isBlindMode }: ReplayChartProps) {
  const chartData = useMemo(() => {
    if (!quotes || quotes.length === 0) return [];
    return sampleData(quotes, 120).map((q) => ({
      date: q.trade_date,
      close: q.close,
      open: q.open,
      high: q.high,
      low: q.low,
      volume: q.volume,
    }));
  }, [quotes]);

  if (!chartData || chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 rounded-md text-sm bg-[var(--surface-subtle)] text-[var(--muted)]">
        暂无可见行情数据
      </div>
    );
  }

  const latestClose = chartData[chartData.length - 1]?.close || 0;
  const isUp = chartData.length >= 2 && latestClose >= (chartData[0]?.close || latestClose);

  return (
    <div className="w-full">
      <div className="text-xs mb-2 flex items-center gap-4 text-[var(--muted)]">
        <span>
          可见数据: {quotes.length} 个交易日{quotes.length > 150 ? ` (图表采样 ${chartData.length} 点)` : ""}
        </span>
        {isBlindMode && (
          <span className="badge badge-warning">盲测模式 — 隐藏真实名称</span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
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
            labelStyle={{ color: "#555555" }}
            formatter={(value: number, name: string) => [
              value?.toFixed(2),
              name === "close" ? "收盘价" : name,
            ]}
          />
          {currentDate && (
            <ReferenceLine
              x={currentDate}
              stroke="#D97706"
              strokeDasharray="5 5"
              label={{
                value: "当前",
                position: "top",
                fill: "#D97706",
                fontSize: 10,
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="close"
            stroke={isUp ? "#16A34A" : "#DC2626"}
            strokeWidth={1.5}
            dot={false}
            activeDot={{ r: 3, fill: "#2563B0" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
