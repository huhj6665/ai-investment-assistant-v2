"""
Database Initialization Script

Creates all tables, seeds default settings, mock stocks, mock quotes,
and training scenarios. If AkShare is available, attempts to pull real data.

Usage:
    cd backend
    python scripts/init_db.py
"""

import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from datetime import date, timedelta
from database import init_db, SessionLocal
from models.base import (
    Stock, StockDailyQuote, TrainingScenario, SystemSetting,
    ScenarioType, Difficulty,
)
from config import settings


def seed_system_settings(db):
    """Insert default system settings if none exist."""
    existing = db.query(SystemSetting).first()
    if existing:
        print("[SKIP] System settings already exist.")
        return existing

    s = SystemSetting(
        initial_cash=100000.0,
        buy_fee_rate=0.0003,
        sell_fee_rate=0.0003,
        min_fee=5.0,
        stamp_tax_rate=0.0005,
        enable_t_plus_one=True,
        enable_blind_mode=False,
        enable_ai_review=True,
    )
    db.add(s)
    db.commit()
    print("[OK] Default system settings created.")
    return s


STOCK_LIST = [
    {"code": "600519", "name": "贵州茅台", "market": "sh", "industry": "白酒"},
    {"code": "300750", "name": "宁德时代", "market": "sz", "industry": "电池"},
    {"code": "002594", "name": "比亚迪",   "market": "sz", "industry": "汽车整车"},
    {"code": "600036", "name": "招商银行", "market": "sh", "industry": "银行"},
    {"code": "600030", "name": "中信证券", "market": "sh", "industry": "证券"},
    {"code": "300059", "name": "东方财富", "market": "sz", "industry": "证券"},
    {"code": "000858", "name": "五粮液",   "market": "sz", "industry": "白酒"},
    {"code": "601318", "name": "中国平安", "market": "sh", "industry": "保险"},
    {"code": "002415", "name": "海康威视", "market": "sz", "industry": "安防"},
    {"code": "000333", "name": "美的集团", "market": "sz", "industry": "家电"},
]


def seed_stocks(db):
    """Insert base stock records if table is empty."""
    existing = db.query(Stock).count()
    if existing > 0:
        print(f"[SKIP] {existing} stocks already exist.")
        return

    for s in STOCK_LIST:
        stock = Stock(
            code=s["code"],
            name=s["name"],
            market=s["market"],
            industry=s["industry"],
            is_active=True,
        )
        db.add(stock)
    db.commit()
    print(f"[OK] {len(STOCK_LIST)} stocks seeded.")


def seed_quotes(db):
    """Generate mock historical daily quotes for all stocks."""
    existing = db.query(StockDailyQuote).count()
    if existing > 100:
        print(f"[SKIP] {existing} quotes already exist.")
        return

    import random
    rng = random.Random(42)

    end_date = date.today()
    start_date = end_date - timedelta(days=365 * 2)  # ~2 years

    total = 0
    for s in STOCK_LIST:
        code = s["code"]
        rng_stock = random.Random(hash(code) + 42)
        price = rng_stock.uniform(15, 250)
        current = start_date
        while current <= end_date:
            if current.weekday() < 5:  # skip weekends
                change_pct = rng_stock.gauss(0, 2.2)
                close = round(price * (1 + change_pct / 100), 2)
                open_ = round(close * (1 + rng_stock.uniform(-0.015, 0.015)), 2)
                high = round(max(open_, close) * (1 + abs(rng_stock.uniform(0, 0.025))), 2)
                low = round(min(open_, close) * (1 - abs(rng_stock.uniform(0, 0.025))), 2)
                volume = int(abs(rng_stock.gauss(15_000_000, 8_000_000)))
                amount = round(close * volume, 2)

                q = StockDailyQuote(
                    stock_code=code,
                    trade_date=current,
                    open=open_,
                    high=high,
                    low=low,
                    close=close,
                    pre_close=price,
                    change_amount=round(close - price, 2),
                    change_percent=round(change_pct, 2),
                    volume=volume,
                    amount=amount,
                    turnover_rate=round(rng_stock.uniform(0.1, 6.0), 2),
                )
                db.add(q)
                total += 1
                price = close
            current += timedelta(days=1)

        # Commit per stock to avoid huge transactions
        db.commit()
        print(f"  [OK] {code} {s['name']}: quotes generated.")

    print(f"[OK] {total} total quotes seeded across {len(STOCK_LIST)} stocks.")


