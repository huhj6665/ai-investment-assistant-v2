"use client";

import { useEffect, useState, useCallback } from "react";
import {
  getSettings,
  updateSettings,
  checkHealth,
  getAIStatus,
  initDemoData,
} from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import type { SystemSettings } from "@/types";
import {
  Save,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Database,
} from "lucide-react";

export default function SettingsPage() {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initLoading, setInitLoading] = useState(false);
  const [msg, setMsg] = useState({ text: "", type: "" });
  const [health, setHealth] = useState<any>(null);
  const [aiStatus, setAiStatus] = useState<any>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [s, h, a] = await Promise.all([
        getSettings().catch(() => null),
        checkHealth().catch(() => null),
        getAIStatus().catch(() => null),
      ]);
      setSettings(s as SystemSettings | null);
      setHealth(h);
      setAiStatus(a);
    } catch (e: any) {
      showMsg(e.message || "加载设置失败", "error");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const showMsg = (text: string, type: string) => {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: "", type: "" }), 4000);
  };

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      await updateSettings({
        initial_cash: settings.initial_cash,
        buy_fee_rate: settings.buy_fee_rate,
        sell_fee_rate: settings.sell_fee_rate,
        min_fee: settings.min_fee,
        stamp_tax_rate: settings.stamp_tax_rate,
        enable_t_plus_one: settings.enable_t_plus_one,
        enable_blind_mode: settings.enable_blind_mode,
        enable_ai_review: settings.enable_ai_review,
      });
      showMsg("设置已保存成功", "success");
    } catch (e: any) {
      showMsg(`保存失败: ${e.message || "未知错误"}`, "error");
    }
    setSaving(false);
  };

  const handleInitDemo = async () => {
    setInitLoading(true);
    try {
      await initDemoData();
      showMsg("示例数据初始化成功", "success");
      fetchData();
    } catch (e: any) {
      showMsg(`初始化失败: ${e.message || "未知错误"}`, "error");
    }
    setInitLoading(false);
  };

  const handleRefreshStatus = async () => {
    setStatusLoading(true);
    try {
      const [h, a] = await Promise.all([
        checkHealth().catch(() => null),
        getAIStatus().catch(() => null),
      ]);
      setHealth(h);
      setAiStatus(a);
      showMsg("状态已刷新", "success");
    } catch {}
    setStatusLoading(false);
  };

  if (loading) return <LoadingState text="加载设置..." />;
  if (!settings && !loading)
    return <ErrorState message="无法加载系统设置" onRetry={fetchData} />;

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="系统设置"
        description="配置交易参数、模拟资金和功能开关"
      />

      {msg.text && (
        <div
          className="p-3 rounded-md text-sm flex items-center gap-2 border"
          style={{
            backgroundColor:
              msg.type === "success"
                ? "var(--positive-subtle)"
                : "var(--negative-subtle)",
            color:
              msg.type === "success"
                ? "var(--positive)"
                : "var(--negative)",
            borderColor:
              msg.type === "success"
                ? "rgba(22, 163, 74, 0.2)"
                : "rgba(220, 38, 38, 0.2)",
          }}
        >
          {msg.type === "success" ? (
            <CheckCircle size={14} />
          ) : (
            <AlertTriangle size={14} />
          )}
          {msg.text}
        </div>
      )}

      {settings && (
        <>
          {/* Cash */}
          <Panel>
            <h2 className="text-sm font-semibold text-[var(--foreground)] mb-4">
              资金设置
            </h2>
            <div className="grid grid-cols-1 gap-3 max-w-md">
              <SettingField
                label="初始模拟资金 (元)"
                value={settings.initial_cash}
                onChange={(v) =>
                  setSettings({ ...settings, initial_cash: v })
                }
                type="number"
              />
              <div className="text-xs text-[var(--muted)]">
                当前值: {formatCurrency(settings.initial_cash, 0)}
              </div>
            </div>
          </Panel>

          {/* Fees */}
          <Panel>
            <h2 className="text-sm font-semibold text-[var(--foreground)] mb-4">
              费率设置
            </h2>
            <div className="grid grid-cols-2 gap-3 max-w-lg">
              <SettingField
                label="买入手续费率"
                value={settings.buy_fee_rate}
                onChange={(v) =>
                  setSettings({ ...settings, buy_fee_rate: v })
                }
                step={0.0001}
              />
              <SettingField
                label="卖出手续费率"
                value={settings.sell_fee_rate}
                onChange={(v) =>
                  setSettings({ ...settings, sell_fee_rate: v })
                }
                step={0.0001}
              />
              <SettingField
                label="最低手续费 (元)"
                value={settings.min_fee}
                onChange={(v) =>
                  setSettings({ ...settings, min_fee: v })
                }
              />
              <SettingField
                label="印花税率"
                value={settings.stamp_tax_rate}
                onChange={(v) =>
                  setSettings({ ...settings, stamp_tax_rate: v })
                }
                step={0.0001}
              />
            </div>
            <div className="text-xs mt-2 text-[var(--muted)]">
              买入费率: {(settings.buy_fee_rate * 100).toFixed(2)}% |
              卖出费率: {(settings.sell_fee_rate * 100).toFixed(2)}% |
              最低费: {formatCurrency(settings.min_fee, 2)} |
              印花税: {(settings.stamp_tax_rate * 100).toFixed(2)}%
            </div>
          </Panel>

          {/* Rules */}
          <Panel>
            <h2 className="text-sm font-semibold text-[var(--foreground)] mb-4">
              交易规则与功能
            </h2>
            <div className="space-y-4">
              <ToggleField
                label="启用 T+1 交易规则"
                description="当日买入的股票次日才能卖出"
                value={settings.enable_t_plus_one}
                onChange={(v) =>
                  setSettings({ ...settings, enable_t_plus_one: v })
                }
              />
              <ToggleField
                label="默认盲测模式"
                description="训练时隐藏股票真实名称"
                value={settings.enable_blind_mode}
                onChange={(v) =>
                  setSettings({ ...settings, enable_blind_mode: v })
                }
              />
              <ToggleField
                label="启用智能复盘"
                description="训练结束后自动生成分析报告"
                value={settings.enable_ai_review}
                onChange={(v) =>
                  setSettings({ ...settings, enable_ai_review: v })
                }
              />
            </div>
          </Panel>

          <button
            onClick={handleSave}
            disabled={saving}
            className="btn btn-primary"
          >
            <Save size={14} />
            {saving ? "保存中..." : "保存设置"}
          </button>
        </>
      )}

      {/* Status */}
      <Panel>
        <h2 className="text-sm font-semibold text-[var(--foreground)] mb-4">
          系统状态
        </h2>
        <div className="space-y-3 text-sm">
          <StatusRow
            label="API 服务"
            ok={health?.status === "ok"}
            detail={
              health?.version ? `v${health.version}` : "未知"
            }
          />
          <StatusRow
            label="数据库"
            ok={health?.database === "connected"}
            detail={health?.database || "未知"}
          />
          <StatusRow
            label="AkShare 数据源"
            ok={health?.akshare?.includes("available")}
            detail={health?.akshare || "未知"}
          />
          <StatusRow
            label="DeepSeek AI"
            ok={aiStatus?.available}
            detail={
              aiStatus?.model ||
              (aiStatus?.available === false ? "不可用" : "未知")
            }
          />
        </div>
        <button
          onClick={handleRefreshStatus}
          disabled={statusLoading}
          className="btn btn-secondary btn-sm mt-4"
        >
          <RefreshCw
            size={14}
            className={statusLoading ? "animate-spin" : ""}
          />
          {statusLoading ? "刷新中..." : "刷新状态"}
        </button>
      </Panel>

      {/* Data Management */}
      <Panel>
        <h2 className="text-sm font-semibold text-[var(--foreground)] mb-4">
          数据管理
        </h2>
        <p className="text-xs text-[var(--muted)] mb-3">
          初始化示例数据将创建预置的训练场景和股票数据，可用于快速体验系统功能。
        </p>
        <button
          onClick={handleInitDemo}
          disabled={initLoading}
          className="btn btn-secondary btn-sm"
        >
          <Database size={14} />
          {initLoading ? "初始化中..." : "初始化示例数据"}
        </button>
      </Panel>

      <Disclaimer />
    </div>
  );
}

