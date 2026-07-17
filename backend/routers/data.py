"""Data sync and initialization endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models.base import Stock, StockDailyQuote

router = APIRouter(prefix="/api", tags=["data"])


@router.post("/data/sync-stocks")
def sync_stocks(db: Session = Depends(get_db)):
    """Sync stock list from AkShare."""
    from services.akshare_service import get_stock_list
    try:
        stocks = get_stock_list()
        inserted = 0
        for s in stocks:
            existing = db.query(Stock).filter(Stock.code == s["code"]).first()
            if not existing:
                db.add(Stock(
                    code=s["code"], name=s.get("name", s["code"]),
                    market=s.get("market"), industry=s.get("industry"),
                    area=s.get("area"), is_active=s.get("is_active", True),
                ))
                inserted += 1
        db.commit()
        return {"success": True, "message": f"Synced {inserted} new stocks", "synced_count": inserted}
    except Exception as e:
        return {"success": False, "message": f"Sync failed: {e}", "error_detail": str(e), "synced_count": 0}


@router.post("/data/sync-quotes")
def sync_quotes(db: Session = Depends(get_db)):
    """Sync quotes for all active stocks."""
    from datetime import date, timedelta
    from services.akshare_service import get_stock_daily_quotes

    stocks = db.query(Stock).filter(Stock.is_active == True).all()
    end = date.today()
    start = end - timedelta(days=365)
    total = 0
    for s in stocks:
        try:
            quotes = get_stock_daily_quotes(s.code, start, end)
            for q in quotes:
                existing = db.query(StockDailyQuote).filter(
                    StockDailyQuote.stock_code == s.code,
                    StockDailyQuote.trade_date == q["trade_date"],
                ).first()
                if not existing:
                    db.add(StockDailyQuote(**q))
                    total += 1
        except Exception:
            pass
    db.commit()
    return {"success": True, "message": f"Synced {total} new quotes", "synced_count": total}


@router.post("/data/init-demo-data")
def init_demo_data(db: Session = Depends(get_db)):
    """Initialize demo data: stocks, quotes, scenarios, settings."""
    from scripts.init_db import (
        seed_system_settings, seed_stocks, seed_quotes, seed_scenarios, try_real_data
    )
    try:
        seed_system_settings(db)
        seed_stocks(db)
        seed_quotes(db)
        seed_scenarios(db)
        return {"success": True, "message": "Demo data initialized successfully"}
    except Exception as e:
        return {"success": False, "message": f"Init failed: {e}", "error_detail": str(e)}
