from functools import lru_cache
from typing import Optional
from supabase import Client, create_client
from app.config import get_settings


@lru_cache(maxsize=1)
def get_supabase_client() -> Optional[Client]:
    """
    Create a server-side Supabase client from environment variables.
    NOTE: When configured with SUPABASE_SERVICE_ROLE_KEY, this client bypasses RLS.
    Every service function using it MUST explicitly scope queries by `owner_id == current_user.id`.
    """
    settings = get_settings()
    api_key = settings.supabase_service_role_key or settings.supabase_anon_key
    if not settings.supabase_url or not api_key:
        return None
    return create_client(settings.supabase_url, api_key)


def get_supabase_auth_client() -> Optional[Client]:
    """Create a Supabase client with the anon/service key for JWT verification calls."""
    settings = get_settings()
    api_key = settings.supabase_anon_key or settings.supabase_service_role_key
    if not settings.supabase_url or not api_key:
        return None
    return create_client(settings.supabase_url, api_key)


def get_supabase_user_client(access_token: Optional[str]) -> Optional[Client]:
    """
    Create a user-JWT-scoped Supabase client using the anon key + caller's Bearer JWT
    so PostgreSQL Row Level Security (`auth.uid()`) is enforced directly by Supabase.
    """
    if not access_token:
        return None
    settings = get_settings()
    api_key = settings.supabase_anon_key or settings.supabase_service_role_key
    if not settings.supabase_url or not api_key:
        return None
    client = create_client(settings.supabase_url, api_key)
    try:
        client.postgrest.auth(access_token)
    except Exception:
        return None
    return client
