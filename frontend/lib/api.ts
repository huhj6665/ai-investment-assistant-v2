/* ------------------------------------------------------------------ */
/*  Unified API client — all frontend data flows through here         */
/* ------------------------------------------------------------------ */

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8001";
const DEFAULT_TIMEOUT_MS = 15_000; // 15-second timeout for every request

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
    this.name = "ApiError";
  }
}

/** Wraps a promise with an AbortController timeout. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      controller.signal.addEventListener("abort", () =>
        reject(new ApiError(0, `请求超时（${ms / 1000} 秒）`))
      );
    }),
  ]).finally(() => clearTimeout(timer));
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${BASE_URL}${path}`;

  let res: Response;
  try {
    res = await withTimeout(
      fetch(url, {
        headers: {
          "Content-Type": "application/json",
          ...options?.headers,
        },
        ...options,
      }),
      DEFAULT_TIMEOUT_MS,
    );
  } catch (err: any) {
    // Network-level error — backend is likely not running
    if (
      err instanceof TypeError ||
      err.name === "TypeError" ||
      err.message?.includes("fetch") ||
      err.message?.includes("NetworkError") ||
      err.message?.includes("Failed to fetch") ||
      err.message?.includes("请求超时")
    ) {
      const hint =
        err.message?.includes("请求超时")
          ? `请求超时，后端响应过慢（超过 ${DEFAULT_TIMEOUT_MS / 1000} 秒）。`
          : `无法连接到后端服务。请确认：\n① 后端是否已启动（uvicorn main:app --port 8000）\n② 后端地址是否正确（当前: ${BASE_URL}）\n③ 是否被防火墙拦截`;
      throw new ApiError(0, hint);
    }
    throw new ApiError(0, err.message || "未知网络错误");
  }

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || body.message || detail;
    } catch {}
    throw new ApiError(res.status, detail);
  }

  return res.json();
}

// -------------------------------------------------------------------
// Health
// -------------------------------------------------------------------
export const checkHealth = () => request<{ status: string; version: string }>("/api/health");

// -------------------------------------------------------------------
// Account
// -------------------------------------------------------------------
export const getAccount = () => request<any>("/api/account");
export const resetAccount = (initialCash: number) =>
  request<any>("/api/account/reset", {
    method: "POST",
    body: JSON.stringify({ initial_cash: initialCash }),
  });
export const getEquityCurve = () => request<any[]>("/api/account/equity-curve");
export const getAccountRisk = () => request<any[]>("/api/account/risk");

// -------------------------------------------------------------------
// Stocks
// -------------------------------------------------------------------
export const getStocks = () => request<any[]>("/api/stocks");
export const getStock = (code: string) => request<any>(`/api/stocks/${code}`);
export const getStockQuotes = (code: string) => request<any[]>(`/api/stocks/${code}/quotes`);
export const syncStock = (code: string) =>
  request<any>(`/api/stocks/${code}/sync`, { method: "POST" });
export const getVisibleQuotes = (code: string, date: string) =>
  request<any>(`/api/stocks/${code}/visible-quotes?date=${date}`);

// -------------------------------------------------------------------
// Scenarios
// -------------------------------------------------------------------
export const getScenarios = () => request<any[]>("/api/scenarios");
export const getScenario = (id: number) => request<any>(`/api/scenarios/${id}`);
export const createScenario = (data: any) =>
  request<any>("/api/scenarios", { method: "POST", body: JSON.stringify(data) });
export const startScenario = (id: number, initialCash?: number) =>
  request<any>(`/api/scenarios/${id}/start?initial_cash=${initialCash || 100000}`, {
    method: "POST",
  });
export const nextDay = (id: number) =>
  request<any>(`/api/scenarios/${id}/next-day`, { method: "POST" });
export const finishScenario = (id: number) =>
  request<any>(`/api/scenarios/${id}/finish`, { method: "POST" });
export const getScenarioState = (id: number) => request<any>(`/api/scenarios/${id}/state`);
export const getScenarioResult = (id: number) => request<any>(`/api/scenarios/${id}/result`);

// -------------------------------------------------------------------
// Trades
// -------------------------------------------------------------------
export const buyStock = (data: {
  session_id: number;
  stock_code: string;
  quantity: number;
  reason: string;
  expected_target?: string;
  max_acceptable_loss?: string;
  planned_holding_days?: string;
  risk_factors?: string;
}) => request<any>("/api/trades/buy", { method: "POST", body: JSON.stringify(data) });

export const sellStock = (data: {
  session_id: number;
  stock_code: string;
  quantity: number;
  reason: string;
  expected_target?: string;
  max_acceptable_loss?: string;
  planned_holding_days?: string;
  risk_factors?: string;
}) => request<any>("/api/trades/sell", { method: "POST", body: JSON.stringify(data) });

export const getTrades = (params?: {
  scenario_id?: number;
  stock_code?: string;
  trade_type?: string;
  start_date?: string;
  end_date?: string;
}) => {
  const search = new URLSearchParams();
  if (params?.scenario_id) search.set("scenario_id", String(params.scenario_id));
  if (params?.stock_code) search.set("stock_code", params.stock_code);
  if (params?.trade_type) search.set("trade_type", params.trade_type);
  if (params?.start_date) search.set("start_date", params.start_date);
  if (params?.end_date) search.set("end_date", params.end_date);
  const qs = search.toString();
  return request<any[]>(`/api/trades${qs ? `?${qs}` : ""}`);
};

export const getTrade = (id: number) => request<any>(`/api/trades/${id}`);

// -------------------------------------------------------------------
// Positions
// -------------------------------------------------------------------
export const getPositions = () => request<any[]>("/api/positions");
export const getPosition = (stockCode: string) => request<any>(`/api/positions/${stockCode}`);

// -------------------------------------------------------------------
// Review
// -------------------------------------------------------------------
export const getReviewSummary = () => request<any>("/api/review/summary");
export const getReview = (scenarioId: number) => request<any>(`/api/review/${scenarioId}`);
export const generateReview = (scenarioId: number) =>
  request<any>(`/api/review/${scenarioId}/generate`, { method: "POST" });
export const generateAIReview = (sessionId: number, scenarioId?: number) =>
  request<any>(`/api/review/${scenarioId || 0}/generate-ai-review`, {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId }),
  });

// -------------------------------------------------------------------
// Behavior
// -------------------------------------------------------------------
export const getBehaviorDiagnosis = () => request<any>("/api/behavior/diagnosis");
export const getBehaviorDiagnosisByScenario = (scenarioId: number) =>
  request<any>(`/api/behavior/diagnosis/${scenarioId}`);
export const generateBehaviorDiagnosis = (sessionId: number) =>
  request<any>(`/api/behavior/diagnosis/${sessionId}/generate`, { method: "POST" });

// -------------------------------------------------------------------
// Settings
// -------------------------------------------------------------------
export const getSettings = () => request<any>("/api/settings");
export const updateSettings = (data: Record<string, any>) =>
  request<any>("/api/settings", { method: "PUT", body: JSON.stringify(data) });

// -------------------------------------------------------------------
// Data
// -------------------------------------------------------------------
export const syncStocks = () => request<any>("/api/data/sync-stocks", { method: "POST" });
export const syncQuotes = () => request<any>("/api/data/sync-quotes", { method: "POST" });
export const initDemoData = () => request<any>("/api/data/init-demo-data", { method: "POST" });

// -------------------------------------------------------------------
// AI
// -------------------------------------------------------------------
export const getAIStatus = () => request<{ available: boolean; model: string }>("/api/ai/status");
export const postAIReview = (sessionId: number, scenarioId?: number) =>
  request<any>("/api/ai/review", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId, scenario_id: scenarioId }),
  });
export const postAIBehaviorSummary = (sessionId: number) =>
  request<any>("/api/ai/behavior-summary", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId }),
  });

// -------------------------------------------------------------------
// Dashboard
// -------------------------------------------------------------------
export const getDashboard = async () => {
  const [account, scenarios, review] = await Promise.allSettled([
    getAccount().catch(() => null),
    getScenarios().catch(() => []),
    getReviewSummary().catch(() => null),
  ]);

  const accountData = account.status === "fulfilled" ? account.value : null;
  const scenarioList: any[] = scenarios.status === "fulfilled" ? scenarios.value : [];
  const reviewData = review.status === "fulfilled" ? review.value : null;

  // If ALL three requests failed, the backend is likely down — throw
  if (!accountData && scenarioList.length === 0 && !reviewData) {
    throw new ApiError(0, "无法连接到后端服务。请确认：\n① 后端是否已启动（uvicorn main:app --port 8000）\n② 后端地址是否正确（当前: " + BASE_URL + "）\n③ 是否被防火墙拦截");
  }

  return {
    account: accountData,
    recent_scenario: scenarioList.find((s: any) => s.status === "active" || s.status === "finished") || scenarioList[0] || null,
    recent_review: reviewData,
    recommended_scenarios: scenarioList.filter((s: any) => s.status === "ready").slice(0, 3),
    behavior_alerts: [],
    disclaimer: "本系统仅用于模拟投资训练、学习辅助和风险复盘，不构成任何投资建议。投资有风险，入市需谨慎。",
  };
};
