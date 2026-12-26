import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DEFAULT_DEV_CORS_ORIGINS: tuple[str, ...] = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)


def parse_cors_origins(raw_origins: str | None, app_env: str) -> tuple[str, ...]:
    """
    Parse explicit CORS origins from CORS_ORIGINS env var.
    - Development defaults to Vite local dev origins.
    - Production never defaults to local dev origins.
    - Wildcard '*' origins are strictly rejected.
    """
    env_name = (app_env or "development").strip().lower()
    if raw_origins is None or not raw_origins.strip():
        return () if env_name == "production" else DEFAULT_DEV_CORS_ORIGINS

    origins: list[str] = []
    for item in raw_origins.split(","):
        cleaned = item.strip().rstrip("/")
        if not cleaned:
            continue
        if cleaned == "*":
            raise ValueError(
                "Unrestricted wildcard CORS origin '*' is not permitted. Configure explicit origins in CORS_ORIGINS."
            )
        origins.append(cleaned)
    return tuple(dict.fromkeys(origins))


@dataclass(frozen=True)
class Settings:
    """Server-side configuration loaded strictly from environment variables."""

    app_name: str
    app_env: str
    cors_origins: tuple[str, ...]
    use_mock_data: bool
    supabase_url: str
    supabase_anon_key: str
    supabase_service_role_key: str
    supabase_jwt_secret: str
    gemini_api_key: str
    gemini_model: str
    database_pool_url: str = ""
    db_pool_max_connections: int = 100
    db_pool_max_keepalive: int = 20
    db_pool_timeout_seconds: float = 12.0
    error_tracking_dsn: str = ""
    feature_ai_extraction: bool = True
    feature_duplicate_guard: bool = True
    feature_error_telemetry: bool = True

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and (self.supabase_service_role_key or self.supabase_anon_key))

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def feature_flags(self) -> dict[str, bool]:
        return {
            "ai_extraction": self.feature_ai_extraction,
            "duplicate_screenshot_guard": self.feature_duplicate_guard,
            "error_telemetry": self.feature_error_telemetry,
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    explicit_env = os.getenv("APP_ENV")
    if explicit_env and explicit_env.strip():
        app_env = explicit_env.strip()
    elif os.getenv("VERCEL") == "1" or os.getenv("VERCEL_ENV"):
        app_env = "production"
    else:
        app_env = "development"

    configured_origins = list(parse_cors_origins(os.getenv("CORS_ORIGINS"), app_env))
    for vercel_host_var in (
        "VERCEL_PROJECT_PRODUCTION_URL",
        "VERCEL_BRANCH_URL",
        "VERCEL_URL",
    ):
        host = os.getenv(vercel_host_var, "").strip().rstrip("/")
        if host:
            origin = host if host.startswith(("http://", "https://")) else f"https://{host}"
            if origin not in configured_origins:
                configured_origins.append(origin)
    origins = tuple(configured_origins)

    # Never allow shared mock data in production even if USE_MOCK_DATA is accidentally true
    raw_use_mock = os.getenv("USE_MOCK_DATA", "true").lower() != "false"
    use_mock_data = False if app_env.lower() == "production" else raw_use_mock

    def _bool_env(name: str, default: bool = True) -> bool:
        raw = os.getenv(name)
        if raw is None or not raw.strip():
            return default
        return raw.strip().lower() not in {"0", "false", "no", "off"}

    def _int_env(name: str, default: int, minimum: int = 1) -> int:
        try:
            return max(minimum, int(os.getenv(name, str(default)).strip()))
        except ValueError:
            return default

    def _float_env(name: str, default: float, minimum: float = 1.0) -> float:
        try:
            return max(minimum, float(os.getenv(name, str(default)).strip()))
        except ValueError:
            return default

    return Settings(
        app_name=os.getenv("APP_NAME", "Coaching Fee Manager API"),
        app_env=app_env,
        cors_origins=origins,
        use_mock_data=use_mock_data,
        supabase_url=os.getenv("SUPABASE_URL", "").strip(),
        supabase_anon_key=(
            os.getenv("SUPABASE_ANON_KEY", "").strip()
            or os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()
        ),
        supabase_service_role_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
        supabase_jwt_secret=os.getenv("SUPABASE_JWT_SECRET", "").strip(),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-flash-latest").strip() or "gemini-flash-latest",
        database_pool_url=os.getenv("DATABASE_POOL_URL", "").strip(),
        db_pool_max_connections=_int_env("DB_POOL_MAX_CONNECTIONS", 100, minimum=5),
        db_pool_max_keepalive=_int_env("DB_POOL_MAX_KEEPALIVE", 20, minimum=1),
        db_pool_timeout_seconds=_float_env("DB_POOL_TIMEOUT_SECONDS", 12.0, minimum=2.0),
        error_tracking_dsn=os.getenv("ERROR_TRACKING_DSN", "").strip(),
        feature_ai_extraction=_bool_env("FEATURE_AI_EXTRACTION", True),
        feature_duplicate_guard=_bool_env("FEATURE_DUPLICATE_SCREENSHOT_GUARD", True),
        feature_error_telemetry=_bool_env("FEATURE_ERROR_TELEMETRY", True),
    )
