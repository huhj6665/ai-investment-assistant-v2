/* ------------------------------------------------------------------ */
/*  Shared TypeScript types for A-Stock Training Arena               */
/* ------------------------------------------------------------------ */

// Account
export interface AccountOverview {
  total_asset: number;
  current_cash: number;
  holding_value: number;
  floating_pnl: number;
  floating_pnl_percent: number;
  cumulative_return: number;
  max_drawdown: number;
  total_trades: number;
  cash_ratio: number;
  position_count: number;
}

export interface EquityPoint {
  date: string;
  total_asset: number;
  cumulative_return: number;
  drawdown: number;
}

export interface RiskAlert {
  level: "low" | "medium" | "high";
  message: string;
  detail?: string;
}

// Stocks
export interface StockInfo {
  code: string;
  name: string;
  market?: string;
  industry?: string;
  area?: string;
  list_date?: string;
  is_active: boolean;
}

export interface StockQuote {
  stock_code: string;
  trade_date: string;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  pre_close?: number;
  change_amount?: number;
  change_percent?: number;
  volume?: number;
  amount?: number;
  turnover_rate?: number;
}

export interface VisibleQuotesResponse {
  stock_code: string;
  stock_name: string;
  current_date: string;
  quotes: StockQuote[];
  total_days: number;
}

// Scenarios
export type ScenarioType =
  | "hot_chase"
  | "position_control"
  | "stop_loss"
  | "earnings_reaction"
  | "range_bound"
  | "market_down"
  | "high_volume_risk"
  | "good_news_fade";

export type Difficulty = "basic" | "intermediate" | "advanced";

export interface ScenarioItem {
  id: number;
  name: string;
  scenario_type: ScenarioType;
  description?: string;
  training_goal?: string;
  difficulty: Difficulty;
  stock_code?: string;
  stock_name?: string;
  industry?: string;
  start_date: string;
  end_date: string;
  is_blind_mode: boolean;
  status: string;
}

export const SCENARIO_TYPE_LABELS: Record<ScenarioType, string> = {
  hot_chase: "热点追涨风险训练",
  position_control: "仓位控制训练",
  stop_loss: "止损纪律训练",
  earnings_reaction: "财报反应训练",
  range_bound: "震荡行情训练",
  market_down: "市场下跌训练",
  high_volume_risk: "高位放量风险训练",
  good_news_fade: "利好兑现训练",
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  basic: "基础",
  intermediate: "中等",
  advanced: "进阶",
};

// Training
export interface TrainingState {
  session_id: number;
  scenario_id: number;
  scenario_name: string;
  current_date: string;
  current_day_index: number;
  total_days: number;
  initial_cash: number;
  current_cash: number;
  total_asset: number;
  holding_value: number;
  profit_loss: number;
  profit_loss_percent: number;
  max_drawdown: number;
  status: string;
  is_blind_mode: boolean;
  visible_quotes: StockQuote[];
  positions: PositionItem[];
  recent_trades: TradeRecord[];
}

export interface ScenarioResult {
  session_id: number;
  scenario_name: string;
  start_date: string;
  end_date: string;
  initial_cash: number;
  final_asset: number;
  total_return: number;
  max_drawdown: number;
  trade_count: number;
  final_positions: PositionItem[];
}

// Positions
export interface PositionItem {
  id: number;
  session_id: number;
  stock_code: string;
  stock_name?: string;
  industry?: string;
  quantity: number;
  available_quantity: number;
  avg_cost: number;
  current_price: number;
  market_value: number;
  floating_pnl: number;
  floating_pnl_percent: number;
  buy_date?: string;
}

// Trades
export interface TradeRecord {
  id: number;
  session_id: number;
  scenario_id?: number;
  stock_code: string;
  stock_name?: string;
  trade_date: string;
  trade_type: "buy" | "sell";
  price: number;
  quantity: number;
  amount: number;
  fee: number;
  tax: number;
  total_cost: number;
  reason?: string;
  expected_target?: string;
  max_acceptable_loss?: string;
  planned_holding_days?: string;
  risk_factors?: string;
  is_plan_followed: boolean;
}

export interface TradeRequest {
  session_id: number;
  stock_code: string;
  quantity: number;
  reason: string;
  expected_target?: string;
  max_acceptable_loss?: string;
  planned_holding_days?: string;
  risk_factors?: string;
}

// Review
export interface ReviewSummary {
  total_return: number;
  max_drawdown: number;
  trade_count: number;
  win_count: number;
  loss_count: number;
  win_rate: number;
  avg_profit: number;
  avg_loss: number;
  max_single_profit: number;
  max_single_loss: number;
  avg_holding_days: number;
  plan_completion_rate: number;
}

export interface ReviewReport extends ReviewSummary {
  session_id: number;
  scenario_id?: number;
  report_id?: number;
  equity_curve: EquityPoint[];
  pnl_distribution: number[];
  trade_frequency: Record<string, number>;
  sector_concentration: Record<string, number>;
  positions: PositionItem[];
  ai_review?: string;
}

// Behavior
export interface BehaviorDimension {
  key: string;
  label: string;
  level: "low" | "medium" | "high";
  evidence: string;
  explanation: string;
  suggestion: string;
}

export interface BehaviorDiagnosis {
  session_id: number;
  scenario_id?: number;
  diagnosis_id?: number;
  dimensions: BehaviorDimension[];
  ai_summary?: string;
  message?: string;
}

// Settings
export interface SystemSettings {
  id: number;
  initial_cash: number;
  buy_fee_rate: number;
  sell_fee_rate: number;
  min_fee: number;
  stamp_tax_rate: number;
  enable_t_plus_one: boolean;
  enable_blind_mode: boolean;
  enable_ai_review: boolean;
}

// Dashboard
export interface DashboardData {
  account?: AccountOverview;
  recent_scenario?: ScenarioItem;
  recent_review?: ReviewSummary;
  recommended_scenarios: ScenarioItem[];
  behavior_alerts: string[];
  disclaimer: string;
}

// API
export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface HealthResponse {
  status: string;
  version: string;
}

export interface AIStatus {
  available: boolean;
  model: string;
}

export interface AIReviewResponse {
  review: string;
  is_mock: boolean;
}
