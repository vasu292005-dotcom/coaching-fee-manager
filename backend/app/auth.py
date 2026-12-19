from dataclasses import dataclass
from typing import Optional
import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.config import Settings, get_settings
from app.database import get_supabase_auth_client, get_supabase_client
from app.exceptions import AuthenticationError, ForbiddenError
from app.services import mock_store

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    email: Optional[str]
    role: str
    name: str
    coaching_centre_id: Optional[str] = None
    is_active: bool = True
    can_record_payments: bool = False
    can_view_payments: bool = False


def _resolve_profile_claims(
    user_id: str,
    email: Optional[str],
    app_metadata: dict,
    settings: Settings,
) -> AuthenticatedUser:
    """
    Resolve authoritative role and permissions from server-managed sources:
    1. Supabase public.profiles table (via service-role client when configured)
    2. Local mock store / server-managed app_metadata (NEVER user_metadata)
    """
    supa_admin = get_supabase_client()
    if supa_admin is not None and not settings.use_mock_data:
        try:
            res = (
                supa_admin.table("profiles")
                .select("id, full_name, role, is_active, can_record_payments, can_view_payments, coaching_centre_id")
                .eq("id", user_id)
                .single()
                .execute()
            )
            row = getattr(res, "data", None)
            if row:
                role = "admin" if row.get("role") == "admin" else "teacher"
                is_active = bool(row.get("is_active", False))
                return AuthenticatedUser(
                    id=user_id,
                    email=email,
                    role=role,
                    name=str(row.get("full_name") or email or "Staff User"),
                    coaching_centre_id=row.get("coaching_centre_id"),
                    is_active=is_active,
                    can_record_payments=True if role == "admin" else bool(row.get("can_record_payments", False)),
                    can_view_payments=True
                    if role == "admin"
                    else bool(row.get("can_view_payments", False) or row.get("can_record_payments", False)),
                )
        except Exception:
            pass

    # Mock / JWT app_metadata lookup (strictly ignoring user_metadata.role)
    mock_profile = next(
        (
            p
            for p in mock_store.STAFF_PROFILES
            if p["id"] == user_id or (email and p["email"].lower() == email.lower())
        ),
        None,
    )
    if mock_profile is not None:
        role = "admin" if mock_profile["role"] == "admin" else "teacher"
        return AuthenticatedUser(
            id=mock_profile["id"],
            email=mock_profile["email"],
            role=role,
            name=mock_profile["full_name"],
            coaching_centre_id=mock_profile.get("coaching_centre_id"),
            is_active=bool(mock_profile["is_active"]),
            can_record_payments=True if role == "admin" else bool(mock_profile["can_record_payments"]),
            can_view_payments=True
            if role == "admin"
            else bool(mock_profile["can_view_payments"] or mock_profile["can_record_payments"]),
        )

    raw_role = str(app_metadata.get("role") or "teacher").lower()
    role = "admin" if raw_role == "admin" else "teacher"
    is_active = bool(app_metadata.get("is_active", True))
    can_record = True if role == "admin" else bool(app_metadata.get("can_record_payments", False))
    can_view = True if role == "admin" else bool(app_metadata.get("can_view_payments", False) or can_record)
    name = str(app_metadata.get("full_name") or email or "Staff User")
    centre_id = app_metadata.get("coaching_centre_id")

    return AuthenticatedUser(
        id=user_id,
        email=email,
        role=role,
        name=name,
        coaching_centre_id=str(centre_id) if centre_id else None,
        is_active=is_active,
        can_record_payments=can_record,
        can_view_payments=can_view,
    )


def _verify_with_jwt_secret(token: str, settings: Settings) -> AuthenticatedUser:
    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )
    except jwt.ExpiredSignatureError as exc:
        raise AuthenticationError("Authentication token has expired.") from exc
    except jwt.InvalidTokenError as exc:
        raise AuthenticationError("Invalid Supabase authentication token.") from exc

    user_id = str(payload.get("sub") or "").strip()
    if not user_id:
        raise AuthenticationError("Token is missing user subject.")

    app_metadata = payload.get("app_metadata") or {}
    return _resolve_profile_claims(user_id, payload.get("email"), app_metadata, settings)


def _verify_with_supabase_api(token: str, settings: Settings) -> AuthenticatedUser:
    client = get_supabase_auth_client()
    if client is None:
        raise AuthenticationError(
            "Supabase authentication is not configured. Configure SUPABASE_JWT_SECRET or SUPABASE_URL."
        )

    try:
        response = client.auth.get_user(token)
        supa_user = getattr(response, "user", None)
    except Exception as exc:
        raise AuthenticationError("Supabase rejected the access token.") from exc

    if not supa_user:
        raise AuthenticationError("Invalid or expired Supabase session.")

    app_metadata = getattr(supa_user, "app_metadata", None) or {}
    return _resolve_profile_claims(
        str(supa_user.id),
        getattr(supa_user, "email", None),
        app_metadata,
        settings,
    )


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    """
    FastAPI dependency that strictly verifies a Supabase Bearer JWT
    and ensures the user account is active.
    """
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise AuthenticationError("Missing or malformed Bearer authorization header.")

    token = credentials.credentials.strip()
    user = (
        _verify_with_jwt_secret(token, settings)
        if settings.supabase_jwt_secret
        else _verify_with_supabase_api(token, settings)
    )

    if not user.is_active:
        raise ForbiddenError("Your staff account has been deactivated. Contact the administrator.")

    return user


async def require_admin(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Restrict administrative routes (reports, teacher management, student writes) to admin."""
    if current_user.role != "admin":
        raise ForbiddenError("Administrator privileges are required for this action.")
    return current_user


async def require_payment_viewer(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Allow admins or explicitly authorized teachers to view payment history."""
    if current_user.role != "admin" and not current_user.can_view_payments:
        raise ForbiddenError("You do not have permission to view payment history.")
    return current_user


async def require_payment_recorder(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Allow admins or explicitly authorized teachers to record payments."""
    if current_user.role != "admin" and not current_user.can_record_payments:
        raise ForbiddenError("You do not have permission to record fee payments.")
    return current_user
