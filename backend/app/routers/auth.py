from fastapi import APIRouter, Depends
from app.auth import AuthenticatedTeacher, get_current_teacher
from app.config import get_settings
from app.database import get_supabase_client
from app.schemas import ProfileUpdateRequest, UserProfileResponse
from app.services import mock_store

router = APIRouter(prefix="/api", tags=["Auth & Teacher Profile"])


@router.get("/auth/me", response_model=UserProfileResponse)
async def get_my_profile(
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> UserProfileResponse:
    """Return the authenticated teacher's profile (all accounts are teachers)."""
    return UserProfileResponse(
        id=current_teacher.id,
        email=current_teacher.email,
        full_name=current_teacher.name,
        role="teacher",
        is_active=current_teacher.is_active,
    )


@router.patch("/auth/me", response_model=UserProfileResponse)
async def update_my_profile(
    payload: ProfileUpdateRequest,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> UserProfileResponse:
    """Update only the authenticated teacher's own display name; role remains fixed as 'teacher'."""
    clean_name = payload.full_name.strip()
    settings = get_settings()
    supa_admin = get_supabase_client()
    if supa_admin is not None and not settings.use_mock_data:
        supa_admin.table("profiles").update({"full_name": clean_name}).eq(
            "id", current_teacher.id
        ).execute()
    elif current_teacher.id in mock_store.TEACHER_PROFILES:
        mock_store.TEACHER_PROFILES[current_teacher.id]["full_name"] = clean_name

    return UserProfileResponse(
        id=current_teacher.id,
        email=current_teacher.email,
        full_name=clean_name,
        role="teacher",
        is_active=current_teacher.is_active,
    )
