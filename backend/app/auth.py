from dataclasses import dataclass
from typing import Optional
import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.config import Settings, get_settings
from app.database import get_supabase_auth_client, get_supabase_client
from app.exceptions import AuthenticationError, ForbiddenError
from app.services import mock_store
from app.services.error_tracking import capture_exception

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedTeacher:
    id: str
    email: Optional[str]
    name: str
    role: str = "teacher"
    is_active: bool = True
    access_token: Optional[str] = None


# Backward-compatible type alias used across routers
AuthenticatedUser = AuthenticatedTeacher


def _resolve_teacher_profile(
    user_id: str,
    email: Optional[str],
    access_token: str,
    settings: Settings,
) -> AuthenticatedTeacher:
    """
    Resolve the authenticated teacher's server-authoritative profile.
    Every verified user is automatically a teacher (`role='teacher'`).
    Never trusts client-supplied metadata for ownership or role escalation.
    """
    supa_admin = get_supabase_client()
    if supa_admin is not None and not settings.use_mock_data:
        try:
            res = (
                supa_admin.table("profiles")
                .select("id, email, full_name, role, is_active")
                .eq("id", user_id)
                .maybe_single()
                .execute()
            )
            row = getattr(res, "data", None)
            if row:
                return AuthenticatedTeacher(
                    id=user_id,
                    email=row.get("email") or email,
                    name=str(row.get("full_name") or (email or "Teacher").split("@")[0]),
                    role="teacher",
                    is_active=bool(row.get("is_active", True)),
                    access_token=access_token,
                )

            # Auto-provision teacher profile if auth user exists before trigger/first profile lookup
            display_name = (email or "Teacher").split("@")[0]
            supa_admin.table("profiles").upsert(
                {
                    "id": user_id,
                    "email": email,
                    "full_name": display_name,
                    "role": "teacher",
                    "is_active": True,
                }
            ).execute()
            return AuthenticatedTeacher(
                id=user_id,
                email=email,
                name=display_name,
                role="teacher",
                is_active=True,
                access_token=access_token,
            )
        except Exception as exc:
            capture_exception(exc, path="/auth/profile-sync", method="INTERNAL")

    if settings.use_mock_data:
        mock_profile = mock_store.TEACHER_PROFILES.get(user_id)
        if mock_profile is None and email:
            mock_profile = next(
                (p for p in mock_store.TEACHER_PROFILES.values() if p["email"].lower() == email.lower()),
                None,
            )
        if mock_profile is not None:
            return AuthenticatedTeacher(
                id=mock_profile["id"],
                email=mock_profile["email"],
                name=mock_profile["full_name"],
                role="teacher",
                is_active=bool(mock_profile.get("is_active", True)),
                access_token=access_token,
            )

        # Auto-provision isolated teacher profile for newly registered OTP test users in mock mode
        default_name = (email or f"Teacher {user_id[:6]}").split("@")[0]
        created = {
            "id": user_id,
            "email": email or f"{user_id}@teacher.local",
            "full_name": default_name,
            "role": "teacher",
            "is_active": True,
        }
        mock_store.TEACHER_PROFILES[user_id] = created
        return AuthenticatedTeacher(
            id=user_id,
            email=created["email"],
            name=created["full_name"],
            role="teacher",
            is_active=True,
            access_token=access_token,
        )

    display_name = (email or "Teacher").split("@")[0]
    return AuthenticatedTeacher(
        id=user_id,
        email=email,
        name=display_name,
        role="teacher",
        is_active=True,
        access_token=access_token,
    )


def _get_jwt_algorithm(token: str) -> str:
    """Inspect the JWT header algorithm without trusting any claims."""
    try:
        header = jwt.get_unverified_header(token)
        return str(header.get("alg") or "").upper()
    except jwt.InvalidTokenError:
        return ""


def _verify_with_jwt_secret(token: str, settings: Settings) -> AuthenticatedTeacher:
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

    return _resolve_teacher_profile(user_id, payload.get("email"), token, settings)


def _verify_with_supabase_api(token: str, settings: Settings) -> AuthenticatedTeacher:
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

    return _resolve_teacher_profile(
        str(supa_user.id),
        getattr(supa_user, "email", None),
        token,
        settings,
    )


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedTeacher:
    """
    FastAPI dependency that verifies a Supabase Bearer JWT and returns the authenticated teacher.
    Supports both legacy HS256 JWT secrets and modern Supabase ES256/asymmetric signing keys
    by verifying authoritatively through Supabase Auth when needed.
    All queries downstream MUST enforce ownership via `owner_id == current_user.id`.
    """
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise AuthenticationError("Missing or malformed Bearer authorization header.")

    token = credentials.credentials.strip()
    alg = _get_jwt_algorithm(token)

    if settings.supabase_jwt_secret and (not alg or alg == "HS256"):
        try:
            teacher = _verify_with_jwt_secret(token, settings)
        except AuthenticationError as exc:
            # Expired tokens stay rejected immediately. For signature/format mismatches
            # (e.g. rotated secret), verify authoritatively via Supabase Auth when configured.
            if "expired" in str(exc).lower() or get_supabase_auth_client() is None:
                raise
            teacher = _verify_with_supabase_api(token, settings)
    elif get_supabase_auth_client() is not None:
        # Modern Supabase projects sign JWTs with ES256/RS256 (JWKS); verify via Supabase Auth.
        teacher = _verify_with_supabase_api(token, settings)
    elif settings.supabase_jwt_secret:
        teacher = _verify_with_jwt_secret(token, settings)
    else:
        raise AuthenticationError(
            "Supabase authentication is not configured. Configure SUPABASE_JWT_SECRET or SUPABASE_URL."
        )

    if not teacher.is_active:
        raise ForbiddenError("Your teacher account is inactive.")

    return teacher


get_current_teacher = get_current_user
