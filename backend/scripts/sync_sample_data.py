"""
Sync Sample Data Script

Pulls real historical daily quotes from AkShare for key A-stocks:
  贵州茅台 (600519), 宁德时代 (300750), 比亚迪 (002594),
  招商银行 (600036), 中信证券 (600030), 东方财富 (300059)

Pulls approximately 1-3 years of daily data and stores in MySQL.
If AkShare is unavailable or fails, falls back to mock data.

Usage:
    cd backend
    python scripts/sync_sample_data.py
"""

import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from datetime import date, timedelta
from database import SessionLocal, init_db
from models.base import Stock, StockDailyQuote

TARGET_STOCKS = [
    {"code": "600519", "name": "贵州茅台"},
    {"code": "300750", "name": "宁德时代"},
    {"code": "002594", "name": "比亚迪"},
    {"code": "600036", "name": "招商银行"},
    {"code": "600030", "name": "中信证券"},
    {"code": "300059", "name": "东方财富"},
]


def sync_stock_quotes(db, code: str, name: str, start_date: date, end_date: date):
    """Sync quotes for a single stock. Uses AkShare if available, mock otherwise."""

    # Ensure stock record exists
    stock = db.query(Stock).filter(Stock.code == code).first()
    if not stock:
        stock = Stock(code=code, name=name, market="sh" if code.startswith("6") else "sz")
        db.add(stock)
        db.commit()

    from services.akshare_service import get_stock_daily_quotes

    print(f"  Fetching {code} {name} ({start_date} → {end_date})...")

    try:
        quotes = get_stock_daily_quotes(code, start_date, end_date)
    except Exception as exc:
        print(f"  [ERROR] AkShare call failed for {code}: {exc}")
        return 0

    inserted = 0
    skipped = 0

    for q in quotes:
        td = q.get("trade_date")
        if not td:
            continue
        # Check if this quote already exists
        existing = db.query(StockDailyQuote).filter(
            StockDailyQuote.stock_code == code,
            StockDailyQuote.trade_date == td,
        ).first()
        if existing:
            # Update
            for field in ["open", "high", "low", "close", "pre_close",
                          "change_amount", "change_percent", "volume", "amount", "turnover_rate"]:
                if q.get(field) is not None:
                    setattr(existing, field, q[field])
            skipped += 1
        else:
            db.add(StockDailyQuote(**q))
            inserted += 1

    db.commit()
    print(f"    → {inserted} new, {skipped} updated/skipped")
    return inserted


def main():
    print("=" * 60)
    print("  A股模拟投资靶场 — 样本数据同步")
    print("=" * 60)
    print()

    # Ensure tables exist
    init_db()

    db = SessionLocal()
    end_date = date.today()
    start_date = end_date - timedelta(days=365 * 3)  # ~3 years

    total = 0
    try:
        for stock in TARGET_STOCKS:
            n = sync_stock_quotes(db, stock["code"], stock["name"], start_date, end_date)
            total += n

        print()
        print(f"[OK] Sync complete. {total} new quotes inserted across {len(TARGET_STOCKS)} stocks.")
        print()

        # Print summary
        for stock in TARGET_STOCKS:
            count = db.query(StockDailyQuote).filter(
                StockDailyQuote.stock_code == stock["code"]
            ).count()
            print(f"  {stock['code']} {stock['name']}: {count} quotes in DB")

    finally:
        db.close()

    print()
    print("Done.")
    print()


if __name__ == "__main__":
    main()
