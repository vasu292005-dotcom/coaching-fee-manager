from fastapi import APIRouter, Depends
from app.config import Settings, get_settings
from app.schemas import HealthResponse

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health", response_model=HealthResponse)
async def health_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Public health check exposing readiness flags without leaking any secret keys."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        environment=settings.app_env,
        mock_mode=settings.use_mock_data,
        supabase_configured=settings.supabase_configured,
        gemini_configured=settings.gemini_configured,
    )
