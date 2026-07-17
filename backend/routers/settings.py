"""System settings endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.base import SystemSetting
from schemas.base import SystemSettingsUpdate

router = APIRouter(prefix="/api", tags=["settings"])


@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    s = db.query(SystemSetting).first()
    if not s:
        s = SystemSetting()
        db.add(s)
        db.commit()
        db.refresh(s)
    return {
        "id": s.id,
        "initial_cash": s.initial_cash,
        "buy_fee_rate": s.buy_fee_rate,
        "sell_fee_rate": s.sell_fee_rate,
        "min_fee": s.min_fee,
        "stamp_tax_rate": s.stamp_tax_rate,
        "enable_t_plus_one": s.enable_t_plus_one,
        "enable_blind_mode": s.enable_blind_mode,
        "enable_ai_review": s.enable_ai_review,
    }


@router.put("/settings")
def update_settings(req: SystemSettingsUpdate, db: Session = Depends(get_db)):
    s = db.query(SystemSetting).first()
    if not s:
        s = SystemSetting()
        db.add(s)

    for field, value in req.dict(exclude_unset=True).items():
        setattr(s, field, value)

    db.commit()
    db.refresh(s)
    return {
        "id": s.id, "initial_cash": s.initial_cash,
        "buy_fee_rate": s.buy_fee_rate, "sell_fee_rate": s.sell_fee_rate,
        "min_fee": s.min_fee, "stamp_tax_rate": s.stamp_tax_rate,
        "enable_t_plus_one": s.enable_t_plus_one,
        "enable_blind_mode": s.enable_blind_mode,
        "enable_ai_review": s.enable_ai_review,
    }
