interface GeneratedContentNoticeProps {
  label?: string;
}

export function GeneratedContentNotice({
  label = "AI 生成，仅供参考",
}: GeneratedContentNoticeProps) {
  return <span className="ai-notice">{label}</span>;
}
