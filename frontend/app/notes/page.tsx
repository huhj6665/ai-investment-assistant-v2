"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { EmptyState } from "@/components/ui/EmptyState";
import { FileText } from "lucide-react";

export default function NotesPage() {
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="投研记录"
        description="保存和管理你的投资研究笔记"
      />
      <Panel>
        <EmptyState
          title="暂无投研记录"
          message="你还没有保存任何投研笔记。在股票详情页面可以添加研究笔记。"
          icon={<FileText size={24} className="text-[var(--muted-subtle)]" />}
        />
      </Panel>
    </div>
  );
}
