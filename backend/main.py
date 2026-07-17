"""
A-Stock Training Arena — FastAPI Application Entry Point.

A simulated investment training system using real A-stock historical data replay.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db
from config import settings

# ---------------------------------------------------------------------------
# Create FastAPI app
# ---------------------------------------------------------------------------

app = FastAPI(
    title="A股模拟投资靶场 API",
    description="面向投资新手的模拟投资训练系统 — 历史行情回放 + 虚拟账户 + 交易复盘 + 行为诊断",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ---------------------------------------------------------------------------
# CORS — controlled by CORS_ORIGINS environment variable
# ---------------------------------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Register routers
# ---------------------------------------------------------------------------

from routers.health import router as health_router
from routers.account import router as account_router
from routers.stocks import router as stocks_router
from routers.scenarios import router as scenarios_router
from routers.trades import router as trades_router
from routers.positions import router as positions_router
from routers.review import router as review_router
from routers.behavior import router as behavior_router
from routers.settings import router as settings_router
from routers.data import router as data_router
from routers.ai import router as ai_router

app.include_router(health_router)
app.include_router(account_router)
app.include_router(stocks_router)
app.include_router(scenarios_router)
app.include_router(trades_router)
app.include_router(positions_router)
app.include_router(review_router)
app.include_router(behavior_router)
app.include_router(settings_router)
app.include_router(data_router)
app.include_router(ai_router)

# ---------------------------------------------------------------------------
# Startup event
# ---------------------------------------------------------------------------

@app.on_event("startup")
def on_startup():
    """Initialize database tables on startup."""
    try:
        init_db()
        print("[OK] Database tables initialized successfully.")
    except Exception as exc:
        print(f"[WARN] Database initialization failed: {exc}")
        print("[WARN] The API will start, but DB-dependent endpoints may fail.")


# ---------------------------------------------------------------------------
# Root
# ---------------------------------------------------------------------------

@app.get("/")
def root():
    return {
        "name": "A股模拟投资靶场 API",
        "version": "1.0.0",
        "docs": "/docs",
    }
