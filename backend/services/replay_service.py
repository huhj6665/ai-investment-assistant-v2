"""
Historical replay service — the core training engine.

Responsibilities:
- Load training scenario
- Load real historical daily K-line data from DB
- Maintain current training date
- Return only visible data (up to current_date) — NEVER future data
- Advance to the next trading day
- Determine if training has ended
- Calculate account assets
- Generate account snapshots
- Return training state for the frontend
"""

import logging
from datetime import date, datetime
from typing import Optional, List, Dict, Any

from sqlalchemy.orm import Session
from models.base import (
    TrainingScenario, TrainingSession, Position, Trade,
    AccountSnapshot, SessionStatus, TradeType,
)
from schemas.base import TrainingState, StockQuote

logger = logging.getLogger(__name__)


class ReplayService:
    """Encapsulates all replay logic for a training session."""

    def __init__(self, db: Session):
        self.db = db

    # ------------------------------------------------------------------
    # Start a session
    # ------------------------------------------------------------------

    def start_session(self, scenario_id: int, initial_cash: float = 100000.0) -> TrainingSession:
        """Create and start a new training session for the given scenario."""
        scenario = self.db.query(TrainingScenario).filter(
            TrainingScenario.id == scenario_id
        ).first()
        if not scenario:
            raise ValueError(f"Scenario {scenario_id} not found")

        # End any active session
        active = self.db.query(TrainingSession).filter(
            TrainingSession.status == SessionStatus.ACTIVE
        ).all()
        for s in active:
            s.status = SessionStatus.FINISHED
            s.finished_at = datetime.utcnow()
        self.db.flush()

        session = TrainingSession(
            scenario_id=scenario.id,
            initial_cash=initial_cash,
            current_cash=initial_cash,
            total_asset=initial_cash,
            current_date=scenario.start_date,
            current_day_index=0,
            status=SessionStatus.ACTIVE,
        )
        scenario.status = "active"
        scenario.current_date = scenario.start_date
        self.db.add(session)
        self.db.commit()
        self.db.refresh(session)

        # Create initial snapshot
        self._snapshot(session)
        return session

    # ------------------------------------------------------------------
    # Advance to next trading day
    # ------------------------------------------------------------------

    def next_day(self, session_id: int) -> TrainingSession:
        """Advance the session to the next trading day."""
        session = self._get_session(session_id)
        scenario = self.db.query(TrainingScenario).filter(
            TrainingScenario.id == session.scenario_id
        ).first()
        if not scenario:
            raise ValueError("Scenario not found")

        # Find next trading day after current_date
        next_date = self._next_trading_day(scenario.stock_code, session.current_date, scenario.end_date)
        if next_date is None:
            # No more trading days — finish
            self.finish_session(session_id)
            return self._get_session(session_id)

        session.current_date = next_date
        session.current_day_index += 1
        scenario.current_date = next_date

        # Recalculate positions at new date
        self._update_positions(session)

        # Snapshot
        self._snapshot(session)

        self.db.commit()
        self.db.refresh(session)
        return session

    # ------------------------------------------------------------------
    # Finish session
    # ------------------------------------------------------------------

    def finish_session(self, session_id: int) -> TrainingSession:
        """End the training session."""
        session = self._get_session(session_id)
        scenario = self.db.query(TrainingScenario).filter(
            TrainingScenario.id == session.scenario_id
        ).first()
        if scenario:
            scenario.status = "finished"

        session.status = SessionStatus.FINISHED
        session.finished_at = datetime.utcnow()

        # Final position update
        self._update_positions(session)
        self._snapshot(session)

        self.db.commit()
        self.db.refresh(session)
        return session

    # ------------------------------------------------------------------
    # Get training state (the key endpoint for frontend)
    # ------------------------------------------------------------------

    def get_state(self, session_id: int) -> Dict[str, Any]:
        """Return the full training state visible at current_date."""
        session = self._get_session(session_id)
        scenario = self.db.query(TrainingScenario).filter(
            TrainingScenario.id == session.scenario_id
        ).first()

        # CRITICAL: only return quotes up to current_date — NEVER future
        visible_quotes = self._get_visible_quotes(
            scenario.stock_code if scenario else None,
            session.current_date
        )

        # Total trading days
        total_days = self._count_trading_days(
            scenario.stock_code if scenario else None,
            scenario.start_date if scenario else session.current_date,
            scenario.end_date if scenario else session.current_date,
        )

        # Positions
        positions = self._get_positions(session)

        # Recent trades
        recent_trades = self._get_recent_trades(session)

        return {
            "session_id": session.id,
            "scenario_id": session.scenario_id,
            "scenario_name": scenario.name if scenario else "",
            "current_date": session.current_date.isoformat() if session.current_date else None,
            "current_day_index": session.current_day_index,
            "total_days": total_days,
            "initial_cash": session.initial_cash,
            "current_cash": session.current_cash,
            "total_asset": session.total_asset,
            "holding_value": session.holding_value or 0,
            "profit_loss": session.profit_loss or 0,
            "profit_loss_percent": session.profit_loss_percent or 0,
            "max_drawdown": session.max_drawdown or 0,
            "status": session.status.value if session.status else "active",
            "is_blind_mode": scenario.is_blind_mode if scenario else False,
            "visible_quotes": visible_quotes,
            "positions": positions,
            "recent_trades": recent_trades,
        }

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _get_session(self, session_id: int) -> TrainingSession:
        session = self.db.query(TrainingSession).filter(TrainingSession.id == session_id).first()
        if not session:
            raise ValueError(f"Session {session_id} not found")
        return session

    def _next_trading_day(self, stock_code: Optional[str], current: date, end: date) -> Optional[date]:
        """Find the next trading day with data after `current`."""
        from models.base import StockDailyQuote
        if not stock_code:
            return None
        q = self.db.query(StockDailyQuote.trade_date).filter(
            StockDailyQuote.stock_code == stock_code,
            StockDailyQuote.trade_date > current,
            StockDailyQuote.trade_date <= end,
        ).order_by(StockDailyQuote.trade_date.asc()).first()
        return q[0] if q else None

    def _count_trading_days(self, stock_code: Optional[str], start: date, end: date) -> int:
        from models.base import StockDailyQuote
        if not stock_code:
            return 0
        return self.db.query(StockDailyQuote).filter(
            StockDailyQuote.stock_code == stock_code,
            StockDailyQuote.trade_date >= start,
            StockDailyQuote.trade_date <= end,
        ).count()

    def _get_visible_quotes(self, stock_code: Optional[str], current_date: date) -> List[Dict]:
        """Return quotes only up to current_date — NEVER future data."""
        from models.base import StockDailyQuote
        if not stock_code:
            return []
        quotes = self.db.query(StockDailyQuote).filter(
            StockDailyQuote.stock_code == stock_code,
            StockDailyQuote.trade_date <= current_date,
        ).order_by(StockDailyQuote.trade_date.asc()).all()
        return [
            {
                "stock_code": q.stock_code,
                "trade_date": q.trade_date.isoformat() if q.trade_date else None,
                "open": q.open,
                "high": q.high,
                "low": q.low,
                "close": q.close,
                "pre_close": q.pre_close,
                "change_amount": q.change_amount,
                "change_percent": q.change_percent,
                "volume": q.volume,
                "amount": q.amount,
                "turnover_rate": q.turnover_rate,
            }
            for q in quotes
        ]

    def _get_positions(self, session: TrainingSession) -> List[Dict]:
        positions = self.db.query(Position).filter(
            Position.session_id == session.id,
            Position.quantity > 0,
        ).all()
        return [
            {
                "id": p.id,
                "stock_code": p.stock_code,
                "stock_name": p.stock_name,
                "industry": p.industry,
                "quantity": p.quantity,
                "available_quantity": p.available_quantity,
                "avg_cost": p.avg_cost,
                "current_price": p.current_price,
                "market_value": p.market_value,
                "floating_pnl": p.floating_pnl,
                "floating_pnl_percent": p.floating_pnl_percent,
                "buy_date": p.buy_date.isoformat() if p.buy_date else None,
            }
            for p in positions
        ]

    def _get_recent_trades(self, session: TrainingSession) -> List[Dict]:
        trades = self.db.query(Trade).filter(
            Trade.session_id == session.id
        ).order_by(Trade.created_at.desc()).limit(10).all()
        return [
            {
                "id": t.id,
                "stock_code": t.stock_code,
                "stock_name": t.stock_name,
                "trade_date": t.trade_date.isoformat() if t.trade_date else None,
                "trade_type": t.trade_type.value if t.trade_type else None,
                "price": t.price,
                "quantity": t.quantity,
                "amount": t.amount,
                "total_cost": t.total_cost,
                "reason": t.reason,
            }
            for t in trades
        ]

    def _update_positions(self, session: TrainingSession):
        """Mark-to-market all positions at current_date."""
        from models.base import StockDailyQuote
        positions = self.db.query(Position).filter(
            Position.session_id == session.id,
            Position.quantity > 0,
        ).all()

        total_holding = 0.0
        for pos in positions:
            # Get current price
            quote = self.db.query(StockDailyQuote).filter(
                StockDailyQuote.stock_code == pos.stock_code,
                StockDailyQuote.trade_date == session.current_date,
            ).first()
            if quote and quote.close:
                pos.current_price = quote.close
                pos.market_value = pos.quantity * quote.close
                pos.floating_pnl = pos.market_value - (pos.quantity * pos.avg_cost)
                if pos.avg_cost > 0:
                    pos.floating_pnl_percent = (pos.floating_pnl / (pos.quantity * pos.avg_cost)) * 100
            total_holding += pos.market_value or 0

        session.holding_value = total_holding
        session.total_asset = session.current_cash + total_holding
        session.profit_loss = session.total_asset - session.initial_cash
        if session.initial_cash > 0:
            session.profit_loss_percent = (session.profit_loss / session.initial_cash) * 100

    def _snapshot(self, session: TrainingSession):
        """Record an account snapshot for equity curve."""
        peak = session.initial_cash
        prev_snap = self.db.query(AccountSnapshot).filter(
            AccountSnapshot.session_id == session.id
        ).order_by(AccountSnapshot.snapshot_date.desc()).first()
        if prev_snap:
            peak = max(peak, prev_snap.total_asset or session.initial_cash)

        drawdown = 0.0
        if peak > 0 and session.total_asset:
            drawdown = (session.total_asset - peak) / peak * 100

        # Update max drawdown
        if drawdown < (session.max_drawdown or 0):
            session.max_drawdown = drawdown

        snap = AccountSnapshot(
            session_id=session.id,
            snapshot_date=session.current_date or date.today(),
            cash=session.current_cash,
            holding_value=session.holding_value or 0,
            total_asset=session.total_asset,
            cumulative_return=session.profit_loss_percent or 0,
            drawdown=drawdown,
        )
        self.db.add(snap)
        self.db.flush()
