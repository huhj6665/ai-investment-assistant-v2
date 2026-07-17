"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Flame,
  Play,
  Wallet,
  ArrowLeftRight,
  FileText,
  ClipboardList,
  Brain,
  Settings,
  Target,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "仪表盘", icon: LayoutDashboard },
  { href: "/scenarios", label: "训练场景", icon: Target },
  { href: "/account", label: "模拟账户", icon: Wallet },
  { href: "/trade", label: "模拟交易", icon: ArrowLeftRight },
  { href: "/orders", label: "交易记录", icon: FileText },
  { href: "/review", label: "复盘报告", icon: ClipboardList },
  { href: "/behavior", label: "行为诊断", icon: Brain },
  { href: "/settings", label: "系统设置", icon: Settings },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="w-60 flex-shrink-0 flex flex-col h-full"
      style={{ backgroundColor: "#0B1120" }}
    >
      {/* Logo */}
      <div className="px-5 py-5 border-b" style={{ borderColor: "#1F2937" }}>
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: "#10B981" }}
          >
            <Target size={20} style={{ color: "#0B1120" }} />
          </div>
          <div>
            <div className="text-sm font-bold" style={{ color: "#F9FAFB" }}>
              A股训练靶场
            </div>
            <div className="text-xs" style={{ color: "#6B7280" }}>
              Trading Arena
            </div>
          </div>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-4 px-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 group ${
                isActive ? "" : ""
              }`}
              style={{
                backgroundColor: isActive ? "rgba(16, 185, 129, 0.12)" : "transparent",
                color: isActive ? "#10B981" : "#9CA3AF",
                borderLeft: isActive ? "3px solid #10B981" : "3px solid transparent",
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = "rgba(31, 41, 55, 0.6)";
                  e.currentTarget.style.color = "#F9FAFB";
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = "transparent";
                  e.currentTarget.style.color = "#9CA3AF";
                }
              }}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom disclaimer */}
      <div className="px-4 py-4 border-t" style={{ borderColor: "#1F2937" }}>
        <div className="text-xs leading-relaxed" style={{ color: "#6B7280" }}>
          <Flame size={12} className="inline mr-1" style={{ color: "#F59E0B" }} />
          本系统仅用于模拟训练
        </div>
        <div className="text-xs mt-1" style={{ color: "#4B5563" }}>
          不构成任何投资建议
        </div>
      </div>
    </aside>
  );
}
