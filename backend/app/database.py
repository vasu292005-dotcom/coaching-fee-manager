from functools import lru_cache
from typing import Optional
from supabase import Client, create_client
from app.config import get_settings


@lru_cache(maxsize=1)
def get_supabase_client() -> Optional[Client]:
    """
    Create a server-side Supabase client from environment variables.
    Returns None when Supabase credentials are not yet configured in .env.
    """
    settings = get_settings()
    api_key = settings.supabase_service_role_key or settings.supabase_anon_key
    if not settings.supabase_url or not api_key:
        return None
    return create_client(settings.supabase_url, api_key)


def get_supabase_auth_client() -> Optional[Client]:
    """
    Create a Supabase client with the anon/service key for JWT verification calls.
    """
    settings = get_settings()
    api_key = settings.supabase_anon_key or settings.supabase_service_role_key
    if not settings.supabase_url or not api_key:
        return None
    return create_client(settings.supabase_url, api_key)
