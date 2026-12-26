from functools import lru_cache
import threading
from typing import Optional
import httpx
from supabase import Client, create_client
from supabase.lib.client_options import SyncClientOptions
from app.config import get_settings

_POOL_LOCK = threading.Lock()
_SHARED_HTTP_POOL: Optional[httpx.Client] = None


def _get_pooled_http_client() -> httpx.Client:
    """
    Maintain a shared, thread-safe httpx connection pool for keep-alive HTTP/PostgREST
    connections instead of opening a fresh TCP/TLS socket per request.
    """
    global _SHARED_HTTP_POOL
    with _POOL_LOCK:
        if _SHARED_HTTP_POOL is None or _SHARED_HTTP_POOL.is_closed:
            settings = get_settings()
            limits = httpx.Limits(
                max_connections=settings.db_pool_max_connections,
                max_keepalive_connections=settings.db_pool_max_keepalive,
                keepalive_expiry=30.0,
            )
            timeout = httpx.Timeout(settings.db_pool_timeout_seconds, connect=5.0)
            _SHARED_HTTP_POOL = httpx.Client(limits=limits, timeout=timeout)
        return _SHARED_HTTP_POOL


def _build_client_options(
    *,
    use_shared_pool: bool = True,
    extra_headers: Optional[dict[str, str]] = None,
) -> SyncClientOptions:
    settings = get_settings()
    kwargs: dict = {
        "auto_refresh_token": False,
        "persist_session": False,
        "postgrest_client_timeout": settings.db_pool_timeout_seconds,
        "storage_client_timeout": 20,
        "httpx_client": _get_pooled_http_client() if use_shared_pool else None,
    }
    if extra_headers:
        kwargs["headers"] = extra_headers
    return SyncClientOptions(**kwargs)


def get_pool_stats() -> dict:
    settings = get_settings()
    with _POOL_LOCK:
        pool_open = _SHARED_HTTP_POOL is not None and not _SHARED_HTTP_POOL.is_closed
    return {
        "http_pool_active": pool_open,
        "max_connections": settings.db_pool_max_connections,
        "max_keepalive_connections": settings.db_pool_max_keepalive,
        "timeout_seconds": settings.db_pool_timeout_seconds,
        "pgbouncer_configured": bool(settings.database_pool_url),
    }


def close_connection_pools() -> None:
    global _SHARED_HTTP_POOL
    get_supabase_client.cache_clear()
    with _POOL_LOCK:
        if _SHARED_HTTP_POOL is not None and not _SHARED_HTTP_POOL.is_closed:
            _SHARED_HTTP_POOL.close()
        _SHARED_HTTP_POOL = None


@lru_cache(maxsize=1)
def get_supabase_client() -> Optional[Client]:
    """
    Create a pooled server-side Supabase client from environment variables.
    NOTE: When configured with SUPABASE_SERVICE_ROLE_KEY, this client bypasses RLS.
    Every service function using it MUST explicitly scope queries by `owner_id == current_user.id`.
    """
    settings = get_settings()
    api_key = settings.supabase_service_role_key or settings.supabase_anon_key
    if not settings.supabase_url or not api_key:
        return None
    return create_client(settings.supabase_url, api_key, options=_build_client_options())


def get_supabase_auth_client() -> Optional[Client]:
    """Create a pooled Supabase client with the anon/service key for JWT verification calls."""
    settings = get_settings()
    api_key = settings.supabase_anon_key or settings.supabase_service_role_key
    if not settings.supabase_url or not api_key:
        return None
    return create_client(settings.supabase_url, api_key, options=_build_client_options())


def get_supabase_user_client(access_token: Optional[str]) -> Optional[Client]:
    """
    Create a pooled user-JWT-scoped Supabase client using the anon key + caller's Bearer JWT
    so PostgreSQL Row Level Security (`auth.uid()`) is enforced directly by Supabase.
    """
    if not access_token:
        return None
    settings = get_settings()
    api_key = settings.supabase_anon_key or settings.supabase_service_role_key
    if not settings.supabase_url or not api_key:
        return None
    client = create_client(
        settings.supabase_url,
        api_key,
        options=_build_client_options(
            use_shared_pool=False,
            extra_headers={"Authorization": f"Bearer {access_token}"},
        ),
    )
    try:
        client.postgrest.auth(access_token)
    except Exception:
        return None
    return client
