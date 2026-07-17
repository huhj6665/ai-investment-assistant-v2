"""
Health-check endpoint — lightweight, never crashes, never blocks.

This endpoint does NOT require a working database connection.
It always returns 200 OK so that load-balancers and frontend
connectivity checks can verify the backend process is alive.
"""

from fastapi import APIRouter

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check():
    """
    Lightweight health check — does NOT depend on MySQL / AkShare / DeepSeek.

    Returns the backend process status.  Database and external-service
    status are reported on a best-effort basis and failures here never
    cause a 5xx response.
    """
    from config import settings

    # ---- database check (best-effort, fast) ----
    db_ok = False
    try:
        from database import engine
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        pass

    # ---- akshare check ----
    akshare_ok = False
    try:
        import akshare  # noqa: F401
        akshare_ok = True
    except ImportError:
        pass

    # ---- overall status ----
    # The backend process itself is always "ok" as long as this handler runs.
    overall = "ok" if db_ok else "degraded"

    return {
        "status": overall,
        "service": "a-stock-training-arena",
        "version": "1.0.0",
        "port": 8001,
        "database": "connected" if db_ok else "disconnected",
        "akshare": "available" if akshare_ok else "unavailable (mock fallback active)",
        "deepseek": "configured" if settings.has_deepseek else "not configured (mock fallback active)",
        "environment": settings.APP_ENV,
    }
