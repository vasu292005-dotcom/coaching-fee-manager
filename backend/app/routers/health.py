import time
from fastapi import APIRouter, Depends, Response, status
from app.config import Settings, get_settings
from app.database import get_pool_stats, get_supabase_client
from app.schemas import HealthResponse
from app.services.error_tracking import get_error_summary

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health", response_model=HealthResponse)
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Public health check exposing readiness flags and pool telemetry without secrets."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version="0.2.0",
        environment=settings.app_env,
        mock_mode=settings.use_mock_data,
        supabase_configured=settings.supabase_configured,
        gemini_configured=settings.gemini_configured,
        checks={
            "api": "up",
            "database_config": "configured" if settings.supabase_configured else "not_configured",
            "gemini_ai": "configured" if settings.gemini_configured else "mock_fallback",
        },
        pool=get_pool_stats(),
        feature_flags=settings.feature_flags,
    )


@router.get("/health/live")
async def liveness_probe() -> dict:
    """Fast liveness probe for Vercel / load balancers."""
    return {"status": "alive"}


@router.get("/health/ready")
async def readiness_probe(
    response: Response,
    settings: Settings = Depends(get_settings),
) -> dict:
    """
    Deep readiness check verifying connection pool state and (when live DB is active)
    a low-overhead query to Supabase PostgREST.
    """
    db_status = "mock_mode" if settings.use_mock_data else "not_configured"
    db_latency_ms = None
    overall_ok = True

    if settings.supabase_configured and not settings.use_mock_data:
        started = time.perf_counter()
        client = get_supabase_client()
        if client is not None:
            try:
                client.table("profiles").select("id").limit(1).execute()
                db_status = "connected"
            except Exception:
                db_status = "unreachable"
                overall_ok = False
        else:
            db_status = "client_unavailable"
            overall_ok = False
        db_latency_ms = round((time.perf_counter() - started) * 1000, 1)

    if not overall_ok and settings.app_env == "production":
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return {
        "status": "ready" if overall_ok else "degraded",
        "environment": settings.app_env,
        "database": db_status,
        "database_latency_ms": db_latency_ms,
        "pool": get_pool_stats(),
        "feature_flags": settings.feature_flags,
        "error_tracking": get_error_summary(),
    }


@router.get("/feature-flags")
async def get_feature_flags(settings: Settings = Depends(get_settings)) -> dict:
    """Expose non-secret runtime feature flags and current deployment environment."""
    return {
        "environment": settings.app_env,
        "flags": settings.feature_flags,
    }
