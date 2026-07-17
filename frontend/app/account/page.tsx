"use client";

import { useEffect, useState, useCallback } from "react";
import { getAccount, getAccountRisk, getPositions } from "@/lib/api";
import { formatCurrency, formatPercent } from "@/lib/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { StatusBadge } from "@/components/common/StatusBadge";
import { StatCard } from "@/components/ui/StatCard";
import { ProfitLossText } from "@/components/ui/ProfitLossText";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import type { AccountOverview, PositionItem, RiskAlert } from "@/types";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts";
import { Wallet, BarChart3, TrendingUp, TrendingDown, AlertTriangle, PieChart as PieChartIcon, Shield, Activity } from "lucide-react";

const PIE_COLORS = ["#2563B0", "#16A34A", "#D97706", "#7C3AED", "#DC2626", "#0891B2", "#EA580C", "#4F46E5"];

export default function AccountPage() {
  const [account, setAccount] = useState<AccountOverview | null>(null);
  const [positions, setPositions] = useState<PositionItem[]>([]);
  const [risks, setRisks] = useState<RiskAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [acct, pos, r] = await Promise.all([
        getAccount().catch(() => null),
        getPositions().catch(() => []),
        getAccountRisk().catch(() => []),
      ]);
      setAccount(acct as AccountOverview | null);
      setPositions(pos as PositionItem[]);
      setRisks(r as RiskAlert[]);
    } catch (e: any) { setError(e.message || "加载账户数据失败"); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) return <LoadingState text="加载账户数据..." />;
  if (error && !account) return <ErrorState message={error} onRetry={fetchData} />;
  if (!account) return <EmptyState title="暂无账户数据" message="请先初始化系统并开始训练。" />;

  const sectorData = buildSectorData(positions);

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="账户概览"
        description="查看您的账户资产状况、持仓明细与风险提示"
      />

      {/* Stat row 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="总资产" value={formatCurrency(account.total_asset, 0)} icon={<Wallet size={16} />} valueColor="var(--foreground)" />
        <StatCard label="可用现金" value={formatCurrency(account.current_cash, 0)} icon={<Wallet size={16} />} valueColor="var(--positive)" subValue={`现金占比 ${account.cash_ratio.toFixed(1)}%`} />
        <StatCard label="持仓市值" value={formatCurrency(account.holding_value, 0)} icon={<BarChart3 size={16} />} valueColor="var(--foreground)" subValue={`${account.position_count} 只持仓`} />
      </div>

      {/* Stat row 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="浮动盈亏" value={`${account.floating_pnl >= 0 ? "+" : ""}${formatCurrency(account.floating_pnl, 0)}`}
          valueColor={account.floating_pnl >= 0 ? "var(--positive)" : "var(--negative)"}
          subValue={`${account.floating_pnl_percent >= 0 ? "+" : ""}${account.floating_pnl_percent.toFixed(2)}%`} />
        <StatCard label="累计收益率" value={formatPercent(account.cumulative_return)}
          icon={account.cumulative_return >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          valueColor={account.cumulative_return >= 0 ? "var(--positive)" : "var(--negative)"} />
        <StatCard label="最大回撤" value={formatPercent(account.max_drawdown)} icon={<TrendingDown size={16} />} valueColor="var(--warning)" />
      </div>

      {/* Cash ratio bar */}
      <Panel>
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-[var(--foreground)]">
          <Shield size={14} className="text-[var(--positive)]" />资金分布
        </h3>
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[var(--muted)]">现金</span>
              <span className="tabular-nums text-[var(--positive)]">{formatCurrency(account.current_cash, 0)} ({account.cash_ratio.toFixed(1)}%)</span>
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--surface-subtle)]">
              <div className="h-full rounded-full transition-all duration-500 bg-[var(--positive)]" style={{ width: `${Math.min(account.cash_ratio, 100)}%` }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[var(--muted)]">持仓市值</span>
              <span className="tabular-nums text-[var(--warning)]">{formatCurrency(account.holding_value, 0)} ({(100 - account.cash_ratio).toFixed(1)}%)</span>
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--surface-subtle)]">
              <div className="h-full rounded-full transition-all duration-500 bg-[var(--warning)]" style={{ width: `${Math.min(100 - account.cash_ratio, 100)}%` }} />
            </div>
          </div>
        </div>
      </Panel>

      {/* Risk Alerts */}
      {risks.length > 0 && (
        <Panel>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-[var(--foreground)]">
            <AlertTriangle size={14} className="text-[var(--warning)]" />风险预警
          </h3>
          <div className="space-y-2">
            {risks.map((r, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg text-sm"
                style={{
                  backgroundColor: r.level === "high" ? "var(--negative-subtle)" : r.level === "medium" ? "var(--warning-subtle)" : "var(--positive-subtle)"
                }}>
                <Activity size={14} className="mt-0.5 flex-shrink-0"
                  style={{
                    color: r.level === "high" ? "var(--negative)" : r.level === "medium" ? "var(--warning)" : "var(--positive)"
                  }} />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <StatusBadge variant={r.level === "high" ? "negative" : r.level === "medium" ? "warning" : "positive"}>
                      {r.level === "high" ? "高风险" : r.level === "medium" ? "中风险" : "低风险"}
                    </StatusBadge>
                    <p style={{
                      color: r.level === "high" ? "var(--negative)" : r.level === "medium" ? "var(--warning)" : "var(--positive)"
                    }}>{r.message}</p>
                  </div>
                  {r.detail && <p className="text-xs mt-1 text-[var(--muted)]">{r.detail}</p>}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Sector Pie + Positions Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel className="lg:col-span-1">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-[var(--foreground)]">
            <PieChartIcon size={14} className="text-[var(--primary)]" />行业分布
          </h3>
          {sectorData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={sectorData} cx="50%" cy="50%" innerRadius={55} outerRadius={95} paddingAngle={4} dataKey="value">
                  {sectorData.map((_, index) => <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{
                  backgroundColor: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  fontSize: 12,
                  color: "var(--foreground)"
                }}
                  formatter={(value: number) => [formatCurrency(value, 0), "市值"]} />
                <Legend wrapperStyle={{ fontSize: 11, color: "var(--muted)" }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="暂无持仓" message="当前没有持仓数据，无法展示行业分布。" />
          )}
        </Panel>

        <Panel className="lg:col-span-2">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-[var(--foreground)]">
            <BarChart3 size={14} className="text-[var(--warning)]" />持仓明细
          </h3>
          {positions.length === 0 ? (
            <EmptyState title="暂无持仓" message="当前账户没有持仓股票。开始一次训练，进行模拟买卖吧。" />
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table w-full">
                <thead>
                  <tr>
                    <th>代码</th><th>名称</th><th>行业</th><th>数量</th><th>成本</th><th>现价</th>
                    <th>市值</th><th>盈亏</th><th>盈亏%</th><th>可用</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((p) => (
                    <tr key={p.id}>
                      <td className="cell-mono text-xs text-[var(--positive)]">{p.stock_code}</td>
                      <td className="text-xs text-[var(--foreground)]">{p.stock_name || "-"}</td>
                      <td className="text-xs text-[var(--muted)]">{p.industry || "-"}</td>
                      <td className="tabular-nums text-xs text-[var(--foreground)]">{p.quantity}</td>
                      <td className="tabular-nums text-xs text-[var(--muted)]">{p.avg_cost.toFixed(2)}</td>
                      <td className="tabular-nums text-xs text-[var(--foreground)]">{p.current_price.toFixed(2)}</td>
                      <td className="tabular-nums text-xs text-[var(--foreground)]">{formatCurrency(p.market_value, 0)}</td>
                      <td className="tabular-nums text-xs" style={{ color: p.floating_pnl >= 0 ? "var(--positive)" : "var(--negative)" }}>{p.floating_pnl >= 0 ? "+" : ""}{formatCurrency(p.floating_pnl, 0)}</td>
                      <td className="tabular-nums text-xs font-semibold" style={{ color: p.floating_pnl_percent >= 0 ? "var(--positive)" : "var(--negative)" }}>{p.floating_pnl_percent >= 0 ? "+" : ""}{p.floating_pnl_percent.toFixed(2)}%</td>
                      <td className="tabular-nums text-xs text-[var(--muted)]">{p.available_quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      {/* Extra stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Panel className="text-center">
          <p className="text-2xs text-[var(--muted)] uppercase tracking-wider font-medium mb-1">总交易次数</p>
          <p className="text-lg sm:text-xl font-semibold tabular-nums text-[var(--warning)]">{account.total_trades}</p>
        </Panel>
        <Panel className="text-center">
          <p className="text-2xs text-[var(--muted)] uppercase tracking-wider font-medium mb-1">持仓数量</p>
          <p className="text-lg sm:text-xl font-semibold tabular-nums text-[var(--foreground)]">{account.position_count} 只</p>
        </Panel>
        <Panel className="text-center">
          <p className="text-2xs text-[var(--muted)] uppercase tracking-wider font-medium mb-1">浮盈比例</p>
          <p className="text-lg sm:text-xl font-semibold tabular-nums" style={{ color: account.floating_pnl_percent >= 0 ? "var(--positive)" : "var(--negative)" }}>{account.floating_pnl_percent >= 0 ? "+" : ""}{account.floating_pnl_percent.toFixed(2)}%</p>
        </Panel>
      </div>

      <Disclaimer />
    </div>
  );
}

function buildSectorData(positions: PositionItem[]) {
  const sectorMap: Record<string, number> = {};
  for (const p of positions) {
    const key = p.industry || "其他";
    sectorMap[key] = (sectorMap[key] || 0) + p.market_value;
  }
  return Object.entries(sectorMap).map(([name, value]) => ({ name, value }));
}
