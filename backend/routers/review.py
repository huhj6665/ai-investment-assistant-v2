"""Review report endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.base import TrainingSession, ReviewReport
from services.review_service import ReviewService
from services.deepseek_service import generate_review_commentary
from schemas.base import AIReviewRequest

router = APIRouter(prefix="/api", tags=["review"])


@router.get("/review/summary")
def get_review_summary(db: Session = Depends(get_db)):
    svc = ReviewService(db)
    result = svc.get_summary()
    if not result:
        return {"message": "暂无可用的复盘报告", "total_return": 0, "max_drawdown": 0,
                "trade_count": 0, "win_count": 0, "loss_count": 0, "win_rate": 0,
                "avg_profit": 0, "avg_loss": 0, "max_single_profit": 0,
                "max_single_loss": 0, "avg_holding_days": 0, "plan_completion_rate": 0}
    return result


@router.get("/review/{scenario_id}")
def get_review_by_scenario(scenario_id: int, db: Session = Depends(get_db)):
    report = db.query(ReviewReport).filter(
        ReviewReport.scenario_id == scenario_id
    ).order_by(ReviewReport.created_at.desc()).first()
    if not report:
        raise HTTPException(404, f"No review for scenario {scenario_id}")
    return _report_to_dict(report)


@router.post("/review/{scenario_id}/generate")
def generate_review(scenario_id: int, db: Session = Depends(get_db)):
    session = db.query(TrainingSession).filter(
        TrainingSession.scenario_id == scenario_id
    ).order_by(TrainingSession.finished_at.desc()).first()
    if not session:
        raise HTTPException(404, f"No session for scenario {scenario_id}")
    svc = ReviewService(db)
    return svc.generate_review(session.id)


@router.post("/review/{scenario_id}/generate-ai-review")
def generate_ai_review(scenario_id: int, req: AIReviewRequest, db: Session = Depends(get_db)):
    session = db.query(TrainingSession).filter(TrainingSession.id == req.session_id).first()
    if not session:
        raise HTTPException(404, f"Session {req.session_id} not found")

    # Generate rule-based review first if needed
    svc = ReviewService(db)
    review_data = svc.generate_review(session.id)

    # Generate AI commentary
    summary_text = (
        f"训练收益率: {review_data.get('total_return', 0):.2f}%, "
        f"最大回撤: {review_data.get('max_drawdown', 0):.2f}%, "
        f"交易次数: {review_data.get('trade_count', 0)}, "
        f"胜率: {review_data.get('win_rate', 0):.1f}%, "
        f"平均盈利: {review_data.get('avg_profit', 0):.2f}, "
        f"平均亏损: {review_data.get('avg_loss', 0):.2f}, "
        f"平均持仓: {review_data.get('avg_holding_days', 0):.1f}天, "
        f"计划完成率: {review_data.get('plan_completion_rate', 0):.1f}%"
    )
    ai_text = generate_review_commentary(summary_text)
    is_mock = "[Mock AI]" in ai_text

    # Save AI review to report
    report = db.query(ReviewReport).filter(
        ReviewReport.session_id == session.id
    ).order_by(ReviewReport.created_at.desc()).first()
    if report:
        report.ai_review = ai_text
        db.commit()

    return {"review": ai_text, "is_mock": is_mock}


def _report_to_dict(r: ReviewReport) -> dict:
    return {
        "report_id": r.id, "session_id": r.session_id, "scenario_id": r.scenario_id,
        "total_return": r.total_return, "max_drawdown": r.max_drawdown,
        "trade_count": r.trade_count, "win_count": r.win_count,
        "loss_count": r.loss_count, "win_rate": r.win_rate,
        "avg_profit": r.avg_profit, "avg_loss": r.avg_loss,
        "max_single_profit": r.max_single_profit, "max_single_loss": r.max_single_loss,
        "avg_holding_days": r.avg_holding_days,
        "plan_completion_rate": r.plan_completion_rate,
        "review_json": r.review_json, "ai_review": r.ai_review,
    }
