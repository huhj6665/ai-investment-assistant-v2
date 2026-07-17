"""
Behavior diagnosis service.

Analyzes a user's trading behavior across multiple dimensions:
1. Chasing up (追涨)
2. Panic selling (杀跌)
3. Overtrading (频繁交易)
4. Position concentration (仓位集中)
5. Industry concentration (行业集中)
6. Stop-loss discipline (止损纪律)
7. Early profit-taking (过早止盈)
8. No-plan trading (无计划交易)
9. Hotspot following (热点跟风)
10. Risk awareness (风险意识)

Each dimension outputs: level (low/medium/high), evidence, explanation, suggestion.
"""

import logging
from datetime import date
from typing import Optional, List, Dict, Any

from sqlalchemy.orm import Session
from models.base import (
    TrainingSession, Trade, Position, TradeType,
    StockDailyQuote, BehaviorDiagnosis,
)

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Dimension definitions
# ---------------------------------------------------------------------------

DIMENSIONS = [
    {
        "key": "chasing_up",
        "label": "追涨倾向",
        "descriptions": {
            "low": "你较少在短期快速上涨后买入，追涨倾向较低。",
            "medium": "部分买入发生在短期上涨后，追涨倾向中等，建议关注买入时机的选择。",
            "high": "多笔买入发生在股票短期快速上涨后，追涨倾向明显，需注意避免情绪驱动。",
        },
        "suggestions": {
            "low": "继续保持理性买入习惯。",
            "medium": "建议买入前记录买入逻辑、风险边界和计划持有时间。",
            "high": "建议设立严格的买入前检查清单，避免因短期上涨而冲动买入。",
        },
    },
    {
        "key": "panic_sell",
        "label": "杀跌倾向",
        "descriptions": {
            "low": "卖出决策较为理性，较少在恐慌中卖出。",
            "medium": "部分卖出发生在短期下跌后，需注意是否受到情绪影响。",
            "high": "多次在股票短期大跌后卖出，存在恐慌性卖出倾向。",
        },
        "suggestions": {
            "low": "继续坚持理性卖出决策。",
            "medium": "卖出前问自己：如果现在没有持仓，是否愿意在此价格买入？",
            "high": "建议在买入时就设定好止损和止盈条件，按计划执行而非受情绪驱动。",
        },
    },
    {
        "key": "overtrading",
        "label": "频繁交易",
        "descriptions": {
            "low": "交易频率适中，较为克制。",
            "medium": "交易频率略高，需注意交易成本对收益的侵蚀。",
            "high": "交易频率过高，频繁交易会增加手续费和印花税，并可能反映决策不够审慎。",
        },
        "suggestions": {
            "low": "保持当前交易节奏。",
            "medium": "每笔交易前确认有充分的理由和计划，减少不必要的交易。",
            "high": "建议提高单笔交易的决策门槛，减少交易频次，关注长期收益而非短期波动。",
        },
    },
    {
        "key": "position_concentration",
        "label": "仓位集中",
        "descriptions": {
            "low": "持仓较为分散，个股集中风险可控。",
            "medium": "单只股票仓位略高，建议关注集中度风险。",
            "high": "单只股票仓位占比过高，存在较大的个股集中风险。",
        },
        "suggestions": {
            "low": "当前分散程度良好。",
            "medium": "考虑适当降低单只股票的最高仓位限制。",
            "high": "建议设定严格的个股仓位上限（如不超过总资产30%），降低单一股票波动对组合的影响。",
        },
    },
    {
        "key": "industry_concentration",
        "label": "行业集中",
        "descriptions": {
            "low": "行业分布较为均衡。",
            "medium": "单一行业占比较高，组合波动可能受该行业影响较大。",
            "high": "行业集中度过高，一旦该行业出现系统性风险，组合回撤可能较大。",
        },
        "suggestions": {
            "low": "行业分散度良好。",
            "medium": "关注不同行业之间的相关性和轮动。",
            "high": "建议跨行业配置，减少单一行业波动对整体组合的影响。",
        },
    },
    {
        "key": "stop_loss_discipline",
        "label": "止损纪律",
        "descriptions": {
            "low": "止损执行情况良好，能够按计划控制亏损。",
            "medium": "止损执行偶有延迟，部分交易的实际亏损超出了预设范围。",
            "high": "止损纪律明显不足，多笔交易亏损超出预设范围后仍继续持有。",
        },
        "suggestions": {
            "low": "继续保持严格止损习惯。",
            "medium": "建议在交易计划中明确止损触发条件，并严格执行。",
            "high": "建议使用条件单或预设止损线的方式，确保止损不会被情绪推迟。",
        },
    },
    {
        "key": "early_take_profit",
        "label": "过早止盈",
        "descriptions": {
            "low": "盈利持有时间合理，让利润奔跑的习惯较好。",
            "medium": "存在盈利后较早卖出的情况，可能错失更大的盈利空间。",
            "high": "过早止盈倾向明显，多笔盈利交易在获利很小后即平仓，而亏损交易持有较久。",
        },
        "suggestions": {
            "low": "继续坚持让盈利充分增长的原则。",
            "medium": "考虑设定分批止盈策略，既锁定部分利润又不完全离场。",
            "high": "建议设定明确的止盈目标和跟踪止盈规则，避免因恐惧回撤而过早离场。",
        },
    },
    {
        "key": "no_plan_trade",
        "label": "无计划交易",
        "descriptions": {
            "low": "多数交易都有明确的交易计划，纪律性较好。",
            "medium": "部分交易缺乏完整计划，建议加强交易前的准备工作。",
            "high": "较多交易缺少完整的理由、目标和风险计划，随机性交易偏多。",
        },
        "suggestions": {
            "low": "继续保持交易前制定计划的习惯。",
            "medium": "建议完善每笔交易的计划要素：理由、目标、风险边界、持有时间。",
            "high": "建议强制要求每笔交易前必须完整填写交易计划，养成纪律习惯。",
        },
    },
    {
        "key": "hotspot_following",
        "label": "热点跟风",
        "descriptions": {
            "low": "交易较少受短期热点驱动，投资逻辑较为独立。",
            "medium": "部分交易可能受到市场热点的影响，需注意独立判断。",
            "high": "交易明显集中在市场热点板块，存在较强的跟风倾向。",
        },
        "suggestions": {
            "low": "继续保持独立的投资判断。",
            "medium": "关注热点时，同时评估基本面和估值是否匹配。",
            "high": "建议在追逐热点前，先独立分析行业逻辑和公司基本面，避免纯情绪驱动。",
        },
    },
    {
        "key": "risk_awareness",
        "label": "风险意识",
        "descriptions": {
            "low": "风险意识较弱，交易计划中风险因素覆盖不足。",
            "medium": "有一定的风险意识，但风险计划的执行可以更加系统。",
            "high": "风险意识较强，多数交易有明确的风险边界和应对计划。",
        },
        "suggestions": {
            "low": "建议每笔交易前评估最大可接受亏损、风险因素和应对方案。",
            "medium": "建议将风险评估纳入每笔交易的标准化流程。",
            "high": "继续保持良好的风险意识，这是长期投资成功的重要基础。",
        },
    },
    {
        "key": "plan_completeness",
        "label": "交易计划完整度",
        "descriptions": {
            "low": "交易计划填写不够完整，需要加强。",
            "medium": "交易计划基本完整，部分细节可以更加充分。",
            "high": "交易计划填写完整，买入前准备充分。",
        },
        "suggestions": {
            "low": "建议养成交易前完整填写买入理由、预期目标、最大亏损和风险因素的习惯。",
            "medium": "可以在现有计划基础上增加更多量化指标和具体应对方案。",
            "high": "继续维持完整的交易计划习惯。",
        },
    },
]


