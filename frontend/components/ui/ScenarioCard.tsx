"use client";

import Link from "next/link";
import type { ScenarioItem } from "@/types";
import { SCENARIO_TYPE_LABELS, DIFFICULTY_LABELS } from "@/types";
import { cn } from "@/lib/utils";

interface ScenarioCardProps {
  scenario: ScenarioItem;
  onStart?: (id: number) => void;
}

const difficultyStyle: Record<string, { color: string; bg: string }> = {
  advanced: { color: "var(--negative)", bg: "var(--negative-subtle)" },
  intermediate: { color: "var(--warning)", bg: "var(--warning-subtle)" },
  basic: { color: "var(--positive)", bg: "var(--positive-subtle)" },
};

export function ScenarioCard({ scenario, onStart }: ScenarioCardProps) {
  const diff = difficultyStyle[scenario.difficulty] || difficultyStyle.basic;

  const statusLabel =
    scenario.status === "active"
      ? "训练中"
      : scenario.status === "finished"
      ? "已完成"
      : "待开始";

  const statusVariant =
    scenario.status === "active"
      ? "positive"
      : scenario.status === "finished"
      ? "muted"
      : "warning";

  return (
    <div className="panel p-4 hover:border-[var(--border-strong)] transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <h3 className="text-sm font-semibold text-[var(--foreground)] truncate">
              {scenario.name}
            </h3>
            {scenario.is_blind_mode && (
              <span className="badge badge-warning text-2xs">盲测</span>
            )}
          </div>
          <span className="text-2xs text-[var(--muted)]">
            {SCENARIO_TYPE_LABELS[scenario.scenario_type] || scenario.scenario_type}
          </span>
        </div>
        <span className={cn("badge text-2xs", `badge-${statusVariant}`)}>
          {statusLabel}
        </span>
      </div>

      {/* Description */}
      {scenario.description && (
        <p className="text-xs text-[var(--foreground-secondary)] mb-3 line-clamp-2">
          {scenario.description}
        </p>
      )}

      {/* Meta */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3 text-2xs text-[var(--muted)]">
        <span style={{ color: diff.color }}>
          {DIFFICULTY_LABELS[scenario.difficulty]}
        </span>
        <span>
          {scenario.start_date} → {scenario.end_date}
        </span>
        {scenario.stock_name && <span>{scenario.stock_name}</span>}
      </div>

      {/* Training goal */}
      {scenario.training_goal && (
        <p className="text-xs mb-3 px-3 py-2 rounded-md bg-[var(--surface-subtle)] text-[var(--foreground-secondary)]">
          {scenario.training_goal}
        </p>
      )}

      {/* Action */}
      <div className="flex gap-2">
        {scenario.status === "ready" && (
          <button
            onClick={() => onStart?.(scenario.id)}
            className="btn btn-primary btn-sm flex-1"
          >
            开始训练
          </button>
        )}
        {scenario.status === "active" && (
          <Link
            href={`/training/${scenario.id}`}
            className="btn btn-primary btn-sm flex-1"
          >
            继续训练
          </Link>
        )}
        {scenario.status === "finished" && (
          <Link
            href={`/training/${scenario.id}/result`}
            className="btn btn-secondary btn-sm flex-1"
          >
            查看结果
          </Link>
        )}
      </div>
    </div>
  );
}
