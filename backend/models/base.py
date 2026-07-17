"""SQLAlchemy ORM models for A-Stock Training Arena."""

from datetime import datetime, date
from sqlalchemy import (
    Column, Integer, String, Float, Date, DateTime, Text, Boolean, ForeignKey, Enum as SAEnum, JSON, BigInteger
)
from sqlalchemy.orm import relationship
from database import Base
import enum


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class ScenarioType(str, enum.Enum):
    HOT_CHASE = "hot_chase"
    POSITION_CONTROL = "position_control"
    STOP_LOSS = "stop_loss"
    EARNINGS_REACTION = "earnings_reaction"
    RANGE_BOUND = "range_bound"
    MARKET_DOWN = "market_down"
    HIGH_VOLUME_RISK = "high_volume_risk"
    GOOD_NEWS_FADE = "good_news_fade"


class Difficulty(str, enum.Enum):
    BASIC = "basic"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class SessionStatus(str, enum.Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    FINISHED = "finished"


class TradeType(str, enum.Enum):
    BUY = "buy"
    SELL = "sell"


class DiagnosisLevel(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class Stock(Base):
    __tablename__ = "stocks"

    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(16), unique=True, nullable=False, index=True)
    name = Column(String(64), nullable=False)
    market = Column(String(16), nullable=True, comment="sh/sz/bj")
    industry = Column(String(64), nullable=True)
    area = Column(String(32), nullable=True)
    list_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    quotes = relationship("StockDailyQuote", back_populates="stock", lazy="dynamic")


class StockDailyQuote(Base):
    __tablename__ = "stock_daily_quotes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    stock_code = Column(String(16), ForeignKey("stocks.code"), nullable=False, index=True)
    trade_date = Column(Date, nullable=False, index=True)
    open = Column(Float, nullable=True)
    high = Column(Float, nullable=True)
    low = Column(Float, nullable=True)
    close = Column(Float, nullable=True)
    pre_close = Column(Float, nullable=True)
    change_amount = Column(Float, nullable=True)
    change_percent = Column(Float, nullable=True)
    volume = Column(BigInteger, nullable=True)
    amount = Column(Float, nullable=True)
    turnover_rate = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    stock = relationship("Stock", back_populates="quotes")


class MarketIndex(Base):
    __tablename__ = "market_indices"

    id = Column(Integer, primary_key=True, autoincrement=True)
    index_code = Column(String(16), nullable=False, index=True)
    index_name = Column(String(64), nullable=False)
    trade_date = Column(Date, nullable=False, index=True)
    open = Column(Float, nullable=True)
    high = Column(Float, nullable=True)
    low = Column(Float, nullable=True)
    close = Column(Float, nullable=True)
    change_percent = Column(Float, nullable=True)
    volume = Column(BigInteger, nullable=True)
    amount = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class TrainingScenario(Base):
    __tablename__ = "training_scenarios"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(128), nullable=False)
    scenario_type = Column(SAEnum(ScenarioType), nullable=False)
    description = Column(Text, nullable=True)
    training_goal = Column(Text, nullable=True)
    difficulty = Column(SAEnum(Difficulty), nullable=False, default=Difficulty.BASIC)
    stock_code = Column(String(16), nullable=True)
    stock_name = Column(String(64), nullable=True)
    industry = Column(String(64), nullable=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    current_date = Column(Date, nullable=True)
    is_blind_mode = Column(Boolean, default=False)
    status = Column(String(16), default="ready")  # ready / active / finished
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class TrainingSession(Base):
    __tablename__ = "training_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    scenario_id = Column(Integer, ForeignKey("training_scenarios.id"), nullable=False)
    initial_cash = Column(Float, nullable=False, default=100000.0)
    current_cash = Column(Float, nullable=False, default=100000.0)
    total_asset = Column(Float, nullable=False, default=100000.0)
    holding_value = Column(Float, default=0.0)
    profit_loss = Column(Float, default=0.0)
    profit_loss_percent = Column(Float, default=0.0)
    max_drawdown = Column(Float, default=0.0)
    current_date = Column(Date, nullable=True)
    current_day_index = Column(Integer, default=0)
    status = Column(SAEnum(SessionStatus), default=SessionStatus.ACTIVE)
    started_at = Column(DateTime, default=datetime.utcnow)
    finished_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    scenario = relationship("TrainingScenario", foreign_keys=[scenario_id])
    positions = relationship("Position", back_populates="session", lazy="dynamic")
    trades = relationship("Trade", back_populates="session", lazy="dynamic")
    snapshots = relationship("AccountSnapshot", back_populates="session", lazy="dynamic")


class Position(Base):
    __tablename__ = "positions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(Integer, ForeignKey("training_sessions.id"), nullable=False, index=True)
    stock_code = Column(String(16), nullable=False)
    stock_name = Column(String(64), nullable=True)
    industry = Column(String(64), nullable=True)
    quantity = Column(Integer, nullable=False, default=0)
    available_quantity = Column(Integer, nullable=False, default=0)
    avg_cost = Column(Float, default=0.0)
    current_price = Column(Float, default=0.0)
    market_value = Column(Float, default=0.0)
    floating_pnl = Column(Float, default=0.0)
    floating_pnl_percent = Column(Float, default=0.0)
    buy_date = Column(Date, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    session = relationship("TrainingSession", back_populates="positions")


class Trade(Base):
    __tablename__ = "trades"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(Integer, ForeignKey("training_sessions.id"), nullable=False, index=True)
    scenario_id = Column(Integer, ForeignKey("training_scenarios.id"), nullable=True)
    stock_code = Column(String(16), nullable=False)
    stock_name = Column(String(64), nullable=True)
    trade_date = Column(Date, nullable=False)
    trade_type = Column(SAEnum(TradeType), nullable=False)
    price = Column(Float, nullable=False)
    quantity = Column(Integer, nullable=False)
    amount = Column(Float, nullable=False)
    fee = Column(Float, default=0.0)
    tax = Column(Float, default=0.0)
    total_cost = Column(Float, default=0.0)
    reason = Column(Text, nullable=True)
    expected_target = Column(Text, nullable=True)
    max_acceptable_loss = Column(Text, nullable=True)
    planned_holding_days = Column(String(32), nullable=True)
    risk_factors = Column(Text, nullable=True)
    is_plan_followed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("TrainingSession", back_populates="trades")


class AccountSnapshot(Base):
    __tablename__ = "account_snapshots"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(Integer, ForeignKey("training_sessions.id"), nullable=False, index=True)
    snapshot_date = Column(Date, nullable=False)
    cash = Column(Float, default=0.0)
    holding_value = Column(Float, default=0.0)
    total_asset = Column(Float, default=0.0)
    daily_return = Column(Float, default=0.0)
    cumulative_return = Column(Float, default=0.0)
    drawdown = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("TrainingSession", back_populates="snapshots")


class BehaviorDiagnosis(Base):
    __tablename__ = "behavior_diagnoses"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(Integer, ForeignKey("training_sessions.id"), nullable=False)
    scenario_id = Column(Integer, ForeignKey("training_scenarios.id"), nullable=True)
    chasing_up_level = Column(String(8), default="low")
    panic_sell_level = Column(String(8), default="low")
    overtrading_level = Column(String(8), default="low")
    position_concentration_level = Column(String(8), default="low")
    industry_concentration_level = Column(String(8), default="low")
    stop_loss_discipline_level = Column(String(8), default="low")
    early_take_profit_level = Column(String(8), default="low")
    no_plan_trade_level = Column(String(8), default="low")
    hotspot_following_level = Column(String(8), default="low")
    risk_awareness_level = Column(String(8), default="low")
    plan_completeness_level = Column(String(8), default="low")
    diagnosis_json = Column(JSON, nullable=True)
    ai_summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class ReviewReport(Base):
    __tablename__ = "review_reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(Integer, ForeignKey("training_sessions.id"), nullable=False)
    scenario_id = Column(Integer, ForeignKey("training_scenarios.id"), nullable=True)
    total_return = Column(Float, default=0.0)
    max_drawdown = Column(Float, default=0.0)
    trade_count = Column(Integer, default=0)
    win_count = Column(Integer, default=0)
    loss_count = Column(Integer, default=0)
    win_rate = Column(Float, default=0.0)
    avg_profit = Column(Float, default=0.0)
    avg_loss = Column(Float, default=0.0)
    max_single_profit = Column(Float, default=0.0)
    max_single_loss = Column(Float, default=0.0)
    avg_holding_days = Column(Float, default=0.0)
    plan_completion_rate = Column(Float, default=0.0)
    review_json = Column(JSON, nullable=True)
    ai_review = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    initial_cash = Column(Float, default=100000.0)
    buy_fee_rate = Column(Float, default=0.0003)
    sell_fee_rate = Column(Float, default=0.0003)
    min_fee = Column(Float, default=5.0)
    stamp_tax_rate = Column(Float, default=0.0005)
    enable_t_plus_one = Column(Boolean, default=True)
    enable_blind_mode = Column(Boolean, default=False)
    enable_ai_review = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AILog(Base):
    __tablename__ = "ai_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    task_type = Column(String(32), nullable=False)
    prompt = Column(Text, nullable=True)
    response = Column(Text, nullable=True)
    is_mock = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
