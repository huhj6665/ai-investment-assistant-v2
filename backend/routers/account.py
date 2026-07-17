"""
Account endpoints.

Endpoints:
- GET  /api/account          — account overview (latest session or default)
- POST /api/account/reset    — reset account with new initial cash
- GET  /api/account/equity-curve — equity curve data from AccountSnapshot
- GET  /api/account/risk     — risk alerts (position concentration, industry
                                concentration, cash ratio)
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models.base import TrainingSession, AccountSnapshot, Position, Trade, SystemSetting, SessionStatus
from schemas.base import AccountResetRequest

router = APIRouter(prefix="/api", tags=["account"])

DISCLAIMER = (
    "本系统仅用于模拟投资训练、学习辅助和风险复盘，不构成任何投资建议。"
    "投资有风险，入市需谨慎。"
)


# ---------------------------------------------------------------------------
# GET /api/account
# ---------------------------------------------------------------------------

@router.get("/account")
def get_account(db: Session = Depends(get_db)):
    """
    Return an overview of the current or most recent training session.
    If no session exists return default values derived from system settings.
    """
    session = (
        db.query(TrainingSession)
        .order_by(TrainingSession.updated_at.desc())
        .first()
    )

    if not session:
        sys_setting = db.query(SystemSetting).first()
        initial = sys_setting.initial_cash if sys_setting else 100000.0
        return {
            "total_asset": initial,
            "current_cash": initial,
            "holding_value": 0.0,
            "floating_pnl": 0.0,
            "floating_pnl_percent": 0.0,
            "cumulative_return": 0.0,
            "max_drawdown": 0.0,
            "total_trades": 0,
            "cash_ratio": 100.0,
            "position_count": 0,
            "disclaimer": DISCLAIMER,
        }

    trade_count = (
        db.query(Trade)
        .filter(Trade.session_id == session.id)
        .count()
    )

    position_count = (
        db.query(Position)
        .filter(Position.session_id == session.id, Position.quantity > 0)
        .count()
    )

    total_asset = session.total_asset or session.initial_cash
    current_cash = session.current_cash or 0.0
    cash_ratio = (
        round((current_cash / max(total_asset, 1.0)) * 100, 1)
        if total_asset else 100.0
    )

    return {
        "total_asset": total_asset,
        "current_cash": current_cash,
        "holding_value": session.holding_value or 0.0,
        "floating_pnl": session.profit_loss or 0.0,
        "floating_pnl_percent": session.profit_loss_percent or 0.0,
        "cumulative_return": session.profit_loss_percent or 0.0,
        "max_drawdown": session.max_drawdown or 0.0,
        "total_trades": trade_count,
        "cash_ratio": cash_ratio,
        "position_count": position_count,
        "disclaimer": DISCLAIMER,
    }


# ---------------------------------------------------------------------------
# POST /api/account/reset
# ---------------------------------------------------------------------------

@router.post("/account/reset")
def reset_account(req: AccountResetRequest, db: Session = Depends(get_db)):
    """
    End all active training sessions and optionally update the default
    initial-cash setting.  A new session must be started explicitly via
    POST /api/scenarios/{id}/start.
    """
    # Finish every active session
    active_sessions = (
        db.query(TrainingSession)
        .filter(TrainingSession.status == SessionStatus.ACTIVE)
        .all()
    )
    for s in active_sessions:
        s.status = SessionStatus.FINISHED

    # Persist the new default initial-cash so the next session picks it up
    sys_setting = db.query(SystemSetting).first()
    if not sys_setting:
        sys_setting = SystemSetting(initial_cash=req.initial_cash)
        db.add(sys_setting)
    else:
        sys_setting.initial_cash = req.initial_cash

    db.commit()

    return {
        "message": (
            f"已结束 {len(active_sessions)} 个活跃会话。"
            f"新的默认初始资金已设为 ¥{req.initial_cash:,.2f}。"
        ),
        "active_sessions_closed": len(active_sessions),
        "new_initial_cash": req.initial_cash,
    }


# ---------------------------------------------------------------------------
# GET /api/account/equity-curve
# ---------------------------------------------------------------------------

@router.get("/account/equity-curve")
def get_equity_curve(db: Session = Depends(get_db)):
    """
    Return equity-curve data (date, total_asset, cumulative_return,
    drawdown) for the most recent session.
    """
    session = (
        db.query(TrainingSession)
        .order_by(TrainingSession.updated_at.desc())
        .first()
    )
    if not session:
        return {"session_id": None, "points": [], "message": "暂无训练会话数据。"}

    snapshots = (
        db.query(AccountSnapshot)
        .filter(AccountSnapshot.session_id == session.id)
        .order_by(AccountSnapshot.snapshot_date.asc())
        .all()
    )

    points = [
        {
            "date": s.snapshot_date.isoformat() if s.snapshot_date else None,
            "total_asset": s.total_asset,
            "cumulative_return": s.cumulative_return,
            "drawdown": s.drawdown,
        }
        for s in snapshots
    ]

    return {
        "session_id": session.id,
        "points": points,
    }


# ---------------------------------------------------------------------------
# GET /api/account/risk
# ---------------------------------------------------------------------------

@router.get("/account/risk")
def get_account_risk(db: Session = Depends(get_db)):
    """
    Analyse the current account for risk alerts:
    - Position concentration (single stock > 25% / 40%)
    - Industry concentration (single industry > 60%)
    - Cash ratio too low (< 10%)
    """
    session = (
        db.query(TrainingSession)
        .order_by(TrainingSession.updated_at.desc())
        .first()
    )
    if not session:
        return {"alerts": [], "message": "暂无活跃会话，无法评估风险。"}

    alerts = []
    positions = (
        db.query(Position)
        .filter(Position.session_id == session.id, Position.quantity > 0)
        .all()
    )

    total_asset = session.total_asset or session.initial_cash or 1.0

    # --- position concentration ---
    for p in positions:
        ratio = ((p.market_value or 0.0) / total_asset) * 100
        if ratio > 40:
            alerts.append({
                "level": "high",
                "message": (
                    f"{p.stock_name or p.stock_code} 仓位占比 {ratio:.1f}%，"
                    f"单只股票仓位超过40%，存在集中持仓风险。"
                ),
                "detail": "需要关注风险，可考虑适当分散持仓以降低个股集中度。",
            })
        elif ratio > 25:
            alerts.append({
                "level": "medium",
                "message": (
                    f"{p.stock_name or p.stock_code} 仓位占比 {ratio:.1f}%，"
                    f"接近集中持仓警戒线。"
                ),
                "detail": "建议密切关注，避免继续加大该股票仓位。",
            })

    # --- industry concentration ---
    industry_values: dict[str, float] = {}
    for p in positions:
        ind = p.industry or "其他"
        industry_values[ind] = industry_values.get(ind, 0.0) + (p.market_value or 0.0)

    total_holdings = sum(industry_values.values()) or 1.0
    for ind, val in industry_values.items():
        ratio = (val / total_holdings) * 100
        if ratio > 60:
            alerts.append({
                "level": "high",
                "message": (
                    f"{ind} 行业持仓占比 {ratio:.1f}%，行业集中度过高，"
                    f"组合波动可能较大。"
                ),
                "detail": "建议跨行业配置，降低单一行业系统性风险的影响。",
            })

    # --- cash ratio ---
    cash_ratio = ((session.current_cash or 0.0) / total_asset) * 100
    if cash_ratio < 10:
        alerts.append({
            "level": "medium",
            "message": (
                f"当前现金比例仅 {cash_ratio:.1f}%，后续加仓/调整空间有限，"
                f"需关注流动性风险。"
            ),
            "detail": "建议保留一定比例现金以应对市场变化和新的投资机会。",
        })

    return {
        "alerts": alerts,
        "cash_ratio": round(cash_ratio, 1),
        "disclaimer": DISCLAIMER,
    }
