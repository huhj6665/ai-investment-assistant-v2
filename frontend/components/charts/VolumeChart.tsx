"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { StockQuote } from "@/types";
import { formatVolume } from "@/lib/utils";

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

interface VolumeChartProps {
  quotes: StockQuote[];
}

export function VolumeChart({ quotes }: VolumeChartProps) {
  const data = useMemo(() => {
    if (!quotes || quotes.length === 0) return [];
    return sampleData(quotes, 120).map((q) => ({
      date: q.trade_date,
      volume: q.volume || 0,
      change: q.change_percent || 0,
    }));
  }, [quotes]);

  if (data.length === 0) return null;

  return (
    <div className="w-full">
      <div className="text-xs mb-2 text-[var(--muted)]">成交量</div>
      <ResponsiveContainer width="100%" height={120}>
        <BarChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
          <XAxis
            dataKey="date"
            tick={{ fill: "#888888", fontSize: 9 }}
            tickLine={false}
            axisLine={{ stroke: "#E5E5E5" }}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fill: "#888888", fontSize: 9 }}
            tickLine={false}
            axisLine={{ stroke: "#E5E5E5" }}
            tickFormatter={(v: number) => formatVolume(v)}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E5E5E5",
              borderRadius: 8,
              fontSize: 12,
              color: "#1A1A1A",
            }}
            formatter={(value: number) => [formatVolume(value), "成交量"]}
          />
          <Bar
            dataKey="volume"
            fill="#E5E5E5"
            radius={[1, 1, 0, 0]}
            shape={(props: any) => {
              const { x, y, width, height, payload } = props;
              const fill = payload.change >= 0 ? "rgba(22,163,74,0.2)" : "rgba(220,38,38,0.2)";
              return <rect x={x} y={y} width={width} height={height} fill={fill} rx={1} />;
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
