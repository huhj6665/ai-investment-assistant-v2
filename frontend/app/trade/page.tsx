"use client";

import { useEffect, useState, useCallback } from "react";
import { getStocks, getAccount, getTrades, buyStock, sellStock, getVisibleQuotes } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import type { StockInfo, StockQuote, TradeRecord } from "@/types";
import { Search, TrendingUp, TrendingDown, X, Calculator, AlertTriangle, FileText, Calendar } from "lucide-react";

const FEE_RATE = 0.0003;
const MIN_FEE = 5;
const STAMP_TAX_RATE = 0.001;

export default function TradePage() {
  const [stocks, setStocks] = useState<StockInfo[]>([]);
  const [accountCash, setAccountCash] = useState<number>(0);
  const [sessionId, setSessionId] = useState<number>(0);
  const [trades, setTrades] = useState<TradeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedStock, setSelectedStock] = useState<StockInfo | null>(null);
  const [currentQuote, setCurrentQuote] = useState<StockQuote | null>(null);
  const [activeTab, setActiveTab] = useState<"buy" | "sell">("buy");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState(0);
  const [reason, setReason] = useState("");
  const [expectedTarget, setExpectedTarget] = useState("");
  const [maxAcceptableLoss, setMaxAcceptableLoss] = useState("");
  const [plannedHoldingDays, setPlannedHoldingDays] = useState("");
  const [riskFactors, setRiskFactors] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, a, t] = await Promise.all([
        getStocks().catch(() => []),
        getAccount().catch(() => null),
        getTrades().catch(() => []),
      ]);
      setStocks(s as StockInfo[]);
      if (a) {
        setAccountCash(a.current_cash || 0);
        setSessionId(a.session_id || 0);
      }
      setTrades((t as TradeRecord[]).slice(0, 20));
    } catch (e: any) { setError(e.message || "加载数据失败"); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const fetchQuote = async (code: string) => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const result = await getVisibleQuotes(code, today);
      const quotes = result?.quotes || result || [];
      if (Array.isArray(quotes) && quotes.length > 0) setCurrentQuote(quotes[quotes.length - 1]);
      else if (!Array.isArray(quotes) && quotes.close) setCurrentQuote(quotes);
      else setCurrentQuote(null);
    } catch { setCurrentQuote(null); }
  };

  const handleSelectStock = (stock: StockInfo) => {
    setSelectedStock(stock);
    setSearchQuery(`${stock.code} ${stock.name}`);
    setShowDropdown(false);
    fetchQuote(stock.code);
    setError("");
    setSuccessMsg("");
  };

  const filteredStocks = stocks.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || (s.industry || "").toLowerCase().includes(q);
  });

  const currentPrice = currentQuote?.close || price || 0;
  const amount = currentPrice * Number(quantity || 0);
  const fee = Math.max(amount * FEE_RATE, MIN_FEE);
  const stampTax = activeTab === "sell" ? amount * STAMP_TAX_RATE : 0;
  const totalCost = activeTab === "sell" ? amount - fee - stampTax : amount + fee;

  const validateField = (): string | null => {
    const qty = Number(quantity);
    if (!quantity || isNaN(qty) || qty <= 0) return "数量必须大于0";
    if (qty % 100 !== 0) return "数量必须是100的整数倍（A股规则）";
    if (!selectedStock) return "请先选择股票";
    if (!reason.trim()) return "请输入交易理由";
    if (activeTab === "buy" && totalCost > accountCash) return `资金不足，需要 ${formatCurrency(totalCost, 0)}，可用 ${formatCurrency(accountCash, 0)}`;
    return null;
  };

  const handleSubmit = async () => {
    const validationError = validateField();
    if (validationError) { setError(validationError); return; }
    if (!selectedStock) return;
    setSubmitting(true);
    setError("");
    setSuccessMsg("");

    const data = {
      session_id: sessionId,
      stock_code: selectedStock.code,
      quantity: Number(quantity),
      reason: reason.trim(),
      expected_target: expectedTarget.trim() || undefined,
      max_acceptable_loss: maxAcceptableLoss.trim() || undefined,
      planned_holding_days: plannedHoldingDays.trim() || undefined,
      risk_factors: riskFactors.trim() || undefined,
    };

    try {
      if (activeTab === "buy") {
        await buyStock(data);
        setSuccessMsg(`成功买入 ${selectedStock.name}(${selectedStock.code}) ${quantity}股，金额 ${formatCurrency(amount, 0)}`);
      } else {
        await sellStock(data);
        setSuccessMsg(`成功卖出 ${selectedStock.name}(${selectedStock.code}) ${quantity}股，成交金额 ${formatCurrency(amount, 0)}`);
      }
      resetForm();
      fetchData();
    } catch (e: any) { setError(e.message || "交易提交失败"); }
    setSubmitting(false);
  };

  const resetForm = () => { setQuantity(""); setPrice(0); setReason(""); setExpectedTarget(""); setMaxAcceptableLoss(""); setPlannedHoldingDays(""); setRiskFactors(""); };

  if (loading) return <LoadingState text="加载交易数据..." />;

  const quoteChangePercent = currentQuote?.change_percent ?? 0;
  const isPositive = quoteChangePercent >= 0;

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="模拟交易"
        description="搜索股票，输入交易计划，执行模拟买卖操作"
      />

      {/* Cash status */}
      <Panel padding="md">
        <div className="flex flex-wrap gap-6 text-sm">
          <div>
            <span className="text-xs text-[var(--muted)]">可用现金</span>
            <p className="tabular-nums font-semibold text-[var(--positive)]">{formatCurrency(accountCash, 0)}</p>
          </div>
          <div>
            <span className="text-xs text-[var(--muted)]">买入费率</span>
            <p className="tabular-nums text-xs text-[var(--muted)]">{(FEE_RATE * 100).toFixed(2)}% | 最低{formatCurrency(MIN_FEE)}</p>
          </div>
          <div>
            <span className="text-xs text-[var(--muted)]">卖出费率</span>
            <p className="tabular-nums text-xs text-[var(--muted)]">{(FEE_RATE * 100).toFixed(2)}% + 印花税{(STAMP_TAX_RATE * 100).toFixed(1)}%</p>
          </div>
        </div>
      </Panel>

      {/* Error banner */}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-[var(--radius-md)] bg-[var(--negative-subtle)] border border-[var(--negative)]/20">
          <AlertTriangle size={14} className="text-[var(--negative)]" />
          <span className="text-sm text-[var(--negative)]">{error}</span>
          <button onClick={() => setError("")} className="ml-auto text-[var(--muted)] hover:text-[var(--foreground)]"><X size={14} /></button>
        </div>
      )}

      {/* Success banner */}
      {successMsg && (
        <div className="flex items-center gap-2 p-3 rounded-[var(--radius-md)] bg-[var(--positive-subtle)] border border-[var(--positive)]/20">
          <TrendingUp size={14} className="text-[var(--positive)]" />
          <span className="text-sm text-[var(--positive)]">{successMsg}</span>
          <button onClick={() => setSuccessMsg("")} className="ml-auto text-[var(--muted)] hover:text-[var(--foreground)]"><X size={14} /></button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Search + Detail + Recent */}
        <div className="lg:col-span-2 space-y-4">
          {/* Search */}
          <Panel padding="md">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setShowDropdown(true); if (!e.target.value) { setSelectedStock(null); setCurrentQuote(null); } }}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                placeholder="搜索股票代码或名称..."
                className="input pl-10"
              />
              {showDropdown && searchQuery.trim() && !selectedStock && filteredStocks.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border z-20 max-h-64 overflow-y-auto bg-[var(--surface)] border-[var(--border)] shadow-lg">
                  {filteredStocks.slice(0, 20).map((s) => (
                    <button
                      key={s.code}
                      type="button"
                      className="w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center justify-between text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                      onClick={() => handleSelectStock(s)}
                    >
                      <span>
                        <span className="tabular-nums font-medium text-[var(--primary)]">{s.code}</span>
                        <span className="ml-2">{s.name}</span>
                      </span>
                      {s.industry && <span className="text-xs text-[var(--muted)]">{s.industry}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Panel>

          {/* Selected stock detail */}
          {selectedStock && (
            <Panel padding="md">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums text-lg font-bold text-[var(--primary)]">{selectedStock.code}</span>
                    <span className="text-[var(--foreground)]">{selectedStock.name}</span>
                  </div>
                  {selectedStock.industry && (
                    <div className="text-xs text-[var(--muted)]">
                      {selectedStock.industry} | {selectedStock.market || "A股"}{selectedStock.list_date ? ` | 上市 ${selectedStock.list_date}` : ""}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => { setSelectedStock(null); setSearchQuery(""); setCurrentQuote(null); resetForm(); }}
                  className="text-xs px-2 py-1 rounded text-[var(--negative)] bg-[var(--negative-subtle)] hover:bg-[var(--negative-subtle)]/70"
                >
                  清除选择
                </button>
              </div>
              {currentQuote ? (
                <div className="grid grid-cols-4 gap-3">
                  {[
                    { label: "当前价", value: currentPrice.toFixed(2), positive: isPositive },
                    { label: "涨跌幅", value: `${quoteChangePercent >= 0 ? "+" : ""}${quoteChangePercent.toFixed(2)}%`, positive: isPositive },
                    { label: "最高", value: currentQuote.high?.toFixed(2) || "-", positive: true },
                    { label: "最低", value: currentQuote.low?.toFixed(2) || "-", positive: false },
                  ].map((item, idx) => (
                    <div key={idx} className="rounded-lg p-3 text-center bg-[var(--surface-subtle)]">
                      <div className="text-xs text-[var(--muted)]">{item.label}</div>
                      <div
                        className="tabular-nums text-lg font-bold mt-1"
                        style={{ color: item.positive ? 'var(--positive)' : 'var(--negative)' }}
                      >
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-center py-4 text-[var(--muted)]">暂无该股票的实时行情数据</div>
              )}
            </Panel>
          )}

          {/* Recent Trades */}
          <Panel padding="md">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-[var(--foreground)]">
              <FileText size={14} className="text-[var(--warning)]" />最近交易
            </h3>
            {trades.length === 0 ? (
              <EmptyState title="暂无交易记录" message="完成模拟买卖后，交易记录将在这里显示。" />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table w-full">
                  <thead>
                    <tr>
                      <th>日期</th>
                      <th>类型</th>
                      <th>代码</th>
                      <th>价格</th>
                      <th>数量</th>
                      <th>金额</th>
                      <th>费用</th>
                      <th>理由</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((t) => (
                      <tr key={t.id}>
                        <td className="tabular-nums text-xs text-[var(--muted)]">{t.trade_date}</td>
                        <td>
                          <span className={`badge ${t.trade_type === "buy" ? "badge-positive" : "badge-negative"}`}>
                            {t.trade_type === "buy" ? "买入" : "卖出"}
                          </span>
                        </td>
                        <td className="tabular-nums text-xs">{t.stock_code}</td>
                        <td className="tabular-nums text-xs">{t.price.toFixed(2)}</td>
                        <td className="tabular-nums text-xs">{t.quantity}</td>
                        <td className="tabular-nums text-xs">{formatCurrency(t.amount, 0)}</td>
                        <td className="tabular-nums text-xs text-[var(--muted)]">{formatCurrency((t.fee || 0) + (t.tax || 0), 2)}</td>
                        <td className="text-xs text-[var(--muted)] max-w-[180px]">
                          {t.reason ? t.reason.slice(0, 30) + (t.reason.length > 30 ? "..." : "") : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        {/* Right: Trade Form */}
        <div className="space-y-4">
          <Panel padding="md">
            {/* Buy/Sell tab toggle */}
            <div className="flex gap-1 mb-4">
              <button
                onClick={() => setActiveTab("buy")}
                className="flex-1 py-2 text-sm font-medium rounded-lg transition-all inline-flex items-center justify-center gap-2"
                style={{
                  backgroundColor: activeTab === "buy" ? 'var(--positive-subtle)' : 'transparent',
                  color: activeTab === "buy" ? 'var(--positive)' : 'var(--muted)',
                  border: activeTab === "buy" ? '1px solid var(--positive)' : '1px solid var(--border)',
                  opacity: activeTab === "buy" ? 1 : 0.6,
                }}
              >
                <TrendingUp size={14} />买入
              </button>
              <button
                onClick={() => setActiveTab("sell")}
                className="flex-1 py-2 text-sm font-medium rounded-lg transition-all inline-flex items-center justify-center gap-2"
                style={{
                  backgroundColor: activeTab === "sell" ? 'var(--negative-subtle)' : 'transparent',
                  color: activeTab === "sell" ? 'var(--negative)' : 'var(--muted)',
                  border: activeTab === "sell" ? '1px solid var(--negative)' : '1px solid var(--border)',
                  opacity: activeTab === "sell" ? 1 : 0.6,
                }}
              >
                <TrendingDown size={14} />卖出
              </button>
            </div>

            {/* Current price display */}
            {selectedStock && currentPrice > 0 && (
              <div className="mb-3">
                <label className="text-xs mb-1 block text-[var(--muted)]">当前价格</label>
                <div
                  className="input tabular-nums flex items-center"
                  style={{ color: isPositive ? 'var(--positive)' : 'var(--negative)' }}
                >
                  {currentPrice.toFixed(2)}
                  {quoteChangePercent !== 0 && (
                    <span className="ml-2 text-xs">
                      ({quoteChangePercent >= 0 ? "+" : ""}{quoteChangePercent.toFixed(2)}%)
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Quantity input */}
            <div className="mb-3">
              <label className="text-xs mb-1 block text-[var(--muted)]">数量 (股，100的整数倍)</label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                step="100"
                min="100"
                placeholder="100"
                className="input"
              />
            </div>

            {/* Fee estimation */}
            <div className="p-3 rounded-lg mb-4 text-xs space-y-1 bg-[var(--surface-subtle)]">
              <p className="font-medium mb-1 text-[var(--foreground)]">
                <Calculator size={12} className="inline mr-1" />费用预估
              </p>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">成交金额</span>
                <span className="tabular-nums text-[var(--foreground)]">{formatCurrency(amount, 2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">佣金 (0.03%)</span>
                <span className="tabular-nums text-[var(--muted)]">{formatCurrency(fee, 2)}</span>
              </div>
              {activeTab === "sell" && (
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">印花税 (0.1%)</span>
                  <span className="tabular-nums text-[var(--muted)]">{formatCurrency(stampTax, 2)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold pt-1 border-t border-[var(--border)]">
                <span className="text-[var(--foreground)]">{activeTab === "buy" ? "需支付" : "到账金额"}</span>
                <span
                  className="tabular-nums"
                  style={{ color: activeTab === "buy" ? 'var(--negative)' : 'var(--positive)' }}
                >
                  {formatCurrency(totalCost, 2)}
                </span>
              </div>
            </div>

            {/* Trade reason */}
            <div className="mb-4">
              <label className="text-xs mb-1 block text-[var(--warning)]">
                交易理由 <span className="text-xs text-[var(--negative)]">*必填</span>
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="请简述本次买卖的原因和依据..."
                className="input resize-none"
              />
            </div>

            {/* Extra fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div>
                <label className="text-xs mb-1 block text-[var(--muted)]">预期目标</label>
                <input type="text" value={expectedTarget} onChange={(e) => setExpectedTarget(e.target.value)} placeholder="如：5%止盈" className="input" />
              </div>
              <div>
                <label className="text-xs mb-1 block text-[var(--muted)]">最大可接受亏损</label>
                <input type="text" value={maxAcceptableLoss} onChange={(e) => setMaxAcceptableLoss(e.target.value)} placeholder="如：3%止损" className="input" />
              </div>
              <div>
                <label className="text-xs mb-1 block text-[var(--muted)]">计划持有天数</label>
                <input type="text" value={plannedHoldingDays} onChange={(e) => setPlannedHoldingDays(e.target.value)} placeholder="如：5-10个交易日" className="input" />
              </div>
              <div>
                <label className="text-xs mb-1 block text-[var(--muted)]">风险因素</label>
                <input type="text" value={riskFactors} onChange={(e) => setRiskFactors(e.target.value)} placeholder="描述关键风险点..." className="input" />
              </div>
            </div>

            {/* Submit button */}
            <button
              onClick={handleSubmit}
              disabled={submitting || !selectedStock || !quantity || !reason.trim()}
              className="w-full py-2.5 rounded-lg font-semibold text-sm transition-all inline-flex items-center justify-center gap-2 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: submitting || !selectedStock || !quantity || !reason.trim()
                  ? 'var(--border-strong)'
                  : activeTab === "buy"
                    ? 'var(--positive)'
                    : 'var(--negative)',
              }}
            >
              {submitting ? "提交中..." : (
                <>
                  {activeTab === "buy" ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  {activeTab === "buy" ? "确认买入" : "确认卖出"} {selectedStock?.name || ""}
                </>
              )}
            </button>
          </Panel>

          {/* System date */}
          <div className="panel p-4 text-center text-xs text-[var(--muted)]">
            <Calendar size={12} className="inline mr-1" />当前系统日期: {new Date().toLocaleDateString("zh-CN")}
          </div>
        </div>
      </div>

      <Disclaimer />
    </div>
  );
}
