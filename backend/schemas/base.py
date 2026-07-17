"""Pydantic schemas for request/response validation."""

from datetime import date, datetime
from typing import Optional, List, Any
from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

class HealthResponse(BaseModel):
    status: str
    version: str = "1.0.0"


# ---------------------------------------------------------------------------
# Account
# ---------------------------------------------------------------------------

class AccountOverview(BaseModel):
    total_asset: float
    current_cash: float
    holding_value: float
    floating_pnl: float
    floating_pnl_percent: float
    cumulative_return: float
    max_drawdown: float
    total_trades: int
    cash_ratio: float
    position_count: int

    class Config:
        from_attributes = True


class AccountResetRequest(BaseModel):
    initial_cash: float = 100000.0


class EquityPoint(BaseModel):
    date: date
    total_asset: float
    cumulative_return: float
    drawdown: float


class RiskAlert(BaseModel):
    level: str  # low / medium / high
    message: str
    detail: Optional[str] = None


# ---------------------------------------------------------------------------
# Stocks
# ---------------------------------------------------------------------------

class StockInfo(BaseModel):
    code: str
    name: str
    market: Optional[str] = None
    industry: Optional[str] = None
    area: Optional[str] = None
    list_date: Optional[date] = None
    is_active: bool = True

    class Config:
        from_attributes = True


class StockQuote(BaseModel):
    stock_code: str
    trade_date: date
    open: Optional[float] = None
    high: Optional[float] = None
    low: Optional[float] = None
    close: Optional[float] = None
    pre_close: Optional[float] = None
    change_amount: Optional[float] = None
    change_percent: Optional[float] = None
    volume: Optional[int] = None
    amount: Optional[float] = None
    turnover_rate: Optional[float] = None

    class Config:
        from_attributes = True


class VisibleQuotesResponse(BaseModel):
    stock_code: str
    stock_name: str
    current_date: date
    quotes: List[StockQuote]
    total_days: int


# ---------------------------------------------------------------------------
# Scenarios
# ---------------------------------------------------------------------------

class ScenarioItem(BaseModel):
    id: int
    name: str
    scenario_type: str
    description: Optional[str] = None
    training_goal: Optional[str] = None
    difficulty: str
    stock_code: Optional[str] = None
    stock_name: Optional[str] = None
    industry: Optional[str] = None
    start_date: date
    end_date: date
    is_blind_mode: bool = False
    status: str = "ready"

    class Config:
        from_attributes = True


class ScenarioCreateRequest(BaseModel):
    name: str
    scenario_type: str
    description: Optional[str] = None
    training_goal: Optional[str] = None
    difficulty: str = "basic"
    stock_code: Optional[str] = None
    stock_name: Optional[str] = None
    industry: Optional[str] = None
    start_date: date
    end_date: date
    is_blind_mode: bool = False


class TrainingState(BaseModel):
    session_id: int
    scenario_id: int
    scenario_name: str
    current_date: date
    current_day_index: int
    total_days: int
    initial_cash: float
    current_cash: float
    total_asset: float
    holding_value: float
    profit_loss: float
    profit_loss_percent: float
    max_drawdown: float
    status: str
    is_blind_mode: bool
    visible_quotes: List[StockQuote] = []
    positions: List[Any] = []
    recent_trades: List[Any] = []


class ScenarioResult(BaseModel):
    session_id: int
    scenario_name: str
    start_date: date
    end_date: date
    initial_cash: float
    final_asset: float
    total_return: float
    max_drawdown: float
    trade_count: int
    final_positions: List[Any] = []


# ---------------------------------------------------------------------------
# Trades
# ---------------------------------------------------------------------------

class TradeRequest(BaseModel):
    session_id: int
    stock_code: str
    quantity: int
    reason: str = Field(..., min_length=1, description="交易理由是必填项")
    expected_target: Optional[str] = None
    max_acceptable_loss: Optional[str] = None
    planned_holding_days: Optional[str] = None
    risk_factors: Optional[str] = None


class TradeRecord(BaseModel):
    id: int
    session_id: int
    scenario_id: Optional[int] = None
    stock_code: str
    stock_name: Optional[str] = None
    trade_date: date
    trade_type: str
    price: float
    quantity: int
    amount: float
    fee: float
    tax: float
    total_cost: float
    reason: Optional[str] = None
    expected_target: Optional[str] = None
    max_acceptable_loss: Optional[str] = None
    planned_holding_days: Optional[str] = None
    risk_factors: Optional[str] = None
    is_plan_followed: bool = False

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Positions
# ---------------------------------------------------------------------------

class PositionItem(BaseModel):
    id: int
    session_id: int
    stock_code: str
    stock_name: Optional[str] = None
    industry: Optional[str] = None
    quantity: int
    available_quantity: int
    avg_cost: float
    current_price: float
    market_value: float
    floating_pnl: float
    floating_pnl_percent: float
    buy_date: Optional[date] = None

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Review
# ---------------------------------------------------------------------------

class ReviewSummary(BaseModel):
    total_return: float
    max_drawdown: float
    trade_count: int
    win_count: int
    loss_count: int
    win_rate: float
    avg_profit: float
    avg_loss: float
    max_single_profit: float
    max_single_loss: float
    avg_holding_days: float
    plan_completion_rate: float


class AIReviewRequest(BaseModel):
    session_id: int
    scenario_id: Optional[int] = None


class AIReviewResponse(BaseModel):
    review: str
    is_mock: bool = False


# ---------------------------------------------------------------------------
# Behavior
# ---------------------------------------------------------------------------

class BehaviorDimension(BaseModel):
    key: str
    label: str
    level: str  # low / medium / high
    evidence: str
    explanation: str
    suggestion: str


class BehaviorDiagnosisResponse(BaseModel):
    session_id: int
    scenario_id: Optional[int] = None
    dimensions: List[BehaviorDimension]
    ai_summary: Optional[str] = None


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------

class SystemSettingsResponse(BaseModel):
    id: int
    initial_cash: float
    buy_fee_rate: float
    sell_fee_rate: float
    min_fee: float
    stamp_tax_rate: float
    enable_t_plus_one: bool
    enable_blind_mode: bool
    enable_ai_review: bool

    class Config:
        from_attributes = True


class SystemSettingsUpdate(BaseModel):
    initial_cash: Optional[float] = None
    buy_fee_rate: Optional[float] = None
    sell_fee_rate: Optional[float] = None
    min_fee: Optional[float] = None
    stamp_tax_rate: Optional[float] = None
    enable_t_plus_one: Optional[bool] = None
    enable_blind_mode: Optional[bool] = None
    enable_ai_review: Optional[bool] = None


# ---------------------------------------------------------------------------
# Data
# ---------------------------------------------------------------------------

class SyncResult(BaseModel):
    success: bool
    message: str
    synced_count: int = 0
    error_detail: Optional[str] = None


# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------

class DashboardData(BaseModel):
    account: Optional[AccountOverview] = None
    recent_scenario: Optional[ScenarioItem] = None
    recent_review: Optional[ReviewSummary] = None
    recommended_scenarios: List[ScenarioItem] = []
    behavior_alerts: List[str] = []
    disclaimer: str = "本系统仅用于模拟投资训练、学习辅助和风险复盘，不构成任何投资建议。投资有风险，入市需谨慎。"
