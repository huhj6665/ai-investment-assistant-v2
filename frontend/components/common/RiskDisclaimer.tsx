interface RiskDisclaimerProps {
  className?: string;
}

export function RiskDisclaimer({ className }: RiskDisclaimerProps) {
  return (
    <div className={`risk-disclaimer ${className || ""}`}>
      本系统仅用于模拟投资训练、学习辅助和风险复盘，不构成任何投资建议。投资有风险，入市需谨慎。
    </div>
  );
}
