"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { EmptyState } from "@/components/ui/EmptyState";
import { Shield } from "lucide-react";

export default function CredibilityPage() {
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="信息核验"
        description="对投资信息进行可信度分析，识别风险表述、收益承诺与诱导性内容"
      />
      <Panel>
        <EmptyState
          title="功能即将上线"
          message="信息核验模块正在开发中，完成后将支持文本输入、可信度评分和风险项识别。"
          icon={<Shield size={24} className="text-[var(--muted-subtle)]" />}
        />
      </Panel>
    </div>
  );
}