function SettingField({
  label,
  value,
  onChange,
  type = "number",
  step,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  type?: string;
  step?: number;
}) {
  return (
    <div>
      <label className="text-xs mb-1 block text-[var(--muted)]">
        {label}
      </label>
      <input
        type={type}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="input tabular-nums text-sm"
      />
    </div>
  );
}

function ToggleField({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <span className="text-sm text-[var(--foreground)]">{label}</span>
        <p className="text-xs mt-0.5 text-[var(--muted)]">{description}</p>
      </div>
      <button
        onClick={() => onChange(!value)}
        className="w-11 h-6 rounded-full relative transition-colors flex-shrink-0"
        style={{
          backgroundColor: value
            ? "var(--primary)"
            : "var(--border-strong)",
        }}
        aria-checked={value}
        role="switch"
      >
        <div
          className="w-4 h-4 rounded-full bg-white absolute top-1 transition-all shadow-sm"
          style={{ left: value ? 24 : 4 }}
        />
      </button>
    </div>
  );
}

function StatusRow({
  label,
  ok,
  detail,
}: {
  label: string;
  ok?: boolean;
  detail?: string;
}) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-[var(--foreground-secondary)]">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-xs tabular-nums text-[var(--muted)]">
          {detail || "—"}
        </span>
        {ok === true ? (
          <CheckCircle size={14} className="text-[var(--positive)]" />
        ) : (
          <XCircle size={14} className="text-[var(--negative)]" />
        )}
      </div>
    </div>
  );
}
