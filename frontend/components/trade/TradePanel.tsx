"use client";

import { useState } from "react";
import { AlertTriangle, DollarSign, TrendingUp, TrendingDown } from "lucide-react";
import type { PositionItem } from "@/types";
import { formatCurrency, formatNumber } from "@/lib/utils";

interface TradePanelProps {
  sessionId: number;
  stockCode: string;
  stockName?: string;
  currentPrice?: number;
  availableCash?: number;
  positions?: PositionItem[];
  isBlindMode?: boolean;
  onBuy: (data: TradeFormData) => Promise<void>;
  onSell: (data: TradeFormData) => Promise<void>;
}

export interface TradeFormData {
  stock_code: string;
  quantity: number;
  reason: string;
  expected_target?: string;
  max_acceptable_loss?: string;
  planned_holding_days?: string;
  risk_factors?: string;
}

export function TradePanel({
  sessionId,
  stockCode,
  stockName,
  currentPrice = 0,
  availableCash = 0,
  positions = [],
  isBlindMode = false,
  onBuy,
  onSell,
}: TradePanelProps) {
  const [mode, setMode] = useState<"buy" | "sell">("buy");
  const [quantity, setQuantity] = useState(100);
  const [reason, setReason] = useState("");
  const [expectedTarget, setExpectedTarget] = useState("");
  const [maxLoss, setMaxLoss] = useState("");
  const [holdingDays, setHoldingDays] = useState("");
  const [riskFactors, setRiskFactors] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const displayName = isBlindMode
    ? `股票 ${stockCode.slice(-2)}`
    : stockName || stockCode;
  const displayCode = isBlindMode ? `A${stockCode.slice(-2)}` : stockCode;

  const currentPosition = positions.find((p) => p.stock_code === stockCode);
  const buyFeeRate = 0.0003;
  const minFee = 5;
  const estimateAmount = currentPrice * quantity;
  const fee = Math.max(estimateAmount * buyFeeRate, minFee);
  const totalCost = estimateAmount + fee;

  const handleSubmit = async () => {
    setError("");
    setSuccess("");

    if (!reason.trim()) {
      setError("交易理由是必填项，请填写买入/卖出理由");
      return;
    }

    if (quantity <= 0) {
      setError("交易数量必须大于0");
      return;
    }

    if (quantity % 100 !== 0) {
      setError("交易数量必须是100股整数倍");
      return;
    }

    if (mode === "buy" && totalCost > availableCash) {
      setError(`资金不足。需要 ¥${totalCost.toLocaleString()}，可用 ¥${availableCash.toLocaleString()}`);
      return;
    }

    if (mode === "sell") {
      if (!currentPosition || currentPosition.available_quantity < quantity) {
        setError(`可卖数量不足。需要 ${quantity} 股，可卖 ${currentPosition?.available_quantity || 0} 股`);
        return;
      }
    }

    const data: TradeFormData = {
      stock_code: stockCode,
      quantity,
      reason,
      expected_target: expectedTarget || undefined,
      max_acceptable_loss: maxLoss || undefined,
      planned_holding_days: holdingDays || undefined,
      risk_factors: riskFactors || undefined,
    };

    setSubmitting(true);
    try {
      if (mode === "buy") {
        await onBuy(data);
        setSuccess(`成功买入 ${quantity} 股 ${displayName}`);
      } else {
        await onSell(data);
        setSuccess(`成功卖出 ${quantity} 股 ${displayName}`);
      }
      // Clear form
      setQuantity(100);
      setReason("");
      setExpectedTarget("");
      setMaxLoss("");
      setHoldingDays("");
      setRiskFactors("");
    } catch (e: any) {
      setError(e?.message || e?.detail || "交易失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode toggle */}
      <div className="flex rounded-lg overflow-hidden" style={{ backgroundColor: "#111827" }}>
        <button
          onClick={() => setMode("buy")}
          className="flex-1 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-2"
          style={{
            backgroundColor: mode === "buy" ? "#10B981" : "transparent",
            color: mode === "buy" ? "#111827" : "#9CA3AF",
          }}
        >
          <TrendingUp size={14} />
          买入
        </button>
        <button
          onClick={() => setMode("sell")}
          className="flex-1 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-2"
          style={{
            backgroundColor: mode === "sell" ? "#EF4444" : "transparent",
            color: mode === "sell" ? "#F9FAFB" : "#9CA3AF",
          }}
        >
          <TrendingDown size={14} />
          卖出
        </button>
      </div>

      {/* Stock & price info */}
      <div className="arena-card p-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs" style={{ color: "#6B7280" }}>交易标的</div>
            <div className="text-sm font-semibold" style={{ color: "#F9FAFB" }}>
              {displayCode} {displayName}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs" style={{ color: "#6B7280" }}>交易价格</div>
            <div className="text-sm font-bold data-mono" style={{ color: "#F9FAFB" }}>
              ¥{currentPrice.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Available info */}
      <div className="arena-card p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DollarSign size={14} style={{ color: "#10B981" }} />
            <span className="text-xs" style={{ color: "#9CA3AF" }}>可用现金</span>
          </div>
          <span className="text-sm font-bold data-mono" style={{ color: "#F9FAFB" }}>
            ¥{availableCash.toLocaleString("zh-CN", { maximumFractionDigits: 0 })}
          </span>
        </div>
        {currentPosition && (
          <div className="flex items-center justify-between mt-2 pt-2 border-t" style={{ borderColor: "#374151" }}>
            <span className="text-xs" style={{ color: "#9CA3AF" }}>当前持仓</span>
            <span className="text-sm data-mono" style={{ color: "#F9FAFB" }}>
              {currentPosition.quantity} 股 | 可卖 {currentPosition.available_quantity} 股
            </span>
          </div>
        )}
      </div>

      {/* Quantity */}
      <div>
        <label className="text-xs mb-1 block" style={{ color: "#9CA3AF" }}>
          交易数量（100股整数倍）
        </label>
        <input
          type="number"
          step={100}
          min={100}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="input-arena data-mono"
        />
      </div>

      {/* Cost breakdown */}
      <div className="arena-card p-3 space-y-1.5 text-xs data-mono">
        <div className="flex justify-between">
          <span style={{ color: "#6B7280" }}>预计成交金额</span>
          <span style={{ color: "#F9FAFB" }}>¥{estimateAmount.toLocaleString()}</span>
        </div>
        <div className="flex justify-between">
          <span style={{ color: "#6B7280" }}>预计手续费</span>
          <span style={{ color: "#F9FAFB" }}>¥{fee.toFixed(2)}</span>
        </div>
        <div className="flex justify-between pt-1.5 border-t" style={{ borderColor: "#374151" }}>
          <span style={{ color: "#9CA3AF", fontWeight: 600 }}>合计</span>
          <span style={{ color: mode === "buy" ? "#EF4444" : "#22C55E", fontWeight: 600 }}>
            {mode === "buy" ? "-" : "+"}¥{totalCost.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Reason (REQUIRED) */}
      <div>
        <label className="text-xs mb-1 flex items-center gap-1" style={{ color: "#F59E0B" }}>
          <span>*</span> 交易理由（必填）
        </label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="请详细填写交易理由..."
          rows={3}
          className="input-arena resize-none"
          style={!reason.trim() ? { borderColor: "#EF444430" } : {}}
        />
      </div>

      {/* Optional fields */}
      <div>
        <label className="text-xs mb-1 block" style={{ color: "#9CA3AF" }}>预期目标</label>
        <input
          value={expectedTarget}
          onChange={(e) => setExpectedTarget(e.target.value)}
          placeholder="如：预期上涨10%"
          className="input-arena"
        />
      </div>
      <div>
        <label className="text-xs mb-1 block" style={{ color: "#9CA3AF" }}>最大可接受亏损</label>
        <input
          value={maxLoss}
          onChange={(e) => setMaxLoss(e.target.value)}
          placeholder="如：-8%"
          className="input-arena"
        />
      </div>
      <div>
        <label className="text-xs mb-1 block" style={{ color: "#9CA3AF" }}>计划持有时间</label>
        <input
          value={holdingDays}
          onChange={(e) => setHoldingDays(e.target.value)}
          placeholder="如：5-10个交易日"
          className="input-arena"
        />
      </div>
      <div>
        <label className="text-xs mb-1 block" style={{ color: "#9CA3AF" }}>风险因素</label>
        <textarea
          value={riskFactors}
          onChange={(e) => setRiskFactors(e.target.value)}
          placeholder="请分析可能的风险因素..."
          rows={2}
          className="input-arena resize-none"
        />
      </div>

      {/* Error / Success messages */}
      {error && (
        <div
          className="flex items-start gap-2 p-3 rounded-lg text-sm"
          style={{ backgroundColor: "rgba(239,68,68,0.1)", color: "#EF4444" }}
        >
          <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
          {error}
        </div>
      )}
      {success && (
        <div
          className="flex items-start gap-2 p-3 rounded-lg text-sm"
          style={{ backgroundColor: "rgba(16,185,129,0.1)", color: "#10B981" }}
        >
          {success}
        </div>
      )}

      {/* Submit */}
      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="w-full py-3 rounded-lg font-semibold text-sm transition-all duration-200 disabled:opacity-50"
        style={{
          backgroundColor: mode === "buy" ? "#10B981" : "#EF4444",
          color: mode === "buy" ? "#111827" : "#F9FAFB",
        }}
      >
        {submitting
          ? "处理中..."
          : mode === "buy"
          ? `确认买入 ${quantity} 股`
          : `确认卖出 ${quantity} 股`}
      </button>
    </div>
  );
}
