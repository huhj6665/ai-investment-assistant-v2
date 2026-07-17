"use client";

import {
  ResponsiveContainer, LineChart, Line, AreaChart, Area,
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";

const COLORS = ["#10B981", "#3B82F6", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#06B6D4", "#D97706"];

interface EquityCurveChartProps {
  data: Array<{ date: string; total_asset?: number; cumulative_return?: number }>;
}

export function EquityCurveChart({ data }: EquityCurveChartProps) {
  if (!data || data.length === 0) return <EmptyChart text="暂无资产曲线数据" />;
  return (
    <div>
      <div className="text-xs mb-2" style={{ color: "#6B7280" }}>资产曲线</div>
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" />
          <XAxis dataKey="date" tick={{ fill: "#6B7280", fontSize: 9 }} tickLine={false} axisLine={{ stroke: "#374151" }} interval="preserveStartEnd" />
          <YAxis tick={{ fill: "#6B7280", fontSize: 9 }} tickLine={false} axisLine={{ stroke: "#374151" }} tickFormatter={(v: number) => v.toLocaleString()} />
          <Tooltip contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: 8, fontSize: 12, color: "#F9FAFB" }} />
          <Line type="monotone" dataKey="total_asset" stroke="#10B981" strokeWidth={2} dot={false} name="总资产" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

interface DrawdownChartProps {
  data: Array<{ date: string; drawdown?: number }>;
}

export function DrawdownChart({ data }: DrawdownChartProps) {
  if (!data || data.length === 0) return <EmptyChart text="暂无回撤数据" />;
  return (
    <div>
      <div className="text-xs mb-2" style={{ color: "#6B7280" }}>回撤曲线</div>
      <ResponsiveContainer width="100%" height={250}>
        <AreaChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" />
          <XAxis dataKey="date" tick={{ fill: "#6B7280", fontSize: 9 }} tickLine={false} axisLine={{ stroke: "#374151" }} interval="preserveStartEnd" />
          <YAxis tick={{ fill: "#6B7280", fontSize: 9 }} tickLine={false} axisLine={{ stroke: "#374151" }} tickFormatter={(v: number) => `${v}%`} domain={["auto", 0]} />
          <Tooltip contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: 8, fontSize: 12, color: "#F9FAFB" }} />
          <Area type="monotone" dataKey="drawdown" stroke="#EF4444" fill="#EF444420" name="回撤" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

interface PnLDistributionChartProps {
  data: number[];
}

export function PnLDistributionChart({ data }: PnLDistributionChartProps) {
  if (!data || data.length === 0) return <EmptyChart text="暂无盈亏分布数据" />;
  const bins = [0, 0, 0, 0, 0]; // < -5%, -5~-2%, -2~0, 0~2%, 2~5%, >5%
  const labels = ["< -5%", "-5%~-2%", "-2%~0", "0~2%", "2%~5%", "> 5%"];
  const binnedData = [0, 0, 0, 0, 0, 0];
  for (const v of data) {
    if (v < -5) binnedData[0]++;
    else if (v < -2) binnedData[1]++;
    else if (v < 0) binnedData[2]++;
    else if (v < 2) binnedData[3]++;
    else if (v < 5) binnedData[4]++;
    else binnedData[5]++;
  }
  const chartData = labels.map((label, i) => ({ label, count: binnedData[i] }));

  return (
    <div>
      <div className="text-xs mb-2" style={{ color: "#6B7280" }}>盈亏分布</div>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" />
          <XAxis dataKey="label" tick={{ fill: "#6B7280", fontSize: 9 }} tickLine={false} axisLine={{ stroke: "#374151" }} />
          <YAxis tick={{ fill: "#6B7280", fontSize: 9 }} tickLine={false} axisLine={{ stroke: "#374151" }} />
          <Tooltip contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: 8, fontSize: 12, color: "#F9FAFB" }} />
          <Bar dataKey="count" radius={[3, 3, 0, 0]}>
            {chartData.map((_, i) => (
              <Cell key={i} fill={i < 3 ? "#EF444480" : "#22C55E80"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

interface SectorPieChartProps {
  data: Record<string, number>;
}

export function SectorPieChart({ data }: SectorPieChartProps) {
  if (!data || Object.keys(data).length === 0) return <EmptyChart text="暂无行业分布数据" />;
  const chartData = Object.entries(data).map(([name, value]) => ({ name, value }));

  return (
    <div>
      <div className="text-xs mb-2" style={{ color: "#6B7280" }}>行业分布</div>
      <ResponsiveContainer width="100%" height={250}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={90}
            paddingAngle={3}
            dataKey="value"
          >
            {chartData.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={{ backgroundColor: "#1F2937", border: "1px solid #374151", borderRadius: 8, fontSize: 12, color: "#F9FAFB" }} formatter={(v: number) => v.toLocaleString()} />
          <Legend wrapperStyle={{ fontSize: 10, color: "#9CA3AF" }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function EmptyChart({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center h-48 rounded-lg text-xs" style={{ backgroundColor: "#111827", color: "#6B7280" }}>
      {text}
    </div>
  );
}
