"""Trade and order endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from datetime import date
from typing import Optional
from database import get_db
from models.base import Trade, TradeType
from schemas.base import TradeRequest
from services.trading_service import TradingService

router = APIRouter(prefix="/api", tags=["trades"])


@router.post("/trades/buy")
def buy(req: TradeRequest, db: Session = Depends(get_db)):
    """Execute simulated buy order."""
    if not req.reason or not req.reason.strip():
        raise HTTPException(400, "交易理由是必填项，请填写买入理由")
    if req.quantity % 100 != 0:
        raise HTTPException(400, "买入数量必须是100股整数倍")
    try:
        svc = TradingService(db)
        result = svc.buy(
            session_id=req.session_id,
            stock_code=req.stock_code,
            quantity=req.quantity,
            reason=req.reason,
            expected_target=req.expected_target,
            max_acceptable_loss=req.max_acceptable_loss,
            planned_holding_days=req.planned_holding_days,
            risk_factors=req.risk_factors,
        )
        return result
    except ValueError as e:
        raise HTTPException(400, str(e))


@router.post("/trades/sell")
def sell(req: TradeRequest, db: Session = Depends(get_db)):
    """Execute simulated sell order."""
    if not req.reason or not req.reason.strip():
        raise HTTPException(400, "交易理由是必填项，请填写卖出理由")
    if req.quantity % 100 != 0:
        raise HTTPException(400, "卖出数量必须是100股整数倍")
    try:
        svc = TradingService(db)
        result = svc.sell(
            session_id=req.session_id,
            stock_code=req.stock_code,
            quantity=req.quantity,
            reason=req.reason,
            expected_target=req.expected_target,
            max_acceptable_loss=req.max_acceptable_loss,
            planned_holding_days=req.planned_holding_days,
            risk_factors=req.risk_factors,
        )
        return result
    except ValueError as e:
        raise HTTPException(400, str(e))


@router.get("/trades")
def list_trades(
    scenario_id: Optional[int] = Query(None),
    stock_code: Optional[str] = Query(None),
    trade_type: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """List trades with optional filters."""
    q = db.query(Trade)
    if scenario_id:
        q = q.filter(Trade.scenario_id == scenario_id)
    if stock_code:
        q = q.filter(Trade.stock_code == stock_code)
    if trade_type:
        q = q.filter(Trade.trade_type == trade_type)
    if start_date:
        try:
            sd = date.fromisoformat(start_date)
            q = q.filter(Trade.trade_date >= sd)
        except ValueError:
            pass
    if end_date:
        try:
            ed = date.fromisoformat(end_date)
            q = q.filter(Trade.trade_date <= ed)
        except ValueError:
            pass

    trades = q.order_by(Trade.trade_date.desc(), Trade.created_at.desc()).limit(500).all()
    return [_trade_to_dict(t) for t in trades]


@router.get("/trades/{trade_id}")
def get_trade(trade_id: int, db: Session = Depends(get_db)):
    t = db.query(Trade).filter(Trade.id == trade_id).first()
    if not t:
        raise HTTPException(404, f"Trade {trade_id} not found")
    return _trade_to_dict(t)


@router.get("/orders")
def list_orders(
    scenario_id: Optional[int] = Query(None),
    stock_code: Optional[str] = Query(None),
    trade_type: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Alias for GET /api/trades with same filter options."""
    return list_trades(scenario_id, stock_code, trade_type, start_date, end_date, db)


def _trade_to_dict(t: Trade) -> dict:
    return {
        "id": t.id, "session_id": t.session_id, "scenario_id": t.scenario_id,
        "stock_code": t.stock_code, "stock_name": t.stock_name,
        "trade_date": t.trade_date.isoformat() if t.trade_date else None,
        "trade_type": t.trade_type.value if t.trade_type else None,
        "price": t.price, "quantity": t.quantity, "amount": t.amount,
        "fee": t.fee, "tax": t.tax, "total_cost": t.total_cost,
        "reason": t.reason, "expected_target": t.expected_target,
        "max_acceptable_loss": t.max_acceptable_loss,
        "planned_holding_days": t.planned_holding_days,
        "risk_factors": t.risk_factors,
        "is_plan_followed": t.is_plan_followed,
    }
