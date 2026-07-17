"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { EmptyState } from "@/components/ui/EmptyState";
import { FileText } from "lucide-react";

export default function NewsPage() {
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="公告新闻"
        description="浏览A股上市公司公告与相关新闻，支持类型筛选与详情阅读"
      />
      <Panel>
        <EmptyState
          title="功能即将上线"
          message="公告新闻模块正在开发中，完成后将支持按类型筛选、可信度标记和详情阅读。"
          icon={<FileText size={24} className="text-[var(--muted-subtle)]" />}
        />
      </Panel>
    </div>
  );
}
