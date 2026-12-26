from fastapi import APIRouter, Depends, File, UploadFile
from app.auth import AuthenticatedTeacher, get_current_teacher
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.exceptions import NotFoundError
from app.schemas import ProfileUpdateRequest, UserProfileResponse
from app.services import avatar_service, mock_store

router = APIRouter(prefix="/api", tags=["Auth & Teacher Profile"])


@router.get("/auth/me", response_model=UserProfileResponse)
async def get_my_profile(
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> UserProfileResponse:
    """Return the authenticated teacher's profile (all accounts are teachers)."""
    avatar_path, avatar_url = avatar_service.get_teacher_avatar_info(
        current_teacher.id,
        access_token=current_teacher.access_token,
    )
    return UserProfileResponse(
        id=current_teacher.id,
        email=current_teacher.email,
        full_name=current_teacher.name,
        role="teacher",
        is_active=current_teacher.is_active,
        avatar_path=avatar_path,
        avatar_url=avatar_url,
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

    avatar_path, avatar_url = avatar_service.get_teacher_avatar_info(
        current_teacher.id,
        access_token=current_teacher.access_token,
    )
    return UserProfileResponse(
        id=current_teacher.id,
        email=current_teacher.email,
        full_name=clean_name,
        role="teacher",
        is_active=current_teacher.is_active,
        avatar_path=avatar_path,
        avatar_url=avatar_url,
    )


@router.post("/auth/me/avatar", response_model=UserProfileResponse)
async def upload_my_avatar(
    file: UploadFile = File(...),
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> UserProfileResponse:
    """Upload or replace only the authenticated teacher's own profile picture (<= 2 MB)."""
    avatar_path, avatar_url = await avatar_service.upload_teacher_avatar(file, current_teacher)
    return UserProfileResponse(
        id=current_teacher.id,
        email=current_teacher.email,
        full_name=current_teacher.name,
        role="teacher",
        is_active=current_teacher.is_active,
        avatar_path=avatar_path,
        avatar_url=avatar_url,
    )


@router.delete("/auth/me/avatar", response_model=UserProfileResponse)
async def delete_my_avatar(
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> UserProfileResponse:
    """Delete the authenticated teacher's profile picture and return to the default initials avatar."""
    avatar_service.delete_teacher_avatar(current_teacher)
    return UserProfileResponse(
        id=current_teacher.id,
        email=current_teacher.email,
        full_name=current_teacher.name,
        role="teacher",
        is_active=current_teacher.is_active,
        avatar_path=None,
        avatar_url=None,
    )


@router.get("/auth/me/avatar/signed-url")
async def get_my_avatar_signed_url(
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> dict:
    """Return a short-lived signed URL for the authenticated teacher's own profile picture."""
    avatar_path, avatar_url = avatar_service.get_teacher_avatar_info(
        current_teacher.id,
        access_token=current_teacher.access_token,
    )
    if not avatar_path or not avatar_url:
        raise NotFoundError("No profile picture is set for your account.")
    return {
        "avatar_path": avatar_path,
        "signed_url": avatar_url,
        "expires_in_seconds": avatar_service.AVATAR_SIGNED_URL_TTL,
    }


@router.delete("/auth/me/data")
async def delete_my_workspace_data(
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> dict:
    """
    Erase all coaching workspace data owned by the authenticated teacher
    (allocations, payments, fee dues, uploads, schedules, students, batches, and profile).
    """
    owner_id = current_teacher.id
    settings = get_settings()
    client = get_supabase_user_client(current_teacher.access_token) or get_supabase_client()

    if client is not None and not settings.use_mock_data:
        upload_rows = (
            getattr(
                client.table("uploads")
                .select("screenshot_path")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        paths = [r["screenshot_path"] for r in upload_rows if r.get("screenshot_path")]
        avatar_path, _ = avatar_service.get_teacher_avatar_info(
            owner_id,
            access_token=current_teacher.access_token,
        )
        if avatar_path:
            paths.append(avatar_path)
        if paths:
            try:
                client.storage.from_("payment-screenshots").remove(paths)
            except Exception:
                pass

        for table in (
            "payment_allocations",
            "payments",
            "fee_dues",
            "uploads",
            "schedules",
            "students",
            "batches",
        ):
            client.table(table).delete().eq("owner_id", owner_id).execute()

        supa_admin = get_supabase_client()
        if supa_admin is not None:
            supa_admin.table("profiles").update(
                {"full_name": "Deleted Teacher", "is_active": False}
            ).eq("id", owner_id).execute()
        return {"deleted": True, "owner_id": owner_id}

    mock_store.PAYMENT_ALLOCATIONS[:] = [
        a for a in mock_store.PAYMENT_ALLOCATIONS if a.get("owner_id") != owner_id
    ]
    mock_store.PAYMENTS[:] = [
        p for p in mock_store.PAYMENTS if p.get("owner_id") != owner_id
    ]
    mock_store.FEE_DUES[:] = [
        d for d in mock_store.FEE_DUES if d.get("owner_id") != owner_id
    ]
    mock_store.UPLOADS[:] = [
        u for u in mock_store.UPLOADS if u.get("owner_id") != owner_id
    ]
    mock_store.STUDENTS[:] = [
        s for s in mock_store.STUDENTS if s.get("owner_id") != owner_id
    ]
    for b_id in [k for k, v in mock_store.BATCHES.items() if v.get("owner_id") == owner_id]:
        mock_store.BATCHES.pop(b_id, None)
    mock_store.TEACHER_PROFILES.pop(owner_id, None)

    return {"deleted": True, "owner_id": owner_id}
