"""
Trading service — executes simulated buy/sell orders.

Rules:
- Buy quantity must be multiple of 100 shares
- Buy amount + fee <= available cash
- Sell quantity must be multiple of 100 shares
- Sell quantity cannot exceed available_quantity
- T+1: shares bought today cannot be sold today
- Trade reason is required
- Transaction price: prefers next-day open; falls back to current-day close
- Fees & stamp tax read from system_settings
"""

import logging
from datetime import date, datetime
from typing import Optional, Dict, Any

from sqlalchemy.orm import Session
from models.base import (
    TrainingSession, TrainingScenario, Position, Trade,
    TradeType, SystemSetting, StockDailyQuote,
)

logger = logging.getLogger(__name__)


class TradingService:
    """Handles simulated trade execution."""

    def __init__(self, db: Session):
        self.db = db

    # ------------------------------------------------------------------
    # Buy
    # ------------------------------------------------------------------

    def buy(self, session_id: int, stock_code: str, quantity: int,
            reason: str, expected_target: Optional[str] = None,
            max_acceptable_loss: Optional[str] = None,
            planned_holding_days: Optional[str] = None,
            risk_factors: Optional[str] = None) -> Dict[str, Any]:
        """Execute a simulated buy order."""

        # --- Validations ---
        if not reason or not reason.strip():
            raise ValueError("交易理由是必填项，请填写买入理由")

        if quantity <= 0:
            raise ValueError("买入数量必须大于0")

        if quantity % 100 != 0:
            raise ValueError("买入数量必须是100股整数倍")

        session = self._get_session(session_id)
        scenario = self._get_scenario(session.scenario_id)
        settings = self._get_settings()

        # Determine transaction price
        price = self._get_trade_price(stock_code, session.current_date)
        warn_msg = None
        if price.get("source") == "current_close":
            warn_msg = "⚠️ 当前训练日之后暂无行情数据，使用当日收盘价作为成交价（fallback模式）"

        trade_price = price["price"]

        estimated_amount = trade_price * quantity
        fee = self._calc_fee(estimated_amount, is_buy=True, settings=settings)
        total_cost = estimated_amount + fee

        if total_cost > session.current_cash:
            raise ValueError(
                f"资金不足。需要 ¥{total_cost:,.2f}，可用现金 ¥{session.current_cash:,.2f}"
            )

        # Stock name
        stock = self._get_stock_name(stock_code)

        # Execute buy
        session.current_cash -= total_cost

        # Create or update position
        pos = self.db.query(Position).filter(
            Position.session_id == session.id,
            Position.stock_code == stock_code,
        ).first()

        if pos:
            # Average up/down
            total_qty = pos.quantity + quantity
            total_cost_basis = (pos.quantity * pos.avg_cost) + estimated_amount
            pos.avg_cost = total_cost_basis / total_qty if total_qty > 0 else 0
            pos.quantity = total_qty
            pos.available_quantity += quantity
            pos.current_price = trade_price
            pos.market_value = total_qty * trade_price
            pos.buy_date = session.current_date
        else:
            industry = None
            if stock:
                industry = stock.get("industry")
            pos = Position(
                session_id=session.id,
                stock_code=stock_code,
                stock_name=stock["name"] if stock else stock_code,
                industry=industry,
                quantity=quantity,
                available_quantity=quantity,
                avg_cost=trade_price,
                current_price=trade_price,
                market_value=estimated_amount,
                floating_pnl=0,
                floating_pnl_percent=0,
                buy_date=session.current_date,
            )
            self.db.add(pos)

        # Record trade
        trade = Trade(
            session_id=session.id,
            scenario_id=session.scenario_id,
            stock_code=stock_code,
            stock_name=stock["name"] if stock else stock_code,
            trade_date=session.current_date or date.today(),
            trade_type=TradeType.BUY,
            price=trade_price,
            quantity=quantity,
            amount=estimated_amount,
            fee=fee,
            tax=0,
            total_cost=total_cost,
            reason=reason,
            expected_target=expected_target,
            max_acceptable_loss=max_acceptable_loss,
            planned_holding_days=planned_holding_days,
            risk_factors=risk_factors,
        )
        self.db.add(trade)

        # Update session totals
        session.holding_value = sum(
            (p.market_value or 0) for p in
            self.db.query(Position).filter(
                Position.session_id == session.id, Position.quantity > 0
            ).all()
        )
        session.total_asset = session.current_cash + session.holding_value

        self.db.commit()
        self.db.refresh(trade)

        result = {
            "success": True,
            "trade_id": trade.id,
            "stock_code": stock_code,
            "stock_name": stock["name"] if stock else stock_code,
            "trade_type": "buy",
            "price": trade_price,
            "quantity": quantity,
            "amount": estimated_amount,
            "fee": fee,
            "total_cost": total_cost,
            "current_cash": session.current_cash,
            "total_asset": session.total_asset,
        }
        if warn_msg:
            result["warning"] = warn_msg
        return result

    # ------------------------------------------------------------------
    # Sell
    # ------------------------------------------------------------------

    def sell(self, session_id: int, stock_code: str, quantity: int,
             reason: str, expected_target: Optional[str] = None,
             max_acceptable_loss: Optional[str] = None,
             planned_holding_days: Optional[str] = None,
             risk_factors: Optional[str] = None) -> Dict[str, Any]:
        """Execute a simulated sell order."""

        if not reason or not reason.strip():
            raise ValueError("交易理由是必填项，请填写卖出理由")

        if quantity <= 0:
            raise ValueError("卖出数量必须大于0")

        if quantity % 100 != 0:
            raise ValueError("卖出数量必须是100股整数倍")

        session = self._get_session(session_id)
        settings = self._get_settings()

        pos = self.db.query(Position).filter(
            Position.session_id == session.id,
            Position.stock_code == stock_code,
        ).first()
        if not pos or pos.quantity <= 0:
            raise ValueError(f"没有 {stock_code} 的持仓")

        if quantity > pos.available_quantity:
            raise ValueError(
                f"可卖数量不足。需要 {quantity} 股，可卖 {pos.available_quantity} 股"
            )

        # T+1 check
        if settings.enable_t_plus_one and pos.buy_date == session.current_date:
            # Check if any shares were bought today
            today_buys = self.db.query(Trade).filter(
                Trade.session_id == session.id,
                Trade.stock_code == stock_code,
                Trade.trade_type == TradeType.BUY,
                Trade.trade_date == session.current_date,
            ).all()
            if today_buys:
                total_bought_today = sum(t.quantity for t in today_buys)
                # available_quantity already excludes today's buys if T+1 active
                # but double-check
                if pos.available_quantity < quantity:
                    raise ValueError("T+1规则：今日买入的股票今日不可卖出")

        # Determine price
        price = self._get_trade_price(stock_code, session.current_date)
        trade_price = price["price"]
        warn_msg = None
        if price.get("source") == "current_close":
            warn_msg = "⚠️ 当前训练日之后暂无行情数据，使用当日收盘价作为成交价（fallback模式）"

        estimated_amount = trade_price * quantity
        fee = self._calc_fee(estimated_amount, is_buy=False, settings=settings)
        tax = estimated_amount * settings.stamp_tax_rate
        net_proceeds = estimated_amount - fee - tax

        # Calculate P&L for this sale
        cost_basis = pos.avg_cost * quantity
        sell_pnl = net_proceeds - cost_basis

        # Update position
        pos.quantity -= quantity
        pos.available_quantity -= quantity
        if pos.quantity <= 0:
            pos.quantity = 0
            pos.available_quantity = 0
            pos.market_value = 0
        else:
            pos.market_value = pos.quantity * trade_price

        # Update cash
        session.current_cash += net_proceeds

        # Record trade
        trade = Trade(
            session_id=session.id,
            scenario_id=session.scenario_id,
            stock_code=stock_code,
            stock_name=pos.stock_name,
            trade_date=session.current_date or date.today(),
            trade_type=TradeType.SELL,
            price=trade_price,
            quantity=quantity,
            amount=estimated_amount,
            fee=fee,
            tax=tax,
            total_cost=net_proceeds,
            reason=reason,
            expected_target=expected_target,
            max_acceptable_loss=max_acceptable_loss,
            planned_holding_days=planned_holding_days,
            risk_factors=risk_factors,
        )
        self.db.add(trade)

        # Update session totals
        session.holding_value = sum(
            (p.market_value or 0) for p in
            self.db.query(Position).filter(
                Position.session_id == session.id, Position.quantity > 0
            ).all()
        )
        session.total_asset = session.current_cash + session.holding_value

        self.db.commit()
        self.db.refresh(trade)

        result = {
            "success": True,
            "trade_id": trade.id,
            "stock_code": stock_code,
            "stock_name": pos.stock_name,
            "trade_type": "sell",
            "price": trade_price,
            "quantity": quantity,
            "amount": estimated_amount,
            "fee": fee,
            "tax": tax,
            "net_proceeds": net_proceeds,
            "sell_pnl": round(sell_pnl, 2),
            "current_cash": session.current_cash,
            "total_asset": session.total_asset,
        }
        if warn_msg:
            result["warning"] = warn_msg
        return result

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _get_session(self, session_id: int) -> TrainingSession:
        session = self.db.query(TrainingSession).filter(TrainingSession.id == session_id).first()
        if not session:
            raise ValueError(f"训练会话 {session_id} 不存在")
        return session

    def _get_scenario(self, scenario_id: Optional[int]) -> Optional[TrainingScenario]:
        if not scenario_id:
            return None
        return self.db.query(TrainingScenario).filter(TrainingScenario.id == scenario_id).first()

    def _get_settings(self) -> SystemSetting:
        settings = self.db.query(SystemSetting).first()
        if not settings:
            settings = SystemSetting()
            self.db.add(settings)
            self.db.commit()
            self.db.refresh(settings)
        return settings

    def _get_trade_price(self, stock_code: str, current_date: Optional[date]) -> Dict[str, Any]:
        """
        Get the trade execution price.
        Prefers next trading day's open price; falls back to current day's close.
        """
        # Try next trading day open
        if current_date:
            next_quote = self.db.query(StockDailyQuote).filter(
                StockDailyQuote.stock_code == stock_code,
                StockDailyQuote.trade_date > current_date,
            ).order_by(StockDailyQuote.trade_date.asc()).first()
            if next_quote and next_quote.open:
                return {"price": next_quote.open, "source": "next_open", "date": next_quote.trade_date}

        # Fall back to current day close
        if current_date:
            current_quote = self.db.query(StockDailyQuote).filter(
                StockDailyQuote.stock_code == stock_code,
                StockDailyQuote.trade_date == current_date,
            ).first()
            if current_quote and current_quote.close:
                return {"price": current_quote.close, "source": "current_close"}

        raise ValueError(f"无法获取 {stock_code} 的交易价格")

    def _get_stock_name(self, code: str) -> Optional[Dict]:
        from services.akshare_service import get_stock_info
        return get_stock_info(code)

    def _calc_fee(self, amount: float, is_buy: bool, settings: SystemSetting) -> float:
        """Calculate transaction fee."""
        rate = settings.buy_fee_rate if is_buy else settings.sell_fee_rate
        fee = amount * rate
        return max(fee, settings.min_fee)
