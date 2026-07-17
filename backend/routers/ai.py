"""DeepSeek AI endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from config import settings
from services.deepseek_service import call_deepseek, generate_review_commentary, generate_behavior_summary
from schemas.base import AIReviewRequest

router = APIRouter(prefix="/api", tags=["ai"])


@router.get("/ai/status")
def ai_status():
    return {
        "available": settings.has_deepseek,
        "model": settings.DEEPSEEK_MODEL if settings.has_deepseek else "mock",
        "base_url": settings.DEEPSEEK_BASE_URL if settings.has_deepseek else "N/A",
    }


@router.post("/ai/review")
def ai_review(req: AIReviewRequest, db: Session = Depends(get_db)):
    """Generate AI review for a training session."""
    from models.base import TrainingSession
    session = db.query(TrainingSession).filter(TrainingSession.id == req.session_id).first()
    if not session:
        raise HTTPException(404, f"Session {req.session_id} not found")

    summary = (
        f"初始资金: {session.initial_cash:.0f}元, "
        f"最终资产: {session.total_asset:.0f}元, "
        f"收益率: {session.profit_loss_percent or 0:.2f}%, "
        f"最大回撤: {session.max_drawdown or 0:.2f}%, "
        f"交易天数: {session.current_day_index or 0}天"
    )
    review = generate_review_commentary(summary)
    return {"review": review, "is_mock": "[Mock AI]" in review}


@router.post("/ai/behavior-summary")
def ai_behavior_summary(req: AIReviewRequest, db: Session = Depends(get_db)):
    """Generate AI behavioral summary."""
    from models.base import BehaviorDiagnosis
    import json

    diag = db.query(BehaviorDiagnosis).filter(
        BehaviorDiagnosis.session_id == req.session_id
    ).order_by(BehaviorDiagnosis.created_at.desc()).first()

    diag_json = "暂无行为诊断数据"
    if diag and diag.diagnosis_json:
        diag_json = json.dumps(diag.diagnosis_json, ensure_ascii=False, indent=2)

    summary = generate_behavior_summary(diag_json)
    return {"summary": summary, "is_mock": "[Mock AI]" in summary}