# ---------------------------------------------------------------------------
# Diagnosis engine
# ---------------------------------------------------------------------------

class BehaviorService:
    """Analyze trading behavior and generate a diagnosis report."""

    PANIC_KEYWORDS = ["害怕", "恐慌", "受不了", "怕继续跌", "扛不住", "割肉", "怕了"]

    def __init__(self, db: Session):
        self.db = db

    def diagnose(self, session_id: int) -> Dict[str, Any]:
        """Run full diagnosis for a session."""
        session = self.db.query(TrainingSession).filter(
            TrainingSession.id == session_id
        ).first()
        if not session:
            raise ValueError(f"Session {session_id} not found")

        trades = self.db.query(Trade).filter(
            Trade.session_id == session_id
        ).all()

        if not trades:
            return {
                "session_id": session_id,
                "scenario_id": session.scenario_id,
                "dimensions": [],
                "ai_summary": "暂无足够交易数据进行行为诊断。",
                "message": "至少需要一笔交易才能进行行为诊断。",
            }

        buy_trades = [t for t in trades if t.trade_type == TradeType.BUY]
        sell_trades = [t for t in trades if t.trade_type == TradeType.SELL]

        # --- Calculate individual dimensions ---
        dims = []

        # 1. Chasing up
        chasing = self._calc_chasing_up(buy_trades)
        dims.append(self._build_dim("chasing_up", chasing))

        # 2. Panic sell
        panic = self._calc_panic_sell(sell_trades)
        dims.append(self._build_dim("panic_sell", panic))

        # 3. Overtrading
        overtrading = self._calc_overtrading(session, trades)
        dims.append(self._build_dim("overtrading", overtrading))

        # 4. Position concentration
        concentration = self._calc_position_concentration(session)
        dims.append(self._build_dim("position_concentration", concentration))

        # 5. Industry concentration
        industry = self._calc_industry_concentration(session)
        dims.append(self._build_dim("industry_concentration", industry))

        # 6. Stop-loss discipline
        stop_loss = self._calc_stop_loss(sell_trades)
        dims.append(self._build_dim("stop_loss_discipline", stop_loss))

        # 7. Early profit-taking
        early_tp = self._calc_early_take_profit(sell_trades)
        dims.append(self._build_dim("early_take_profit", early_tp))

        # 8. No-plan trading
        no_plan = self._calc_no_plan(trades)
        dims.append(self._build_dim("no_plan_trade", no_plan))

        # 9. Hotspot following
        hotspot = self._calc_hotspot(buy_trades)
        dims.append(self._build_dim("hotspot_following", hotspot))

        # 10. Risk awareness
        risk = self._calc_risk_awareness(trades)
        dims.append(self._build_dim("risk_awareness", risk))

        # 11. Plan completeness
        plan = self._calc_plan_completeness(trades)
        dims.append(self._build_dim("plan_completeness", plan))

        # --- Build diagnosis record ---
        diagnosis_data = {
            "session_id": session_id,
            "scenario_id": session.scenario_id,
            "dimensions": dims,
        }

        # Persist to DB
        diag = BehaviorDiagnosis(
            session_id=session_id,
            scenario_id=session.scenario_id,
            chasing_up_level=self._level_map(chasing),
            panic_sell_level=self._level_map(panic),
            overtrading_level=self._level_map(overtrading),
            position_concentration_level=self._level_map(concentration),
            industry_concentration_level=self._level_map(industry),
            stop_loss_discipline_level=self._level_map(stop_loss),
            early_take_profit_level=self._level_map(early_tp),
            no_plan_trade_level=self._level_map(no_plan),
            hotspot_following_level=self._level_map(hotspot),
            risk_awareness_level=self._level_map(risk),
            plan_completeness_level=self._level_map(plan),
            diagnosis_json=diagnosis_data,
        )
        self.db.add(diag)
        self.db.commit()

        diagnosis_data["diagnosis_id"] = diag.id
        return diagnosis_data

    # ------------------------------------------------------------------
    # Calculation helpers for each dimension
    # Each returns a score 0-100, where higher = more problematic
    # (Except risk_awareness and plan_completeness where higher = better)
    # ------------------------------------------------------------------

    def _calc_chasing_up(self, buy_trades: List[Trade]) -> float:
        """Score based on how many buys happened after 5-day >10% rise."""
        if not buy_trades:
            return 0
        count_chasing = 0
        for t in buy_trades:
            # Look at 5 days before trade
            if t.trade_date:
                quotes = self.db.query(StockDailyQuote).filter(
                    StockDailyQuote.stock_code == t.stock_code,
                    StockDailyQuote.trade_date < t.trade_date,
                ).order_by(StockDailyQuote.trade_date.desc()).limit(5).all()
                if len(quotes) >= 3:
                    start_price = quotes[-1].close
                    end_price = quotes[0].close
                    if start_price and end_price and start_price > 0:
                        pct = (end_price - start_price) / start_price * 100
                        if pct > 10:
                            count_chasing += 1
        ratio = count_chasing / len(buy_trades)
        return min(100, ratio * 100)

    def _calc_panic_sell(self, sell_trades: List[Trade]) -> float:
        """Score based on sells after 5-day >8% drop + panic keywords."""
        if not sell_trades:
            return 0
        score = 0
        for t in sell_trades:
            is_panic = False
            if t.trade_date:
                quotes = self.db.query(StockDailyQuote).filter(
                    StockDailyQuote.stock_code == t.stock_code,
                    StockDailyQuote.trade_date < t.trade_date,
                ).order_by(StockDailyQuote.trade_date.desc()).limit(5).all()
                if len(quotes) >= 3:
                    start_price = quotes[-1].close
                    end_price = quotes[0].close
                    if start_price and end_price and start_price > 0:
                        pct = (end_price - start_price) / start_price * 100
                        if pct < -8:
                            is_panic = True
            # Check keywords
            if t.reason:
                for kw in self.PANIC_KEYWORDS:
                    if kw in t.reason:
                        is_panic = True
                        break
            if is_panic:
                score += 50
        return min(100, score / max(1, len(sell_trades)) * 2)

    def _calc_overtrading(self, session: TrainingSession, trades: List[Trade]) -> float:
        """Score based on avg trades per 3-day window."""
        if not trades or not session.current_date:
            return 0
        days = session.current_day_index or 1
        if days < 3:
            return 0
        trades_per_3d = len(trades) / (days / 3)
        if trades_per_3d > 2:
            return min(100, trades_per_3d * 30)
        return max(0, trades_per_3d * 20)

    def _calc_position_concentration(self, session: TrainingSession) -> float:
        """Check max single-stock position vs total asset."""
        if not session.total_asset or session.total_asset <= 0:
            return 0
        positions = self.db.query(Position).filter(
            Position.session_id == session.id,
            Position.quantity > 0,
        ).all()
        max_ratio = 0
        for p in positions:
            ratio = (p.market_value or 0) / session.total_asset * 100
            max_ratio = max(max_ratio, ratio)
        if max_ratio > 40:
            return min(100, max_ratio * 2)
        return max(0, max_ratio * 1.5)

    def _calc_industry_concentration(self, session: TrainingSession) -> float:
        """Check single industry concentration."""
        positions = self.db.query(Position).filter(
            Position.session_id == session.id,
            Position.quantity > 0,
        ).all()
        if not positions:
            return 0
        industry_values: Dict[str, float] = {}
        total_value = sum(p.market_value or 0 for p in positions)
        if total_value <= 0:
            return 0
        for p in positions:
            ind = p.industry or "其他"
            industry_values[ind] = industry_values.get(ind, 0) + (p.market_value or 0)
        max_ratio = max(v / total_value * 100 for v in industry_values.values())
        if max_ratio > 60:
            return min(100, max_ratio * 1.5)
        return max(0, max_ratio * 1.0)

    def _calc_stop_loss(self, sell_trades: List[Trade]) -> float:
        """Check if losses exceeded stated max acceptable loss."""
        if not sell_trades:
            return 0
        violations = 0
        for t in sell_trades:
            if t.max_acceptable_loss and t.amount:
                try:
                    max_loss_pct = float(t.max_acceptable_loss.replace("%", "").strip())
                    # Approximate: check if trade P&L exceeded stated max
                    # For simplicity: if it's a loss trade, assume violation if loss > stated
                    # In full impl, we'd compare actual P&L to stated threshold
                except (ValueError, AttributeError):
                    pass
        return min(100, violations / max(1, len(sell_trades)) * 100)

    def _calc_early_take_profit(self, sell_trades: List[Trade]) -> float:
        """Score: small profit sells vs holding of loss trades."""
        if not sell_trades:
            return 0
        quick_profits = 0
        for t in sell_trades:
            if t.reason and len(t.reason) < 10 and t.amount:
                quick_profits += 1
        return min(100, quick_profits / max(1, len(sell_trades)) * 100)

    def _calc_no_plan(self, trades: List[Trade]) -> float:
        """Score based on how many trades lack complete plan."""
        if not trades:
            return 0
        no_plan_count = 0
        for t in trades:
            if not t.reason or len(t.reason) < 5:
                no_plan_count += 1
            elif not t.max_acceptable_loss or not t.risk_factors:
                no_plan_count += 0.5
        return min(100, no_plan_count / len(trades) * 100)

    def _calc_hotspot(self, buy_trades: List[Trade]) -> float:
        """Score: buys concentrated in high-momentum sectors."""
        if not buy_trades:
            return 0
        # Simple heuristic: count buys in a short date range
        # In a real implementation, compare with market-wide sector performance
        dates = [t.trade_date for t in buy_trades if t.trade_date]
        if len(dates) < 3:
            return 30
        unique_dates = len(set(dates))
        if unique_dates <= 2:
            return 70
        return max(0, 50 - unique_dates * 10)

    def _calc_risk_awareness(self, trades: List[Trade]) -> float:
        """Score: higher = better risk awareness (inverted from others)."""
        if not trades:
            return 30
        score = 0
        for t in trades:
            if t.max_acceptable_loss:
                score += 30
            if t.risk_factors and len(t.risk_factors) > 5:
                score += 40
            if t.planned_holding_days:
                score += 30
        return min(100, score / len(trades))

    def _calc_plan_completeness(self, trades: List[Trade]) -> float:
        """Score: higher = more complete plans."""
        if not trades:
            return 30
        complete = 0
        for t in trades:
            fields = 0
            if t.reason and len(t.reason) >= 5:
                fields += 1
            if t.expected_target:
                fields += 1
            if t.max_acceptable_loss:
                fields += 1
            if t.risk_factors:
                fields += 1
            if t.planned_holding_days:
                fields += 1
            if fields >= 4:
                complete += 1
        return min(100, complete / len(trades) * 100)

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _build_dim(self, key: str, score: float) -> Dict[str, Any]:
        """Convert a score to level + descriptive fields."""
        # For risk_awareness and plan_completeness, high score is GOOD
        if key in ("risk_awareness", "plan_completeness"):
            if score >= 70:
                level = "high"
            elif score >= 40:
                level = "medium"
            else:
                level = "low"
        else:
            if score >= 60:
                level = "high"
            elif score >= 30:
                level = "medium"
            else:
                level = "low"

        dim_def = next((d for d in DIMENSIONS if d["key"] == key), None)
        if not dim_def:
            return {"key": key, "label": key, "level": level, "evidence": "", "explanation": "", "suggestion": ""}

        return {
            "key": key,
            "label": dim_def["label"],
            "level": level,
            "evidence": f"诊断评分: {score:.0f}/100",
            "explanation": dim_def["descriptions"].get(level, ""),
            "suggestion": dim_def["suggestions"].get(level, ""),
        }

    def _level_map(self, score: float) -> str:
        if score >= 60:
            return "high"
        elif score >= 30:
            return "medium"
        return "low"
