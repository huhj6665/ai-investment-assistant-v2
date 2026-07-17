"""Stock and quote endpoints."""

from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from models.base import Stock, StockDailyQuote
from services.akshare_service import get_stock_list, get_stock_daily_quotes, get_stock_info

router = APIRouter(prefix="/api", tags=["stocks"])


@router.get("/stocks")
def list_stocks(db: Session = Depends(get_db)):
    stocks = db.query(Stock).filter(Stock.is_active == True).all()
    if not stocks:
        return get_stock_list()
    return [{"code": s.code, "name": s.name, "market": s.market, "industry": s.industry,
             "area": s.area, "list_date": s.list_date.isoformat() if s.list_date else None,
             "is_active": s.is_active} for s in stocks]


@router.get("/stocks/{code}")
def get_stock(code: str, db: Session = Depends(get_db)):
    stock = db.query(Stock).filter(Stock.code == code).first()
    if not stock:
        info = get_stock_info(code)
        if not info:
            raise HTTPException(404, f"Stock {code} not found")
        return info
    return {"code": stock.code, "name": stock.name, "market": stock.market,
            "industry": stock.industry, "area": stock.area,
            "list_date": stock.list_date.isoformat() if stock.list_date else None,
            "is_active": stock.is_active}


@router.get("/stocks/{code}/quotes")
def get_stock_quotes(code: str, db: Session = Depends(get_db)):
    quotes = db.query(StockDailyQuote).filter(
        StockDailyQuote.stock_code == code
    ).order_by(StockDailyQuote.trade_date.asc()).all()
    return [_quote_to_dict(q) for q in quotes]


@router.post("/stocks/{code}/sync")
def sync_stock_quotes(code: str, start_date: str = Query(None), end_date: str = Query(None),
                      db: Session = Depends(get_db)):
    try:
        s = date.fromisoformat(start_date) if start_date else date(2020, 1, 1)
        e = date.fromisoformat(end_date) if end_date else date.today()
    except ValueError:
        raise HTTPException(400, "Invalid date format. Use YYYY-MM-DD.")

    quotes = get_stock_daily_quotes(code, s, e)
    inserted = 0
    for q in quotes:
        existing = db.query(StockDailyQuote).filter(
            StockDailyQuote.stock_code == code,
            StockDailyQuote.trade_date == q["trade_date"],
        ).first()
        if not existing:
            db.add(StockDailyQuote(**q))
            inserted += 1
    db.commit()
    return {"success": True, "message": f"Synced {inserted} new quotes for {code}", "synced_count": inserted}


@router.get("/stocks/{code}/visible-quotes")
def get_visible_quotes(code: str, date: str = Query(...), db: Session = Depends(get_db)):
    """CRITICAL: Returns quotes only up to the specified date — NEVER exposes future data."""
    try:
        cutoff = date.fromisoformat(date)
    except ValueError:
        raise HTTPException(400, "Invalid date format. Use YYYY-MM-DD.")

    stock = db.query(Stock).filter(Stock.code == code).first()
    quotes = db.query(StockDailyQuote).filter(
        StockDailyQuote.stock_code == code,
        StockDailyQuote.trade_date <= cutoff,
    ).order_by(StockDailyQuote.trade_date.asc()).all()

    return {
        "stock_code": code,
        "stock_name": stock.name if stock else code,
        "current_date": date,
        "quotes": [_quote_to_dict(q) for q in quotes],
        "total_days": len(quotes),
    }


def _quote_to_dict(q: StockDailyQuote) -> dict:
    return {
        "stock_code": q.stock_code,
        "trade_date": q.trade_date.isoformat() if q.trade_date else None,
        "open": q.open, "high": q.high, "low": q.low, "close": q.close,
        "pre_close": q.pre_close, "change_amount": q.change_amount,
        "change_percent": q.change_percent, "volume": q.volume,
        "amount": q.amount, "turnover_rate": q.turnover_rate,
    }
