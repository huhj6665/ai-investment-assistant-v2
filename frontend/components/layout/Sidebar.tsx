"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Search,
  Target,
  Wallet,
  ArrowLeftRight,
  FileText,
  ClipboardList,
  Activity,
  Settings,
  Newspaper,
  BarChart3,
  Shield,
  HelpCircle,
  Star,
  StickyNote,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_SECTIONS = [
  {
    title: "信息",
    items: [
      { href: "/dashboard", label: "市场概览", icon: LayoutDashboard },
      { href: "/stocks", label: "股票查询", icon: Search },
      { href: "/news", label: "公告新闻", icon: Newspaper },
      { href: "/market", label: "市场热点", icon: BarChart3 },
    ],
  },
  {
    title: "训练",
    items: [
      { href: "/scenarios", label: "训练场景", icon: Target },
      { href: "/trade", label: "模拟交易", icon: ArrowLeftRight },
      { href: "/account", label: "模拟账户", icon: Wallet },
      { href: "/orders", label: "交易记录", icon: FileText },
    ],
  },
  {
    title: "分析",
    items: [
      { href: "/review", label: "复盘报告", icon: ClipboardList },
      { href: "/behavior", label: "行为诊断", icon: Activity },
    ],
  },
  {
    title: "工具",
    items: [
      { href: "/credibility", label: "信息核验", icon: Shield },
      { href: "/qa", label: "投资知识库", icon: HelpCircle },
      { href: "/watchlist", label: "我的关注", icon: Star },
      { href: "/notes", label: "投研记录", icon: StickyNote },
    ],
  },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-full w-[232px] flex flex-col bg-white border-r border-[var(--border)] transition-transform duration-200",
          "lg:translate-x-0 lg:static lg:z-auto",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Brand */}
        <div className="h-12 flex items-center gap-2.5 px-4 border-b border-[var(--border-light)] flex-shrink-0">
          <div className="w-7 h-7 rounded-md bg-[var(--primary)] flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xs font-bold">研</span>
          </div>
          <Link href="/dashboard" className="min-w-0 hover:opacity-80">
            <div className="text-sm font-semibold text-[var(--foreground)] leading-tight truncate">
              投研助手
            </div>
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-2 overflow-y-auto">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="mb-1">
              <div className="px-3 py-1.5 text-2xs font-medium text-[var(--muted-subtle)] uppercase tracking-wider">
                {section.title}
              </div>
              {section.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" &&
                    pathname.startsWith(item.href));
                const Icon = item.icon;

                return (
                  <div key={item.href} className="px-2">
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors mb-0.5",
                        isActive
                          ? "bg-[var(--primary-subtle)] text-[var(--primary)] font-medium"
                          : "text-[var(--foreground-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
                      )}
                    >
                      <Icon
                        size={17}
                        className={cn(
                          "flex-shrink-0",
                          isActive
                            ? "text-[var(--primary)]"
                            : "text-[var(--muted)]"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom */}
        <div className="px-3 py-3 border-t border-[var(--border-light)] flex-shrink-0">
          <p className="text-2xs text-[var(--muted)] leading-relaxed">
            本系统仅用于模拟训练，不构成任何投资建议。
          </p>
        </div>
      </aside>
    </>
  );
}
