"""Behavior diagnosis endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.base import TrainingSession, BehaviorDiagnosis
from services.behavior_service import BehaviorService
from services.deepseek_service import generate_behavior_summary

router = APIRouter(prefix="/api", tags=["behavior"])


@router.get("/behavior/diagnosis")
def get_behavior_diagnosis(db: Session = Depends(get_db)):
    """Get latest behavior diagnosis."""
    diag = db.query(BehaviorDiagnosis).order_by(BehaviorDiagnosis.created_at.desc()).first()
    if not diag:
        return {"message": "暂无行为诊断数据，请先完成一次训练。", "dimensions": []}
    return _diag_to_dict(diag)


@router.get("/behavior/diagnosis/{scenario_id}")
def get_behavior_by_scenario(scenario_id: int, db: Session = Depends(get_db)):
    diag = db.query(BehaviorDiagnosis).filter(
        BehaviorDiagnosis.scenario_id == scenario_id
    ).order_by(BehaviorDiagnosis.created_at.desc()).first()
    if not diag:
        raise HTTPException(404, f"No diagnosis for scenario {scenario_id}")
    return _diag_to_dict(diag)


@router.post("/behavior/diagnosis/{session_id}/generate")
def generate_diagnosis(session_id: int, db: Session = Depends(get_db)):
    session = db.query(TrainingSession).filter(TrainingSession.id == session_id).first()
    if not session:
        raise HTTPException(404, f"Session {session_id} not found")

    svc = BehaviorService(db)
    result = svc.diagnose(session_id)

    # Generate AI summary
    import json
    dims_json = json.dumps(result.get("dimensions", []), ensure_ascii=False, indent=2)
    ai_summary = generate_behavior_summary(dims_json)
    result["ai_summary"] = ai_summary

    # Persist AI summary
    diag = db.query(BehaviorDiagnosis).filter(
        BehaviorDiagnosis.session_id == session_id
    ).order_by(BehaviorDiagnosis.created_at.desc()).first()
    if diag:
        diag.ai_summary = ai_summary
        db.commit()

    return result


def _diag_to_dict(d: BehaviorDiagnosis) -> dict:
    dims = []
    if d.diagnosis_json and "dimensions" in d.diagnosis_json:
        dims = d.diagnosis_json["dimensions"]

    return {
        "session_id": d.session_id,
        "scenario_id": d.scenario_id,
        "diagnosis_id": d.id,
        "dimensions": dims,
        "ai_summary": d.ai_summary,
    }