SCENARIO_DEFS = [
    {
        "name": "贵州茅台 — 震荡行情训练",
        "scenario_type": ScenarioType.RANGE_BOUND,
        "description": "在贵州茅台近一年的震荡行情中练习仓位控制和波段操作判断。市场方向不明确时如何管理持仓？",
        "training_goal": "学会在震荡市中保持耐心，避免频繁交易，合理控制仓位。",
        "difficulty": Difficulty.BASIC,
        "stock_code": "600519",
        "stock_name": "贵州茅台",
        "industry": "白酒",
        "start_offset": -365,
        "end_offset": -30,
        "is_blind_mode": False,
    },
    {
        "name": "宁德时代 — 热点追涨风险训练",
        "scenario_type": ScenarioType.HOT_CHASE,
        "description": "新能源板块波动剧烈，本场景模拟在行业热点期如何避免追高买入。你将面对短期快速上涨后的决策困境。",
        "training_goal": "识别追涨冲动，学习在短期上涨后冷静评估风险，避免情绪化交易。",
        "difficulty": Difficulty.INTERMEDIATE,
        "stock_code": "300750",
        "stock_name": "宁德时代",
        "industry": "电池",
        "start_offset": -300,
        "end_offset": -30,
        "is_blind_mode": False,
    },
    {
        "name": "比亚迪 — 仓位控制训练",
        "scenario_type": ScenarioType.POSITION_CONTROL,
        "description": "本场景要求你在比亚迪的较大波动中管理仓位，练习分批建仓和减仓技巧。",
        "training_goal": "掌握仓位管理的基本原则，练习分批操作，避免一次性满仓。",
        "difficulty": Difficulty.INTERMEDIATE,
        "stock_code": "002594",
        "stock_name": "比亚迪",
        "industry": "汽车整车",
        "start_offset": -400,
        "end_offset": -30,
        "is_blind_mode": False,
    },
    {
        "name": "招商银行 — 市场下跌训练",
        "scenario_type": ScenarioType.MARKET_DOWN,
        "description": "模拟银行板块在整体市场回调期间的表现，练习在下跌环境中控制风险和止损。",
        "training_goal": "在市场下跌中学会控制回撤、执行止损纪律，保持理性不恐慌。",
        "difficulty": Difficulty.INTERMEDIATE,
        "stock_code": "600036",
        "stock_name": "招商银行",
        "industry": "银行",
        "start_offset": -280,
        "end_offset": -30,
        "is_blind_mode": False,
    },
    {
        "name": "中信证券 — 高位放量风险训练",
        "scenario_type": ScenarioType.HIGH_VOLUME_RISK,
        "description": "证券板块在放量上涨后往往伴随较大波动，本场景训练在高位放量时的风险识别能力。",
        "training_goal": "识别高位放量的风险信号，学会在量价异常时采取防御措施。",
        "difficulty": Difficulty.ADVANCED,
        "stock_code": "600030",
        "stock_name": "中信证券",
        "industry": "证券",
        "start_offset": -300,
        "end_offset": -30,
        "is_blind_mode": True,
    },
    {
        "name": "东方财富 — 利好兑现训练",
        "scenario_type": ScenarioType.GOOD_NEWS_FADE,
        "description": "练习在利好消息公布后判断市场反应，区分'利好出尽是利空'和真正的趋势延续。",
        "training_goal": "学习分析消息面与股价的关系，避免在利好公布后盲目追入。",
        "difficulty": Difficulty.ADVANCED,
        "stock_code": "300059",
        "stock_name": "东方财富",
        "industry": "证券",
        "start_offset": -240,
        "end_offset": -30,
        "is_blind_mode": False,
    },
    {
        "name": "五粮液 — 止损纪律训练",
        "scenario_type": ScenarioType.STOP_LOSS,
        "description": "通过五粮液的特定波动区间，训练严格的止损执行能力。",
        "training_goal": "建立止损纪律，学会在预设的亏损范围内果断止损。",
        "difficulty": Difficulty.BASIC,
        "stock_code": "000858",
        "stock_name": "五粮液",
        "industry": "白酒",
        "start_offset": -350,
        "end_offset": -30,
        "is_blind_mode": False,
    },
    {
        "name": "中国平安 — 财报反应训练",
        "scenario_type": ScenarioType.EARNINGS_REACTION,
        "description": "模拟财报发布前后的股价波动，练习基于基本面信息做出理性的交易决策。",
        "training_goal": "学会阅读财报关键指标，在财报发布后理性分析而非情绪化反应。",
        "difficulty": Difficulty.INTERMEDIATE,
        "stock_code": "601318",
        "stock_name": "中国平安",
        "industry": "保险",
        "start_offset": -300,
        "end_offset": -30,
        "is_blind_mode": False,
    },
]


def seed_scenarios(db):
    """Insert training scenarios."""
    existing = db.query(TrainingScenario).count()
    if existing > 0:
        print(f"[SKIP] {existing} scenarios already exist.")
        return

    today = date.today()
    for s in SCENARIO_DEFS:
        scenario = TrainingScenario(
            name=s["name"],
            scenario_type=s["scenario_type"],
            description=s["description"],
            training_goal=s["training_goal"],
            difficulty=s["difficulty"],
            stock_code=s["stock_code"],
            stock_name=s["stock_name"],
            industry=s["industry"],
            start_date=today + timedelta(days=s["start_offset"]),
            end_date=today + timedelta(days=s["end_offset"]),
            is_blind_mode=s["is_blind_mode"],
            status="ready",
        )
        db.add(scenario)
    db.commit()
    print(f"[OK] {len(SCENARIO_DEFS)} training scenarios seeded.")


