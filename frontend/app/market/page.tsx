"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { EmptyState } from "@/components/ui/EmptyState";
import { BarChart3 } from "lucide-react";

export default function MarketPage() {
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="市场热点"
        description="市场情绪、热门板块、涨跌分布与资金流向分析"
      />
      <Panel>
        <EmptyState
          title="功能即将上线"
          message="市场热点模块正在开发中，完成后将展示市场情绪指标、热门行业板块排行和涨跌分布。"
          icon={<BarChart3 size={24} className="text-[var(--muted-subtle)]" />}
        />
      </Panel>
    </div>
  );
}
