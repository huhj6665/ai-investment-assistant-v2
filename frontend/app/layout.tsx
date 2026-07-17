import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "投研助手 | 投资信息平台",
  description:
    "面向A股投资者的市场信息整理、公告新闻、风险识别与投研记录平台。通过真实历史行情回放进行模拟投资训练。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