def try_real_data():
    """Attempt to pull real data from AkShare for key stocks."""
    try:
        from services.akshare_service import get_stock_daily_quotes
        db = SessionLocal()

        today = date.today()
        start = today - timedelta(days=365)

        for s in STOCK_LIST[:6]:  # First 6 stocks
            code = s["code"]
            # Check if real quotes already exist
            count = db.query(StockDailyQuote).filter(
                StockDailyQuote.stock_code == code
            ).count()
            if count > 100:
                print(f"  [SKIP] {code} already has {count} quotes.")
                continue

            try:
                quotes = get_stock_daily_quotes(code, start, today)
                real_count = 0
                for q in quotes:
                    existing = db.query(StockDailyQuote).filter(
                        StockDailyQuote.stock_code == code,
                        StockDailyQuote.trade_date == q["trade_date"],
                    ).first()
                    if not existing:
                        db.add(StockDailyQuote(**q))
                        real_count += 1
                db.commit()
                print(f"  [OK] {code} {s['name']}: {real_count} real quotes pulled.")
            except Exception as exc:
                print(f"  [WARN] {code} real data failed: {exc}")

        db.close()
    except ImportError:
        print("[INFO] AkShare not installed — skipping real data pull.")
    except Exception as exc:
        print(f"[WARN] Real data pull error: {exc}")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    print("=" * 60)
    print("  A股模拟投资靶场 — 数据库初始化")
    print("=" * 60)
    print(f"  Database: {settings.MYSQL_HOST}:{settings.MYSQL_PORT}/{settings.MYSQL_DATABASE}")
    print()

    # 1. Create tables
    print("[1/5] Creating database tables...")
    try:
        init_db()
        print("[OK] Tables created (or already exist).")
    except Exception as exc:
        err_str = str(exc)
        print(f"[ERROR] Failed to create tables: {exc}")
        print()

        # Provide specific guidance based on the error
        if "2003" in err_str or "Can't connect to MySQL" in err_str:
            print("=" * 60)
            print("  ❌ MySQL 服务未运行或无法连接")
            print("=" * 60)
            print(f"  配置的地址: {settings.MYSQL_HOST}:{settings.MYSQL_PORT}")
            print()
            print("  请检查：")
            print("  1. MySQL 服务是否已启动")
            print("     Windows: 服务管理器 → MySQL80 → 启动")
            print("     macOS:   brew services start mysql")
            print("     Linux:   sudo systemctl start mysql")
            print("  2. .env 中 MYSQL_HOST 和 MYSQL_PORT 是否正确")
            print("  3. 防火墙是否阻止了 3306 端口")
        elif "1049" in err_str or "Unknown database" in err_str:
            print("=" * 60)
            print("  ❌ 数据库不存在")
            print("=" * 60)
            print(f"  需要手动创建数据库: {settings.MYSQL_DATABASE}")
            print()
            print("  请执行以下 SQL（MySQL 命令行或 Workbench）：")
            print(f"  CREATE DATABASE IF NOT EXISTS {settings.MYSQL_DATABASE}")
            print("    CHARACTER SET utf8mb4")
            print("    COLLATE utf8mb4_unicode_ci;")
        elif "1045" in err_str or "Access denied" in err_str:
            print("=" * 60)
            print("  ❌ MySQL 用户名或密码错误")
            print("=" * 60)
            print(f"  当前用户: {settings.MYSQL_USER}")
            print("  请检查 .env 中 MYSQL_USER 和 MYSQL_PASSWORD 是否正确")
        else:
            print("  常见原因：")
            print("  1. MySQL 服务未运行")
            print("  2. 数据库不存在（需要手动创建）")
            print(f"     CREATE DATABASE IF NOT EXISTS {settings.MYSQL_DATABASE} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;")
            print("  3. .env 中数据库连接信息不正确")

        print()
        sys.exit(1)

    db = SessionLocal()
    try:
        # 2. System settings
        print("\n[2/5] Seeding system settings...")
        seed_system_settings(db)

        # 3. Stocks
        print("\n[3/5] Seeding stocks...")
        seed_stocks(db)

        # 4. Quotes (mock)
        print("\n[4/5] Seeding historical quotes (mock data)...")
        print("  This may take a minute for 2 years of daily data across 10 stocks...")
        seed_quotes(db)

        # 5. Scenarios
        print("\n[5/5] Seeding training scenarios...")
        seed_scenarios(db)

        print("\n" + "=" * 60)
        print("  Database initialization COMPLETE!")
        print("=" * 60)

        # Optionally try real data
        print("\n[EXTRA] Attempting to pull real data from AkShare...")
        try_real_data()

    finally:
        db.close()

    print("\nDone. You can now start the API server:")
    print("  python -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload")
    print()


if __name__ == "__main__":
    main()
