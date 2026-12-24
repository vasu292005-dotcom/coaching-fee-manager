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

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and (self.supabase_service_role_key or self.supabase_anon_key))

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    app_env = os.getenv("APP_ENV", "development").strip()
    origins = parse_cors_origins(os.getenv("CORS_ORIGINS"), app_env)
    # Never allow shared mock data in production even if USE_MOCK_DATA is accidentally true
    raw_use_mock = os.getenv("USE_MOCK_DATA", "true").lower() != "false"
    use_mock_data = False if app_env.lower() == "production" else raw_use_mock

    return Settings(
        app_name=os.getenv("APP_NAME", "Coaching Fee Manager API"),
        app_env=app_env,
        cors_origins=origins,
        use_mock_data=use_mock_data,
        supabase_url=os.getenv("SUPABASE_URL", "").strip(),
        supabase_anon_key=os.getenv("SUPABASE_ANON_KEY", "").strip(),
        supabase_service_role_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
        supabase_jwt_secret=os.getenv("SUPABASE_JWT_SECRET", "").strip(),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip(),
    )
