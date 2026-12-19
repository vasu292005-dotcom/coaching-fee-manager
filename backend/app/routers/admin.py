from fastapi import APIRouter, Depends, status
from app.auth import AuthenticatedUser, get_current_user, require_admin
from app.schemas import (
    TeacherAccountResponse,
    TeacherInviteRequest,
    TeacherListResponse,
    TeacherUpdateRequest,
    UserProfileResponse,
)
from app.services import teacher_service

router = APIRouter(prefix="/api", tags=["Auth & Admin"])


@router.get("/auth/me", response_model=UserProfileResponse)
async def get_my_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> UserProfileResponse:
    """Return the authenticated user's authoritative server-verified role and permissions."""
    return UserProfileResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.name,
        role="admin" if current_user.role == "admin" else "teacher",
        is_active=current_user.is_active,
        can_record_payments=current_user.can_record_payments,
        can_view_payments=current_user.can_view_payments,
    )


@router.get("/admin/teachers", response_model=TeacherListResponse)
async def list_teachers(
    _admin: AuthenticatedUser = Depends(require_admin),
) -> TeacherListResponse:
    return teacher_service.list_teachers()


@router.post(
    "/admin/teachers/invite",
    response_model=TeacherAccountResponse,
    status_code=status.HTTP_201_CREATED,
)
async def invite_teacher(
    payload: TeacherInviteRequest,
    admin: AuthenticatedUser = Depends(require_admin),
) -> TeacherAccountResponse:
    return teacher_service.invite_teacher(
        payload,
        invited_by_id=admin.id,
        coaching_centre_id=admin.coaching_centre_id or "11111111-1111-4111-8111-111111111111",
    )


@router.patch("/admin/teachers/{teacher_id}", response_model=TeacherAccountResponse)
async def update_teacher(
    teacher_id: str,
    payload: TeacherUpdateRequest,
    admin: AuthenticatedUser = Depends(require_admin),
) -> TeacherAccountResponse:
    return teacher_service.update_teacher_permissions(
        teacher_id=teacher_id,
        payload=payload,
        actor_id=admin.id,
    )
