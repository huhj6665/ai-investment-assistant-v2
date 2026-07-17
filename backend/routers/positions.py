"""Position endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.base import TrainingSession, Position, SessionStatus

router = APIRouter(prefix="/api", tags=["positions"])


@router.get("/positions")
def list_positions(db: Session = Depends(get_db)):
    """List positions for the current active session."""
    session = db.query(TrainingSession).filter(
        TrainingSession.status == SessionStatus.ACTIVE
    ).order_by(TrainingSession.updated_at.desc()).first()

    if not session:
        session = db.query(TrainingSession).order_by(TrainingSession.updated_at.desc()).first()

    if not session:
        return []

    positions = db.query(Position).filter(
        Position.session_id == session.id,
        Position.quantity > 0,
    ).all()

    return [_pos_to_dict(p) for p in positions]


@router.get("/positions/{stock_code}")
def get_position(stock_code: str, db: Session = Depends(get_db)):
    """Get specific position in active session."""
    session = db.query(TrainingSession).filter(
        TrainingSession.status == SessionStatus.ACTIVE
    ).order_by(TrainingSession.updated_at.desc()).first()

    if not session:
        raise HTTPException(404, "No active session")

    pos = db.query(Position).filter(
        Position.session_id == session.id,
        Position.stock_code == stock_code,
    ).first()

    if not pos:
        raise HTTPException(404, f"No position for {stock_code}")
    return _pos_to_dict(pos)


def _pos_to_dict(p: Position) -> dict:
    return {
        "id": p.id, "session_id": p.session_id,
        "stock_code": p.stock_code, "stock_name": p.stock_name,
        "industry": p.industry,
        "quantity": p.quantity, "available_quantity": p.available_quantity,
        "avg_cost": p.avg_cost, "current_price": p.current_price,
        "market_value": p.market_value, "floating_pnl": p.floating_pnl,
        "floating_pnl_percent": p.floating_pnl_percent,
        "buy_date": p.buy_date.isoformat() if p.buy_date else None,
    }
