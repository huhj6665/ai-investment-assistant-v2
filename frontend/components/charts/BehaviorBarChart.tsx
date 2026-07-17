"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import type { BehaviorDimension } from "@/types";

interface BehaviorBarChartProps {
  dimensions: BehaviorDimension[];
}

const LEVEL_MAP: Record<string, number> = { low: 1, medium: 2, high: 3 };
const LEVEL_COLORS: Record<string, string> = {
  low: "#10B981",
  medium: "#F59E0B",
  high: "#EF4444",
};

export function BehaviorBarChart({ dimensions }: BehaviorBarChartProps) {
  if (!dimensions || dimensions.length === 0) return null;

  const data = dimensions.map((d) => ({
    label: d.label,
    value: LEVEL_MAP[d.level] || 1,
    level: d.level,
    fill: LEVEL_COLORS[d.level] || "#374151",
  }));

  return (
    <div className="w-full">
      <div className="text-xs mb-2" style={{ color: "#6B7280" }}>
        行为维度概览（1=低 2=中 3=高）
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 5, right: 30, left: 80, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 3]}
            tick={{ fill: "#6B7280", fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: "#374151" }}
            ticks={[1, 2, 3]}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={{ fill: "#9CA3AF", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#374151" }}
            width={80}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#1F2937",
              border: "1px solid #374151",
              borderRadius: 8,
              fontSize: 12,
              color: "#F9FAFB",
            }}
            formatter={(value: number) => [
              value === 1 ? "低" : value === 2 ? "中" : "高",
              "等级",
            ]}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
