"use client";

import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { EmptyState } from "@/components/ui/EmptyState";
import Link from "next/link";
import { Star } from "lucide-react";

export default function WatchlistPage() {
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="我的关注"
        description="管理你关注的股票，快速查看基本信息与行情变化"
      />
      <Panel>
        <EmptyState
          title="暂无关注股票"
          message="你还没有关注任何股票。前往股票查询页面搜索并关注感兴趣的股票。"
          icon={<Star size={24} className="text-[var(--muted-subtle)]" />}
          action={
            <Link href="/stocks" className="btn btn-primary btn-sm">
              前往股票查询
            </Link>
          }
        />
      </Panel>
    </div>
  );
}
