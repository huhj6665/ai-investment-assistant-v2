"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Play,
  Square,
  TrendingUp,
  TrendingDown,
  Calendar,
  AlertTriangle,
  BarChart3,
  ArrowLeftRight,
  CheckCircle,
  XCircle,
  Shield,
} from "lucide-react";
import {
  getScenarioState,
  nextDay,
  finishScenario,
  buyStock,
  sellStock,
  getAccountRisk,
} from "@/lib/api";
import { formatCurrency, formatPercent, formatVolume } from "@/lib/utils";
import { ReplayChart } from "@/components/charts/ReplayChart";
import { VolumeChart } from "@/components/charts/VolumeChart";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { Panel } from "@/components/common/Panel";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { TrainingState, RiskAlert } from "@/types";

export default function TrainingPage() {
  const params = useParams();
  const router = useRouter();
  const scenarioId = Number(params.scenarioId);

  const [state, setState] = useState<TrainingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [tradeLoading, setTradeLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"buy" | "sell">("buy");
  const [riskAlerts, setRiskAlerts] = useState<RiskAlert[]>([]);
  const [stockCode, setStockCode] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [expectedTarget, setExpectedTarget] = useState("");
  const [maxLoss, setMaxLoss] = useState("");
  const [plannedDays, setPlannedDays] = useState("");
  const [riskFactors, setRiskFactors] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [quantityError, setQuantityError] = useState(false);
  const [tradeError, setTradeError] = useState<string | null>(null);
  const [tradeSuccess, setTradeSuccess] = useState<string | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const result = await getScenarioState(scenarioId);
      setState(result);
      setError(null);
      if (result.stock_code) setStockCode(result.stock_code);
      try {
        const risks = await getAccountRisk();
        setRiskAlerts(risks || []);
      } catch {
        setRiskAlerts([]);
      }
    } catch (err: any) {
      setError(err?.message || "获取训练状态失败");
    } finally {
      setLoading(false);
    }
  }, [scenarioId]);

  const refreshAccount = useCallback(async () => {
    if (!state) return;
    try {
      const result = await getScenarioState(scenarioId);
      setState((prev) =>
        prev
          ? { ...result, visible_quotes: prev.visible_quotes }
          : result
      );
      try {
        const risks = await getAccountRisk();
        setRiskAlerts(risks || []);
      } catch {
        setRiskAlerts([]);
      }
    } catch {}
  }, [scenarioId, state]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const handleNextDay = useCallback(async () => {
    setActionLoading(true);
    try {
      await nextDay(scenarioId);
      await fetchState();
    } catch (err: any) {
      alert(err?.message || "推进下一天失败");
    } finally {
      setActionLoading(false);
    }
  }, [scenarioId, fetchState]);

  const handleFinish = useCallback(async () => {
    if (!confirm("确定要结束当前训练吗？结束后将生成复盘报告。")) return;
    setActionLoading(true);
    try {
      await finishScenario(scenarioId);
      router.push(`/training/${scenarioId}/result`);
    } catch (err: any) {
      alert(err?.message || "结束训练失败");
      setActionLoading(false);
      await fetchState();
    }
  }, [scenarioId, router, fetchState]);

  const validateTradeForm = useCallback((): boolean => {
    let valid = true;
    setReasonError(false);
    setQuantityError(false);
    setTradeError(null);
    if (!reason.trim()) {
      setReasonError(true);
      valid = false;
    }
    const qty = Number(quantity);
    if (!quantity || isNaN(qty) || qty <= 0) {
      setQuantityError(true);
      valid = false;
    }
    if (!stockCode.trim()) {
      setTradeError("请输入股票代码");
      valid = false;
    }
    return valid;
  }, [reason, quantity, stockCode]);

  const handleTrade = useCallback(async () => {
    if (!validateTradeForm() || !state?.session_id) return;
    setTradeLoading(true);
    setTradeError(null);
    setTradeSuccess(null);
    const tradeData = {
      session_id: state.session_id,
      stock_code: stockCode,
      quantity: Number(quantity),
      reason,
      expected_target: expectedTarget || undefined,
      max_acceptable_loss: maxLoss || undefined,
      planned_holding_days: plannedDays || undefined,
      risk_factors: riskFactors || undefined,
    };
    try {
      if (activeTab === "buy") {
        await buyStock(tradeData);
        setTradeSuccess("买入订单已提交成功！");
      } else {
        await sellStock(tradeData);
        setTradeSuccess("卖出订单已提交成功！");
      }
      setReason("");
      setExpectedTarget("");
      setMaxLoss("");
      setPlannedDays("");
      setRiskFactors("");
      setQuantity("");
      await refreshAccount();
    } catch (err: any) {
      setTradeError(err?.message || "交易失败，请检查参数后重试");
    } finally {
      setTradeLoading(false);
    }
  }, [
    validateTradeForm,
    state,
    stockCode,
    quantity,
    reason,
    expectedTarget,
    maxLoss,
    plannedDays,
    riskFactors,
    activeTab,
    refreshAccount,
  ]);

  const latestQuote = useMemo(() => {
    const q = state?.visible_quotes || [];
    return q.length > 0 ? q[q.length - 1] : null;
  }, [state?.visible_quotes]);

  const currentPrice = latestQuote?.close ?? 0;
  const priceChangePercent = latestQuote?.change_percent ?? 0;

  const recent5Return = useMemo(() => {
    const quotes = state?.visible_quotes || [];
    if (quotes.length < 5) return null;
    const start = quotes[quotes.length - 5]?.close;
    const end = quotes[quotes.length - 1]?.close;
    if (!start || !end) return null;
    return ((end - start) / start) * 100;
  }, [state?.visible_quotes]);

  const recent20Return = useMemo(() => {
    const quotes = state?.visible_quotes || [];
    if (quotes.length < 20) return null;
    const start = quotes[quotes.length - 20]?.close;
    const end = quotes[quotes.length - 1]?.close;
    if (!start || !end) return null;
    return ((end - start) / start) * 100;
  }, [state?.visible_quotes]);

  const estimatedAmount = currentPrice * Number(quantity || 0);
  const estimatedFee = Math.max(estimatedAmount * 0.0003, 5);
  const estimatedTotal =
    activeTab === "sell"
      ? estimatedAmount - estimatedFee - estimatedAmount * 0.001
      : estimatedAmount + estimatedFee;

  const marketStatus = useMemo(() => {
    if (!latestQuote) return { label: "无数据", color: "var(--muted)" };
    const chg = latestQuote.change_percent ?? 0;
    if (chg > 2) return { label: "强势上涨", color: "var(--positive)" };
    if (chg > 0) return { label: "小幅上涨", color: "var(--positive)" };
    if (chg > -2) return { label: "小幅下跌", color: "var(--negative)" };
    return { label: "明显下跌", color: "var(--negative)" };
  }, [latestQuote]);

  if (loading) return <LoadingState text="加载训练状态中..." />;
  if (error && !state)
    return (
      <ErrorState title="加载失败" message={error} onRetry={fetchState} />
    );

  if (!state || state.status === "pending") {
    return (
      <div className="space-y-4 pb-8">
        <EmptyState
          title="暂无活跃训练"
          message="请从场景库中选择一个场景开始训练。"
          action={
            <Link href="/scenarios" className="btn btn-primary btn-sm">
              前往场景库
            </Link>
          }
        />
        <Disclaimer />
      </div>
    );
  }

  if (state.status !== "active") {
    return (
      <div className="space-y-6 pb-8">
        <Panel>
          <div className="text-center py-8">
            <CheckCircle
              size={40}
              className="text-[var(--positive)] mx-auto mb-3"
            />
            <h2 className="text-lg font-semibold text-[var(--foreground)] mb-2">
              训练已结束
            </h2>
            <p className="text-sm text-[var(--muted)] mb-4">
              {state.scenario_name} — 共 {state.total_days} 个交易日
            </p>
            <Link
              href={`/training/${scenarioId}/result`}
              className="btn btn-primary"
            >
              查看复盘结果
            </Link>
          </div>
        </Panel>
        <Disclaimer />
      </div>
    );
  }

  const positions = state.positions || [];
  const recentTrades = state.recent_trades || [];
  const visibleQuotes = state.visible_quotes || [];

  const posColor = (v: number) =>
    v >= 0 ? "var(--positive)" : "var(--negative)";

  return (
    <div className="space-y-4 pb-8">
      {/* Top Status Bar */}
      <div className="sticky top-0 z-40 px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs border border-[var(--border)] rounded-md bg-white shadow-sm">
        <div className="flex items-center gap-2">
          <Play size={13} className="text-[var(--primary)]" />
          <span className="font-semibold text-[var(--foreground)]">
            {state.scenario_name}
          </span>
          {state.is_blind_mode && (
            <StatusBadge variant="warning">盲测</StatusBadge>
          )}
        </div>
        <span className="text-[var(--muted)]">
          <Calendar size={11} className="inline mr-1" />
          {state.current_date}
        </span>
        <span className="text-[var(--foreground)]">
          <span className="text-[var(--muted)]">进度:</span>{" "}
          {state.current_day_index}/{state.total_days} 交易日
        </span>
        <span className="text-[var(--foreground)]">
          <span className="text-[var(--muted)]">总资产:</span>{" "}
          {formatCurrency(state.total_asset, 0)}
        </span>
        <span>
          <span className="text-[var(--muted)]">收益率:</span>{" "}
          <span
            className="tabular-nums font-semibold"
            style={{ color: posColor(state.profit_loss_percent) }}
          >
            {formatPercent(state.profit_loss_percent)}
          </span>
        </span>
        <span className="text-[var(--warning)]">
          <span className="text-[var(--muted)]">最大回撤:</span>{" "}
          {state.max_drawdown.toFixed(2)}%
        </span>
        <span className="text-[var(--primary)]">
          <span className="text-[var(--muted)]">可用:</span>{" "}
          {formatCurrency(state.current_cash, 0)}
        </span>
        <div className="flex-1" />
        <button
          onClick={handleNextDay}
          disabled={
            actionLoading || state.current_day_index >= state.total_days
          }
          className="btn btn-primary btn-sm"
        >
          {actionLoading ? "处理中..." : "下一交易日"}
        </button>
        <button
          onClick={handleFinish}
          disabled={actionLoading}
          className="btn btn-danger btn-sm"
        >
          <Square size={11} /> 结束训练
        </button>
      </div>

      {/* Main: Left + Right */}
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Left */}
        <div className="flex-1 lg:w-[65%] space-y-4 min-w-0">
          <Panel>
            <ReplayChart
              quotes={visibleQuotes}
              currentDate={state.current_date}
              isBlindMode={state.is_blind_mode}
            />
          </Panel>
          <Panel>
            <VolumeChart quotes={visibleQuotes} />
          </Panel>
          {latestQuote && (
            <Panel>
              <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3 flex items-center gap-2">
                <BarChart3 size={14} className="text-[var(--primary)]" />
                当前行情数据 — {latestQuote.trade_date}
                {state.is_blind_mode && (
                  <StatusBadge variant="warning">盲测模式</StatusBadge>
                )}
              </h3>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: "开盘", value: latestQuote.open, color: "var(--foreground)" },
                  { label: "最高", value: latestQuote.high, color: "var(--positive)" },
                  { label: "最低", value: latestQuote.low, color: "var(--negative)" },
                  { label: "收盘", value: latestQuote.close, color: "var(--foreground)" },
                  {
                    label: "涨跌幅",
                    value:
                      latestQuote.change_percent != null
                        ? `${latestQuote.change_percent >= 0 ? "+" : ""}${latestQuote.change_percent.toFixed(2)}%`
                        : "-",
                    color: posColor(latestQuote.change_percent ?? 0),
                  },
                  {
                    label: "成交量",
                    value: latestQuote.volume ? formatVolume(latestQuote.volume) : "-",
                    color: "var(--foreground)",
                  },
                  {
                    label: "成交额",
                    value: latestQuote.amount ? formatVolume(latestQuote.amount) : "-",
                    color: "var(--foreground)",
                  },
                  {
                    label: "换手率",
                    value:
                      latestQuote.turnover_rate != null
                        ? `${latestQuote.turnover_rate.toFixed(2)}%`
                        : "-",
                    color: "var(--foreground)",
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-md p-2.5 text-center bg-[var(--surface-subtle)]"
                  >
                    <div className="text-2xs text-[var(--muted)]">
                      {item.label}
                    </div>
                    <div
                      className="tabular-nums text-sm mt-0.5 font-medium"
                      style={{ color: item.color }}
                    >
                      {typeof item.value === "number"
                        ? item.value.toFixed(2)
                        : item.value}
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {[
                  {
                    label: "近5日涨跌幅",
                    value:
                      recent5Return != null
                        ? `${recent5Return >= 0 ? "+" : ""}${recent5Return.toFixed(2)}%`
                        : "数据不足",
                    color:
                      recent5Return != null
                        ? posColor(recent5Return)
                        : "var(--muted)",
                  },
                  {
                    label: "近20日涨跌幅",
                    value:
                      recent20Return != null
                        ? `${recent20Return >= 0 ? "+" : ""}${recent20Return.toFixed(2)}%`
                        : "数据不足",
                    color:
                      recent20Return != null
                        ? posColor(recent20Return)
                        : "var(--muted)",
                  },
                  {
                    label: "市场状态",
                    value: marketStatus.label,
                    color: marketStatus.color,
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-md p-2.5 text-center bg-[var(--surface-subtle)]"
                  >
                    <div className="text-2xs text-[var(--muted)]">
                      {item.label}
                    </div>
                    <div
                      className="text-sm mt-0.5 font-semibold"
                      style={{ color: item.color }}
                    >
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>

        {/* Right: 35% */}
        <div className="lg:w-[35%] space-y-4">
          <Panel>
            <div className="flex border-b border-[var(--border-light)] mb-3">
              <button
                onClick={() => {
                  setActiveTab("buy");
                  setTradeError(null);
                  setTradeSuccess(null);
                }}
                className="flex-1 py-2 text-sm font-medium text-center transition-colors"
                style={{
                  color:
                    activeTab === "buy"
                      ? "var(--positive)"
                      : "var(--muted)",
                  borderBottom:
                    activeTab === "buy"
                      ? "2px solid var(--positive)"
                      : "2px solid transparent",
                }}
              >
                <TrendingUp size={14} className="inline mr-1" /> 买入
              </button>
              <button
                onClick={() => {
                  setActiveTab("sell");
                  setTradeError(null);
                  setTradeSuccess(null);
                }}
                className="flex-1 py-2 text-sm font-medium text-center transition-colors"
                style={{
                  color:
                    activeTab === "sell"
                      ? "var(--negative)"
                      : "var(--muted)",
                  borderBottom:
                    activeTab === "sell"
                      ? "2px solid var(--negative)"
                      : "2px solid transparent",
                }}
              >
                <TrendingDown size={14} className="inline mr-1" /> 卖出
              </button>
            </div>

            <div className="mb-3">
              <label className="text-xs mb-1 block text-[var(--muted)]">
                股票代码
              </label>
              <input
                type="text"
                value={stockCode}
                onChange={(e) => setStockCode(e.target.value)}
                readOnly={!!state.stock_code}
                className="input"
                placeholder="如 600519"
              />
            </div>

            <div className="flex gap-3 mb-3">
              <div className="flex-1">
                <label className="text-xs mb-1 block text-[var(--muted)]">
                  当前价格
                </label>
                <div
                  className="input flex items-center tabular-nums"
                  style={{ color: posColor(priceChangePercent) }}
                >
                  {currentPrice > 0 ? currentPrice.toFixed(2) : "—"}
                  {priceChangePercent !== 0 && (
                    <span className="ml-2 text-xs">
                      {priceChangePercent >= 0 ? "+" : ""}
                      {priceChangePercent.toFixed(2)}%
                    </span>
                  )}
                </div>
              </div>
              <div className="flex-1">
                <label className="text-xs mb-1 block text-[var(--muted)]">
                  可用现金
                </label>
                <div className="input tabular-nums text-[var(--positive)]">
                  {formatCurrency(state.current_cash, 0)}
                </div>
              </div>
            </div>

            {positions.length > 0 && (
              <div className="mb-3">
                <label className="text-xs mb-1 block text-[var(--muted)]">
                  当前持仓
                </label>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {positions.map((pos) => (
                    <div
                      key={pos.stock_code}
                      className="flex items-center justify-between rounded px-2 py-1.5 text-xs bg-[var(--surface-subtle)]"
                    >
                      <span className="text-[var(--foreground)]">
                        {pos.stock_code}
                      </span>
                      <span className="text-[var(--muted)]">
                        持仓: {pos.available_quantity}/{pos.quantity}股
                      </span>
                      <span
                        className="tabular-nums"
                        style={{ color: posColor(pos.floating_pnl) }}
                      >
                        {pos.floating_pnl >= 0 ? "+" : ""}
                        {pos.floating_pnl.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mb-3">
              <label className="text-xs mb-1 block text-[var(--muted)]">
                数量 (股，须为100的整数倍)
              </label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  setQuantityError(false);
                }}
                className="input"
                placeholder="如 100, 200, 500..."
                step={100}
                min={100}
                style={{
                  borderColor: quantityError
                    ? "var(--negative)"
                    : "var(--border)",
                }}
              />
              {quantityError && (
                <div className="text-xs mt-1 text-[var(--negative)]">
                  请输入有效的数量 (100的整数倍)
                </div>
              )}
            </div>

            {quantity && Number(quantity) > 0 && currentPrice > 0 && (
              <div className="rounded-md p-3 mb-3 space-y-1 text-xs bg-[var(--surface-subtle)]">
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">预估金额</span>
                  <span className="tabular-nums text-[var(--foreground)]">
                    {formatCurrency(estimatedAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">
                    预估手续费 (0.03%, 最低5元)
                  </span>
                  <span className="tabular-nums text-[var(--muted)]">
                    {formatCurrency(estimatedFee)}
                  </span>
                </div>
                {activeTab === "sell" && (
                  <div className="flex justify-between">
                    <span className="text-[var(--muted)]">印花税 (0.1%)</span>
                    <span className="tabular-nums text-[var(--muted)]">
                      {formatCurrency(estimatedAmount * 0.001)}
                    </span>
                  </div>
                )}
                <div
                  className="flex justify-between pt-1 font-semibold"
                  style={{ borderTop: "1px solid var(--border)" }}
                >
                  <span className="text-[var(--foreground-secondary)]">
                    合计
                  </span>
                  <span className="tabular-nums text-[var(--foreground)]">
                    {formatCurrency(estimatedTotal)}
                  </span>
                </div>
              </div>
            )}

            <div className="mb-3">
              <label className="text-xs mb-1 block text-[var(--muted)]">
                交易理由 <span className="text-[var(--negative)]">*</span>
              </label>
              <textarea
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setReasonError(false);
                }}
                className="input resize-none"
                rows={3}
                placeholder={
                  activeTab === "buy" ? "请说明买入理由..." : "请说明卖出理由..."
                }
                style={{
                  borderColor: reasonError
                    ? "var(--negative)"
                    : "var(--border)",
                }}
              />
              {reasonError && (
                <div className="text-xs mt-1 text-[var(--negative)]">
                  交易理由不能为空，请填写投资逻辑
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs mb-1 block text-[var(--muted)]">
                  预期目标价
                </label>
                <input
                  type="text"
                  value={expectedTarget}
                  onChange={(e) => setExpectedTarget(e.target.value)}
                  className="input"
                  placeholder="如 55.00"
                />
              </div>
              <div>
                <label className="text-xs mb-1 block text-[var(--muted)]">
                  最大可接受亏损
                </label>
                <input
                  type="text"
                  value={maxLoss}
                  onChange={(e) => setMaxLoss(e.target.value)}
                  className="input"
                  placeholder="如 -5%"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="text-xs mb-1 block text-[var(--muted)]">
                  计划持仓天数
                </label>
                <input
                  type="text"
                  value={plannedDays}
                  onChange={(e) => setPlannedDays(e.target.value)}
                  className="input"
                  placeholder="如 5-10"
                />
              </div>
              <div>
                <label className="text-xs mb-1 block text-[var(--muted)]">
                  风险因素
                </label>
                <input
                  type="text"
                  value={riskFactors}
                  onChange={(e) => setRiskFactors(e.target.value)}
                  className="input"
                  placeholder="如：大盘下行风险"
                />
              </div>
            </div>

            {tradeError && (
              <div className="flex items-center gap-2 p-2 rounded text-xs mb-3 bg-[var(--negative-subtle)] text-[var(--negative)]">
                <XCircle size={14} /> {tradeError}
              </div>
            )}
            {tradeSuccess && (
              <div className="flex items-center gap-2 p-2 rounded text-xs mb-3 bg-[var(--positive-subtle)] text-[var(--positive)]">
                <CheckCircle size={14} /> {tradeSuccess}
              </div>
            )}

            <button
              onClick={handleTrade}
              disabled={tradeLoading}
              className="btn btn-primary w-full"
            >
              {tradeLoading
                ? "处理中..."
                : activeTab === "buy"
                ? "确认买入"
                : "确认卖出"}
            </button>
          </Panel>

          {/* Account Summary */}
          <Panel>
            <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">
              账户概况
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">初始资金</span>
                <span className="tabular-nums text-[var(--foreground)]">
                  {formatCurrency(state.initial_cash, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">总资产</span>
                <span className="tabular-nums text-[var(--foreground)]">
                  {formatCurrency(state.total_asset, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">持仓市值</span>
                <span className="tabular-nums text-[var(--foreground)]">
                  {formatCurrency(state.holding_value, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">盈亏</span>
                <span
                  className="tabular-nums font-semibold"
                  style={{ color: posColor(state.profit_loss) }}
                >
                  {state.profit_loss >= 0 ? "+" : ""}
                  {formatCurrency(state.profit_loss)}
                </span>
              </div>
            </div>
          </Panel>

          {/* Risk Alerts */}
          {riskAlerts.length > 0 && (
            <Panel>
              <div className="flex items-center gap-2 mb-3">
                <Shield size={14} className="text-[var(--warning)]" />
                <h3 className="text-sm font-semibold text-[var(--foreground)]">
                  风险提示
                </h3>
              </div>
              <div className="space-y-2">
                {riskAlerts.map((alert, idx) => {
                  const bg =
                    alert.level === "high"
                      ? "var(--negative-subtle)"
                      : alert.level === "medium"
                      ? "var(--warning-subtle)"
                      : "var(--surface-subtle)";
                  const color =
                    alert.level === "high"
                      ? "var(--negative)"
                      : alert.level === "medium"
                      ? "var(--warning)"
                      : "var(--muted)";
                  return (
                    <div
                      key={idx}
                      className="flex items-start gap-2 p-2 rounded text-xs"
                      style={{ background: bg, color }}
                    >
                      <AlertTriangle
                        size={12}
                        className="flex-shrink-0 mt-0.5"
                      />
                      <div>
                        <div>{alert.message}</div>
                        {alert.detail && (
                          <div
                            className="text-[var(--muted)]"
                            style={{ marginTop: 2 }}
                          >
                            {alert.detail}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Panel>
          )}
        </div>
      </div>

      {/* Recent Trades */}
      <Panel>
        <div className="flex items-center gap-2 mb-3">
          <ArrowLeftRight size={14} className="text-[var(--muted)]" />
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            最近交易记录
          </h3>
        </div>
        {recentTrades.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>代码</th>
                  <th>名称</th>
                  <th>类型</th>
                  <th>价格</th>
                  <th>数量</th>
                  <th>金额</th>
                  <th>手续费</th>
                </tr>
              </thead>
              <tbody>
                {recentTrades.slice(0, 10).map((trade) => (
                  <tr key={trade.id}>
                    <td className="cell-mono text-[var(--muted)]">
                      {trade.trade_date}
                    </td>
                    <td className="cell-mono">{trade.stock_code}</td>
                    <td>{trade.stock_name || "-"}</td>
                    <td>
                      <span
                        className={`badge ${
                          trade.trade_type === "buy"
                            ? "badge-positive"
                            : "badge-negative"
                        }`}
                      >
                        {trade.trade_type === "buy" ? "买入" : "卖出"}
                      </span>
                    </td>
                    <td className="cell-mono cell-right">
                      {trade.price.toFixed(2)}
                    </td>
                    <td className="cell-mono cell-right">{trade.quantity}</td>
                    <td className="cell-mono cell-right">
                      {formatCurrency(trade.amount)}
                    </td>
                    <td className="cell-mono cell-right text-[var(--muted)]">
                      {formatCurrency(trade.fee)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="暂无交易记录"
            message="开始模拟买卖后，交易记录将显示在此处。"
          />
        )}
      </Panel>
      <Disclaimer />
    </div>
  );
}
