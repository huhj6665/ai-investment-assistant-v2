"""
Review service — generates trading review reports.

Calculates:
- Total return, max drawdown
- Trade count, win count, loss count, win rate
- Avg profit, avg loss, max single profit, max single loss
- Avg holding days, plan completion rate
- Equity curve, drawdown curve
- P&L distribution
"""

import logging
from datetime import date
from typing import Optional, List, Dict, Any

from sqlalchemy.orm import Session
from models.base import (
    TrainingSession, Trade, TradeType, Position,
    AccountSnapshot, ReviewReport,
)

logger = logging.getLogger(__name__)


class ReviewService:
    """Generates quantitative review reports."""

    def __init__(self, db: Session):
        self.db = db

    def generate_review(self, session_id: int) -> Dict[str, Any]:
        """Generate full review report for a session."""
        session = self.db.query(TrainingSession).filter(
            TrainingSession.id == session_id
        ).first()
        if not session:
            raise ValueError(f"Session {session_id} not found")

        trades = self.db.query(Trade).filter(
            Trade.session_id == session_id
        ).all()

        sell_trades = [t for t in trades if t.trade_type == TradeType.SELL]

        # --- Basic metrics ---
        total_return = session.profit_loss_percent or 0
        max_dd = session.max_drawdown or 0
        trade_count = len(trades)

        # Separate completed round-trips (buy-sell pairs)
        # For simplicity, analyze sell trades for P&L
        win_trades = []
        loss_trades = []
        for t in sell_trades:
            # Find corresponding buy
            buy = self.db.query(Trade).filter(
                Trade.session_id == session_id,
                Trade.stock_code == t.stock_code,
                Trade.trade_type == TradeType.BUY,
                Trade.trade_date <= t.trade_date,
            ).order_by(Trade.trade_date.desc()).first()
            if buy:
                pnl = (t.price - buy.price) * t.quantity - t.fee - t.tax - buy.fee
                if pnl > 0:
                    win_trades.append({"trade": t, "pnl": pnl})
                else:
                    loss_trades.append({"trade": t, "pnl": pnl})

        win_count = len(win_trades)
        loss_count = len(loss_trades)
        win_rate = (win_count / (win_count + loss_count) * 100) if (win_count + loss_count) > 0 else 0

        avg_profit = sum(w["pnl"] for w in win_trades) / len(win_trades) if win_trades else 0
        avg_loss = sum(l["pnl"] for l in loss_trades) / len(loss_trades) if loss_trades else 0
        max_single_profit = max((w["pnl"] for w in win_trades), default=0)
        max_single_loss = min((l["pnl"] for l in loss_trades), default=0)

        # Avg holding days
        holding_days_list = []
        for t in sell_trades:
            buy = self.db.query(Trade).filter(
                Trade.session_id == session_id,
                Trade.stock_code == t.stock_code,
                Trade.trade_type == TradeType.BUY,
                Trade.trade_date < t.trade_date,
            ).order_by(Trade.trade_date.desc()).first()
            if buy and buy.trade_date and t.trade_date:
                days = (t.trade_date - buy.trade_date).days
                holding_days_list.append(days)

        avg_holding_days = sum(holding_days_list) / len(holding_days_list) if holding_days_list else 0

        # Plan completion rate
        planned = sum(1 for t in trades if t.reason and len(t.reason) >= 5)
        plan_rate = (planned / len(trades) * 100) if trades else 0

        # --- Equity curve from snapshots ---
        snapshots = self.db.query(AccountSnapshot).filter(
            AccountSnapshot.session_id == session_id
        ).order_by(AccountSnapshot.snapshot_date.asc()).all()

        equity_curve = [
            {
                "date": s.snapshot_date.isoformat() if s.snapshot_date else None,
                "total_asset": s.total_asset,
                "cumulative_return": s.cumulative_return,
                "drawdown": s.drawdown,
            }
            for s in snapshots
        ]

        # --- P&L distribution ---
        pnl_values = [w["pnl"] for w in win_trades] + [l["pnl"] for l in loss_trades]

        # --- Trade frequency ---
        trade_dates = {}
        for t in trades:
            if t.trade_date:
                ds = t.trade_date.isoformat()
                trade_dates[ds] = trade_dates.get(ds, 0) + 1

        # --- Sector concentration ---
        sector_values: Dict[str, float] = {}
        positions = self.db.query(Position).filter(
            Position.session_id == session_id
        ).all()
        for p in positions:
            ind = p.industry or "其他"
            sector_values[ind] = sector_values.get(ind, 0) + (p.market_value or 0)

        # --- Build result ---
        review_data = {
            "session_id": session_id,
            "scenario_id": session.scenario_id,
            "total_return": round(total_return, 2),
            "max_drawdown": round(max_dd, 2),
            "trade_count": trade_count,
            "win_count": win_count,
            "loss_count": loss_count,
            "win_rate": round(win_rate, 2),
            "avg_profit": round(avg_profit, 2),
            "avg_loss": round(avg_loss, 2),
            "max_single_profit": round(max_single_profit, 2),
            "max_single_loss": round(max_single_loss, 2),
            "avg_holding_days": round(avg_holding_days, 1),
            "plan_completion_rate": round(plan_rate, 2),
            "equity_curve": equity_curve,
            "pnl_distribution": pnl_values,
            "trade_frequency": trade_dates,
            "sector_concentration": sector_values,
            "positions": [
                {
                    "stock_code": p.stock_code,
                    "stock_name": p.stock_name,
                    "industry": p.industry,
                    "quantity": p.quantity,
                    "avg_cost": p.avg_cost,
                    "current_price": p.current_price,
                    "market_value": p.market_value,
                    "floating_pnl": p.floating_pnl,
                    "floating_pnl_percent": p.floating_pnl_percent,
                }
                for p in positions if p.quantity > 0
            ],
        }

        # Persist to DB
        report = ReviewReport(
            session_id=session_id,
            scenario_id=session.scenario_id,
            total_return=review_data["total_return"],
            max_drawdown=review_data["max_drawdown"],
            trade_count=trade_count,
            win_count=win_count,
            loss_count=loss_count,
            win_rate=review_data["win_rate"],
            avg_profit=review_data["avg_profit"],
            avg_loss=review_data["avg_loss"],
            max_single_profit=review_data["max_single_profit"],
            max_single_loss=review_data["max_single_loss"],
            avg_holding_days=review_data["avg_holding_days"],
            plan_completion_rate=review_data["plan_completion_rate"],
            review_json=review_data,
        )
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)

        review_data["report_id"] = report.id
        return review_data

    def get_summary(self) -> Optional[Dict[str, Any]]:
        """Get the most recent review summary."""
        report = self.db.query(ReviewReport).order_by(
            ReviewReport.created_at.desc()
        ).first()
        if not report:
            return None
        return {
            "total_return": report.total_return,
            "max_drawdown": report.max_drawdown,
            "trade_count": report.trade_count,
            "win_count": report.win_count,
            "loss_count": report.loss_count,
            "win_rate": report.win_rate,
            "avg_profit": report.avg_profit,
            "avg_loss": report.avg_loss,
            "max_single_profit": report.max_single_profit,
            "max_single_loss": report.max_single_loss,
            "avg_holding_days": report.avg_holding_days,
            "plan_completion_rate": report.plan_completion_rate,
        }
