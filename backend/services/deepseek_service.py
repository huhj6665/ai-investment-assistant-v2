"""
DeepSeek AI service (compatible with OpenAI SDK).

Used ONLY for:
- Trade review summaries
- Behavior diagnosis explanations
- Training suggestions
- Risk awareness reminders

AI MUST NOT:
- Recommend buying or selling any stock
- Predict price movements
- Promise returns
- Use expressions like "必涨", "稳赚", "满仓", "梭哈", "保证收益"
"""

import logging
from typing import Optional
from datetime import datetime

from config import settings
from models.base import AILog

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# System prompt — compliance boundaries baked in
# ---------------------------------------------------------------------------

_SYSTEM_PROMPT = (
    "你是一个模拟投资训练复盘助手，只能分析用户的交易行为、仓位管理、风险意识和复盘习惯。"
    "你不能推荐买入或卖出任何股票，不能预测涨跌，不能承诺收益，"
    "不能使用\"必涨、稳赚、满仓、梭哈、保证收益\"等表达。"
    "所有回答必须强调仅用于模拟训练和学习辅助，不构成投资建议"
    "你的分析应该专业、客观、克制，聚焦于交易纪律和风险管理的改进方向。"
)


# ---------------------------------------------------------------------------
# OpenAI SDK client (lazy init)
# ---------------------------------------------------------------------------

_client = None


def _get_client():
    global _client
    if _client is None and settings.has_deepseek:
        try:
            from openai import OpenAI
            _client = OpenAI(
                api_key=settings.DEEPSEEK_API_KEY,
                base_url=settings.DEEPSEEK_BASE_URL,
            )
        except Exception as exc:
            logger.warning("Failed to initialize DeepSeek client: %s", exc)
    return _client


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def call_deepseek(prompt: str, task_type: str = "general") -> str:
    """
    Call DeepSeek API with compliance guardrails.
    Returns AI response text, or a mock fallback if API is unavailable.
    """
    client = _get_client()
    if client is None:
        return _mock_response(task_type, prompt)

    try:
        response = client.chat.completions.create(
            model=settings.DEEPSEEK_MODEL,
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
            temperature=0.7,
            max_tokens=1024,
        )
        text = response.choices[0].message.content or ""
        _log_ai(task_type, prompt, text, is_mock=False)
        return text
    except Exception as exc:
        logger.error("DeepSeek API call failed: %s. Falling back to mock.", exc)
        return _mock_response(task_type, prompt)


def generate_review_commentary(session_summary: str) -> str:
    """Generate a trade review commentary for a training session."""
    prompt = (
        f"以下是用户的模拟交易训练总结，请从交易行为、仓位管理和风险意识角度进行分析，"
        f"指出优点和需要改进的地方。不要推荐买卖任何股票。\n\n{session_summary}"
    )
    return call_deepseek(prompt, task_type="review")


def generate_behavior_summary(diagnosis_json: str) -> str:
    """Generate a behavior diagnosis summary."""
    prompt = (
        f"以下是用户的投资行为诊断数据，请总结主要的行为倾向和改进方向，"
        f"并提供训练建议（不是买卖建议）。\n\n{diagnosis_json}"
    )
    return call_deepseek(prompt, task_type="behavior")


# ---------------------------------------------------------------------------
# Mock fallback
# ---------------------------------------------------------------------------

def _mock_response(task_type: str, prompt: str) -> str:
    """Return a realistic but clearly-labelled mock AI response."""
    responses = {
        "review": (
            "【Mock AI 复盘总结】\n\n"
            "本次训练中，你的交易整体呈现以下特点：\n"
            "1. 部分交易发生在短期上涨之后，提示可能存在追涨倾向，建议关注买入时点的选择。\n"
            "2. 仓位管理方面，单只股票仓位曾一度偏高，建议分散持仓以降低个股风险。\n"
            "3. 较好的方面：多数交易填写了买入理由和风险计划，说明交易前的计划意识在逐步建立。\n"
            "4. 止损执行方面尚有提升空间，建议在每笔交易中严格执行预设的风险边界。\n\n"
            "⚠️ 本系统仅用于模拟投资训练、学习辅助和风险复盘，不构成任何投资建议。投资有风险，入市需谨慎。"
        ),
        "behavior": (
            "【Mock AI 行为诊断】\n\n"
            "根据行为诊断数据分析：\n"
            "1. 追涨倾向中等——部分买入发生在股票短期快速上涨后，建议更加关注估值和基本面。\n"
            "2. 仓位集中度偏高——存在单只股票持仓超过40%的情况，建议适当分散。\n"
            "3. 交易计划完整度有待提高——建议每笔交易都完整填写理由、目标和风险因素。\n\n"
            "⚠️ 以上分析仅用于模拟训练和学习辅助，不构成投资建议。"
        ),
    }
    text = responses.get(task_type, responses["review"])
    _log_ai(task_type, prompt, text, is_mock=True)
    return text


def _log_ai(task_type: str, prompt: str, response: str, is_mock: bool):
    """Persist AI call log to DB (best-effort, non-blocking)."""
    try:
        from database import SessionLocal
        db = SessionLocal()
        log_entry = AILog(
            task_type=task_type,
            prompt=prompt[:2000],
            response=response[:2000],
            is_mock=is_mock,
            created_at=datetime.utcnow(),
        )
        db.add(log_entry)
        db.commit()
        db.close()
    except Exception:
        pass  # AI logging must never crash the main flow
