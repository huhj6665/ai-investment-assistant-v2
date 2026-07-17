"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { EmptyState } from "@/components/ui/EmptyState";
import { HelpCircle } from "lucide-react";

export default function QAPage() {
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="投资知识库"
        description="查询投资术语、交易规则和常见市场概念，回答仅供学习参考"
      />
      <Panel>
        <EmptyState
          title="功能即将上线"
          message="投资知识库模块正在开发中，完成后将支持投资概念查询和常见问题解答。"
          icon={<HelpCircle size={24} className="text-[var(--muted-subtle)]" />}
        />
      </Panel>
    </div>
  );
}
