"""
AkShare data service.

Handles all interactions with AkShare for fetching A-stock data.
Falls back to mock data when AkShare is unavailable, the network fails,
or the API returns errors.

Can be replaced with Tushare / Wind / Choice in the future by swapping
this module — downstream services only depend on the returned dicts.
"""

import logging
from datetime import date, timedelta
from typing import Optional, List, Dict, Any

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Try to import akshare; gracefully degrade if not installed
# ---------------------------------------------------------------------------
try:
    import akshare as ak  # type: ignore
    _AK_AVAILABLE = True
except ImportError:
    _AK_AVAILABLE = False
    logger.warning("AkShare is not installed. All calls will use mock fallback data.")


# ---------------------------------------------------------------------------
# Mock data helpers
# ---------------------------------------------------------------------------

_MOCK_STOCKS = [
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


def _generate_mock_quotes(stock_code: str, start: date, end: date) -> List[Dict[str, Any]]:
    """Generate deterministic pseudo-historical daily quotes for demo purposes."""
    import random
    rng = random.Random(hash(stock_code) + hash(start.isoformat()))
    quotes = []
    price = rng.uniform(20, 200)
    current = start
    while current <= end:
        if current.weekday() < 5:  # skip weekends
            change_pct = rng.gauss(0, 2.0)
            close = round(price * (1 + change_pct / 100), 2)
            open_ = round(close * (1 + rng.uniform(-0.01, 0.01)), 2)
            high = round(max(open_, close) * (1 + abs(rng.uniform(0, 0.02))), 2)
            low = round(min(open_, close) * (1 - abs(rng.uniform(0, 0.02))), 2)
            volume = int(abs(rng.gauss(10_000_000, 5_000_000)))
            amount = round(close * volume, 2)
            quotes.append({
                "stock_code": stock_code,
                "trade_date": current,
                "open": open_,
                "high": high,
                "low": low,
                "close": close,
                "pre_close": price,
                "change_amount": round(close - price, 2),
                "change_percent": round(change_pct, 2),
                "volume": volume,
                "amount": amount,
                "turnover_rate": round(rng.uniform(0.1, 5.0), 2),
            })
            price = close
        current += timedelta(days=1)
    return quotes


def _generate_mock_index_quotes(index_code: str, start: date, end: date) -> List[Dict[str, Any]]:
    """Generate mock index quotes."""
    import random
    rng = random.Random(hash(index_code) + hash(start.isoformat()))
    quotes = []
    level = 3300 if "000001" in index_code else 10500
    current = start
    while current <= end:
        if current.weekday() < 5:
            change_pct = rng.gauss(0, 1.2)
            close = round(level * (1 + change_pct / 100), 2)
            open_ = round(close * (1 + rng.uniform(-0.008, 0.008)), 2)
            high = round(max(open_, close) * (1 + abs(rng.uniform(0, 0.015))), 2)
            low = round(min(open_, close) * (1 - abs(rng.uniform(0, 0.015))), 2)
            quotes.append({
                "index_code": index_code,
                "trade_date": current,
                "open": open_,
                "high": high,
                "low": low,
                "close": close,
                "change_percent": round(change_pct, 2),
                "volume": int(abs(rng.gauss(200_000_000, 100_000_000))),
                "amount": round(close * 200_000_000, 2),
            })
            level = close
        current += timedelta(days=1)
    return quotes


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def get_stock_list() -> List[Dict[str, Any]]:
    """Return a list of A-stock basic info dicts."""
    if _AK_AVAILABLE:
        try:
            df = ak.stock_info_a_code_name()
            results = []
            for _, row in df.iterrows():
                results.append({
                    "code": str(row.get("code", "")).strip(),
                    "name": str(row.get("name", "")).strip(),
                    "market": "sh" if str(row.get("code", "")).startswith("6") else "sz",
                    "industry": None,
                    "area": None,
                    "list_date": None,
                    "is_active": True,
                })
            if results:
                return results
        except Exception as exc:
            logger.warning("AkShare stock list failed: %s. Using mock data.", exc)
    logger.info("Using mock stock list.")
    return _MOCK_STOCKS


def get_stock_daily_quotes(stock_code: str, start_date: date, end_date: date) -> List[Dict[str, Any]]:
    """Fetch daily quotes for a single stock."""
    if _AK_AVAILABLE:
        try:
            clean_code = stock_code.replace(".SH", "").replace(".SZ", "").replace(".BJ", "")
            df = ak.stock_zh_a_hist(
                symbol=clean_code,
                period="daily",
                start_date=start_date.strftime("%Y%m%d"),
                end_date=end_date.strftime("%Y%m%d"),
                adjust="qfq",
            )
            if df is not None and not df.empty:
                results = []
                for _, row in df.iterrows():
                    results.append({
                        "stock_code": stock_code,
                        "trade_date": _parse_date(row.get("日期")),
                        "open": _safe_float(row.get("开盘")),
                        "high": _safe_float(row.get("最高")),
                        "low": _safe_float(row.get("最低")),
                        "close": _safe_float(row.get("收盘")),
                        "pre_close": _safe_float(row.get("昨收")),
                        "change_amount": _safe_float(row.get("涨跌额")),
                        "change_percent": _safe_float(row.get("涨跌幅")),
                        "volume": _safe_int(row.get("成交量")),
                        "amount": _safe_float(row.get("成交额")),
                        "turnover_rate": _safe_float(row.get("换手率")),
                    })
                if results:
                    return results
        except Exception as exc:
            logger.warning("AkShare quotes for %s failed: %s. Using mock data.", stock_code, exc)
    logger.info("Using mock quotes for %s (%s → %s).", stock_code, start_date, end_date)
    return _generate_mock_quotes(stock_code, start_date, end_date)


def get_index_daily_quotes(index_code: str, start_date: date, end_date: date) -> List[Dict[str, Any]]:
    """Fetch daily quotes for a market index."""
    if _AK_AVAILABLE:
        try:
            df = ak.stock_zh_index_daily(symbol=index_code)
            if df is not None and not df.empty:
                results = []
                for _, row in df.iterrows():
                    td = _parse_date(row.get("date"))
                    if td and start_date <= td <= end_date:
                        results.append({
                            "index_code": index_code,
                            "trade_date": td,
                            "open": _safe_float(row.get("open")),
                            "high": _safe_float(row.get("high")),
                            "low": _safe_float(row.get("low")),
                            "close": _safe_float(row.get("close")),
                            "change_percent": None,
                            "volume": None,
                            "amount": None,
                        })
                if results:
                    return results
        except Exception as exc:
            logger.warning("AkShare index %s failed: %s. Using mock data.", index_code, exc)
    logger.info("Using mock index quotes for %s.", index_code)
    return _generate_mock_index_quotes(index_code, start_date, end_date)


def get_stock_info(stock_code: str) -> Optional[Dict[str, Any]]:
    """Get basic info for a single stock."""
    for stock in _MOCK_STOCKS:
        if stock["code"] == stock_code:
            return stock
    return {"code": stock_code, "name": stock_code, "market": "sh", "industry": None}


def get_industry_stocks(industry: str) -> List[Dict[str, Any]]:
    """Return stocks belonging to an industry. Mock only for now."""
    return [s for s in _MOCK_STOCKS if s.get("industry") == industry]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _parse_date(val: Any) -> Optional[date]:
    """Try to parse a variety of date formats."""
    if val is None:
        return None
    if isinstance(val, date):
        return val
    import datetime as dt
    for fmt in ("%Y-%m-%d", "%Y%m%d", "%Y/%m/%d", "%m/%d/%Y"):
        try:
            return dt.datetime.strptime(str(val)[:10], fmt).date()
        except Exception:
            continue
    return None


def _safe_float(val: Any) -> Optional[float]:
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def _safe_int(val: Any) -> Optional[int]:
    try:
        return int(val)
    except (TypeError, ValueError):
        return None
