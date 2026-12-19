from app.config import get_settings
from app.database import get_supabase_client
from app.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.schemas import (
    TeacherAccountResponse,
    TeacherInviteRequest,
    TeacherListResponse,
    TeacherUpdateRequest,
)
from app.services import mock_store


def _to_teacher_response(profile: dict) -> TeacherAccountResponse:
    return TeacherAccountResponse(
        id=profile["id"],
        email=profile["email"],
        full_name=profile["full_name"],
        role="teacher",
        is_active=bool(profile["is_active"]),
        can_record_payments=bool(profile.get("can_record_payments", False)),
        can_view_payments=bool(profile.get("can_view_payments", False)),
        invite_status=profile.get("invite_status", "accepted"),
    )


def list_teachers() -> TeacherListResponse:
    teachers = [
        _to_teacher_response(p)
        for p in mock_store.STAFF_PROFILES
        if p["role"] == "teacher"
    ]
    return TeacherListResponse(total=len(teachers), items=teachers)


def invite_teacher(
    payload: TeacherInviteRequest,
    invited_by_id: str,
    coaching_centre_id: str = mock_store.DEFAULT_COACHING_CENTRE_ID,
) -> TeacherAccountResponse:
    """
    Administrator-only teacher invitation workflow.
    Always provisions the invited user with role='teacher' (never admin).
    """
    if any(p["email"].lower() == payload.email for p in mock_store.STAFF_PROFILES):
        raise ConflictError(f"A staff account with email '{payload.email}' already exists.")

    settings = get_settings()
    supa_admin = get_supabase_client()
    invited_user_id = f"usr-tch-{len(mock_store.STAFF_PROFILES) + 10}"

    if supa_admin is not None and not settings.use_mock_data:
        res = supa_admin.auth.admin.invite_user_by_email(
            payload.email,
            options={
                "data": {"full_name": payload.full_name},
            },
        )
        supa_user = getattr(res, "user", None)
        if supa_user:
            invited_user_id = str(supa_user.id)
            supa_admin.auth.admin.update_user_by_id(
                invited_user_id,
                {
                    "app_metadata": {
                        "role": "teacher",
                        "full_name": payload.full_name,
                        "is_active": True,
                        "can_record_payments": payload.can_record_payments,
                        "can_view_payments": payload.can_view_payments or payload.can_record_payments,
                        "invited_by": invited_by_id,
                        "coaching_centre_id": coaching_centre_id,
                    }
                },
            )

    new_teacher = {
        "id": invited_user_id,
        "email": payload.email,
        "full_name": payload.full_name.strip(),
        "role": "teacher",
        "coaching_centre_id": coaching_centre_id,
        "is_active": True,
        "can_record_payments": payload.can_record_payments,
        "can_view_payments": payload.can_view_payments or payload.can_record_payments,
        "invite_status": "invited",
    }
    mock_store.STAFF_PROFILES.append(new_teacher)
    return _to_teacher_response(new_teacher)


def update_teacher_permissions(
    teacher_id: str,
    payload: TeacherUpdateRequest,
    actor_id: str,
) -> TeacherAccountResponse:
    target = next((p for p in mock_store.STAFF_PROFILES if p["id"] == teacher_id), None)
    if not target:
        raise NotFoundError(f"Teacher account '{teacher_id}' not found.")
    if target["role"] != "teacher" or target["id"] == actor_id:
        raise ForbiddenError("Administrator accounts cannot be modified through teacher management.")

    if payload.is_active is not None:
        target["is_active"] = payload.is_active
    if payload.can_record_payments is not None:
        target["can_record_payments"] = payload.can_record_payments
        if payload.can_record_payments:
            target["can_view_payments"] = True
    if payload.can_view_payments is not None:
        target["can_view_payments"] = payload.can_view_payments

    return _to_teacher_response(target)
