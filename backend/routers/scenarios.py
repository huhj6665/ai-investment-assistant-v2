"""
Training scenario and replay endpoints.

Endpoints:
- GET    /api/scenarios               — list all training scenarios
- GET    /api/scenarios/{id}          — get single scenario detail
- POST   /api/scenarios              — create a new scenario
- POST   /api/scenarios/{id}/start   — start training session
- POST   /api/scenarios/{id}/next-day — advance to next trading day
- POST   /api/scenarios/{id}/finish  — finish training
- GET    /api/scenarios/{id}/state   — get current training state
- GET    /api/scenarios/{id}/result  — get training result after finish

Critical: the /state endpoint MUST only return quotes visible up to the
current replay date — NEVER expose future data.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from models.base import (
    TrainingScenario, TrainingSession, Position, Trade, SessionStatus,
)
from schemas.base import ScenarioCreateRequest
from services.replay_service import ReplayService

router = APIRouter(prefix="/api", tags=["scenarios"])

DISCLAIMER = (
    "本系统仅用于模拟投资训练、学习辅助和风险复盘，不构成任何投资建议。"
    "投资有风险，入市需谨慎。"
)


# ---------------------------------------------------------------------------
# GET /api/scenarios
# ---------------------------------------------------------------------------

@router.get("/scenarios")
def list_scenarios(db: Session = Depends(get_db)):
    """List all training scenarios, newest first."""
    scenarios = (
        db.query(TrainingScenario)
        .order_by(TrainingScenario.created_at.desc())
        .all()
    )
    return [_scenario_to_dict(s) for s in scenarios]


# ---------------------------------------------------------------------------
# GET /api/scenarios/{scenario_id}
# ---------------------------------------------------------------------------

@router.get("/scenarios/{scenario_id}")
def get_scenario(scenario_id: int, db: Session = Depends(get_db)):
    """Return details for a single scenario."""
    s = _get_scenario(db, scenario_id)
    return _scenario_to_dict(s)


# ---------------------------------------------------------------------------
# POST /api/scenarios
# ---------------------------------------------------------------------------

@router.post("/scenarios")
def create_scenario(req: ScenarioCreateRequest, db: Session = Depends(get_db)):
    """Create a new training scenario."""
    scenario = TrainingScenario(
        name=req.name,
        scenario_type=req.scenario_type,
        description=req.description,
        training_goal=req.training_goal,
        difficulty=req.difficulty,
        stock_code=req.stock_code,
        stock_name=req.stock_name,
        industry=req.industry,
        start_date=req.start_date,
        end_date=req.end_date,
        is_blind_mode=req.is_blind_mode,
        status="ready",
    )
    db.add(scenario)
    db.commit()
    db.refresh(scenario)
    return _scenario_to_dict(scenario)


# ---------------------------------------------------------------------------
# POST /api/scenarios/{scenario_id}/start
# ---------------------------------------------------------------------------

@router.post("/scenarios/{scenario_id}/start")
def start_training(
    scenario_id: int,
    initial_cash: float = Query(100000.0, description="Initial cash amount"),
    db: Session = Depends(get_db),
):
    """
    Start a new training session for the given scenario.
    Finishes any other active session first.
    """
    _get_scenario(db, scenario_id)
    replay = ReplayService(db)
    session = replay.start_session(scenario_id, initial_cash)

    return {
        "session_id": session.id,
        "scenario_id": session.scenario_id,
        "current_date": session.current_date.isoformat() if session.current_date else None,
        "initial_cash": session.initial_cash,
        "status": session.status.value if session.status else "active",
        "disclaimer": DISCLAIMER,
    }


# ---------------------------------------------------------------------------
# POST /api/scenarios/{scenario_id}/next-day
# ---------------------------------------------------------------------------

@router.post("/scenarios/{scenario_id}/next-day")
def advance_day(scenario_id: int, db: Session = Depends(get_db)):
    """
    Advance the replay to the next trading day.
    Returns the updated training state — only data up to the new current
    date is exposed.
    """
    session = (
        db.query(TrainingSession)
        .filter(
            TrainingSession.scenario_id == scenario_id,
            TrainingSession.status == SessionStatus.ACTIVE,
        )
        .first()
    )
    if not session:
        raise HTTPException(404, "No active session for this scenario")

    replay = ReplayService(db)
    session = replay.next_day(session.id)
    return replay.get_state(session.id)


# ---------------------------------------------------------------------------
# POST /api/scenarios/{scenario_id}/finish
# ---------------------------------------------------------------------------

@router.post("/scenarios/{scenario_id}/finish")
def finish_training(scenario_id: int, db: Session = Depends(get_db)):
    """
    Finish the training session.  Performs final mark-to-market of
    positions and records the last account snapshot.
    """
    session = (
        db.query(TrainingSession)
        .filter(
            TrainingSession.scenario_id == scenario_id,
            TrainingSession.status == SessionStatus.ACTIVE,
        )
        .first()
    )
    if not session:
        raise HTTPException(404, "No active session for this scenario")

    replay = ReplayService(db)
    session = replay.finish_session(session.id)
    state = replay.get_state(session.id)
    state["disclaimer"] = DISCLAIMER
    return state


# ---------------------------------------------------------------------------
# GET /api/scenarios/{scenario_id}/state
# ---------------------------------------------------------------------------

@router.get("/scenarios/{scenario_id}/state")
def get_training_state(scenario_id: int, db: Session = Depends(get_db)):
    """
    Return the current training state.

    CRITICAL: only returns quotes visible up to current_date — future
    data is NEVER exposed through this endpoint.
    """
    session = (
        db.query(TrainingSession)
        .filter(
            TrainingSession.scenario_id == scenario_id,
            TrainingSession.status.in_([SessionStatus.ACTIVE, SessionStatus.FINISHED]),
        )
        .order_by(TrainingSession.updated_at.desc())
        .first()
    )
    if not session:
        raise HTTPException(404, "No active or finished session for this scenario")

    replay = ReplayService(db)
    state = replay.get_state(session.id)
    state["disclaimer"] = DISCLAIMER
    return state


# ---------------------------------------------------------------------------
# GET /api/scenarios/{scenario_id}/result
# ---------------------------------------------------------------------------

@router.get("/scenarios/{scenario_id}/result")
def get_training_result(scenario_id: int, db: Session = Depends(get_db)):
    """
    Return the final training result.  Only available after the session
    has been finished.
    """
    session = (
        db.query(TrainingSession)
        .filter(
            TrainingSession.scenario_id == scenario_id,
            TrainingSession.status == SessionStatus.FINISHED,
        )
        .order_by(TrainingSession.finished_at.desc())
        .first()
    )
    if not session:
        raise HTTPException(404, "No finished session for this scenario")

    scenario = _get_scenario(db, scenario_id)

    positions = (
        db.query(Position)
        .filter(
            Position.session_id == session.id,
            Position.quantity > 0,
        )
        .all()
    )

    trade_count = (
        db.query(Trade)
        .filter(Trade.session_id == session.id)
        .count()
    )

    return {
        "session_id": session.id,
        "scenario_name": scenario.name,
        "start_date": scenario.start_date.isoformat() if scenario.start_date else None,
        "end_date": scenario.end_date.isoformat() if scenario.end_date else None,
        "initial_cash": session.initial_cash,
        "final_asset": session.total_asset,
        "total_return": session.profit_loss_percent or 0.0,
        "max_drawdown": session.max_drawdown or 0.0,
        "trade_count": trade_count,
        "final_positions": [
            {
                "stock_code": p.stock_code,
                "stock_name": p.stock_name,
                "quantity": p.quantity,
                "current_price": p.current_price,
                "market_value": p.market_value,
                "floating_pnl": p.floating_pnl,
                "floating_pnl_percent": p.floating_pnl_percent,
            }
            for p in positions
        ],
        "disclaimer": DISCLAIMER,
    }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _get_scenario(db: Session, scenario_id: int) -> TrainingScenario:
    """Return a scenario or raise 404."""
    s = db.query(TrainingScenario).filter(TrainingScenario.id == scenario_id).first()
    if not s:
        raise HTTPException(404, f"Scenario {scenario_id} not found")
    return s


def _scenario_to_dict(s: TrainingScenario) -> dict:
    """Convert a TrainingScenario ORM object to a JSON-safe dict."""
    return {
        "id": s.id,
        "name": s.name,
        "scenario_type": s.scenario_type.value if s.scenario_type else None,
        "description": s.description,
        "training_goal": s.training_goal,
        "difficulty": s.difficulty.value if s.difficulty else "basic",
        "stock_code": s.stock_code,
        "stock_name": s.stock_name,
        "industry": s.industry,
        "start_date": s.start_date.isoformat() if s.start_date else None,
        "end_date": s.end_date.isoformat() if s.end_date else None,
        "is_blind_mode": s.is_blind_mode,
        "status": s.status or "ready",
        "disclaimer": DISCLAIMER,
    }
