from datetime import date, datetime, timezone
import re
import secrets
from typing import Optional
from app.config import get_settings
from app.database import (
    get_supabase_auth_client,
    get_supabase_client,
    get_supabase_user_client,
)
from app.exceptions import (
    AppException,
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationException,
)
from app.schemas import (
    BatchCreate,
    BatchInviteResponse,
    BatchListResponse,
    BatchResponse,
    BatchUpdate,
    PublicBatchInviteResponse,
    PublicStudentRegisterRequest,
    PublicStudentRegisterResponse,
)
from app.services import mock_store


def _generate_invite_token() -> str:
    return secrets.token_urlsafe(16)


def _normalize_phone_digits(phone: str) -> str:
    digits = re.sub(r"\D", "", str(phone or ""))
    if len(digits) == 12 and digits.startswith("91"):
        return digits[2:]
    return digits


def _count_students(batch_id: str, owner_id: str) -> int:
    return sum(
        1 for s in mock_store.STUDENTS if s["owner_id"] == owner_id and s["batch_id"] == batch_id
    )


def _to_batch_response(batch: dict, student_count: Optional[int] = None) -> BatchResponse:
    owner_id = batch["owner_id"]
    count = student_count if student_count is not None else _count_students(batch["id"], owner_id)
    return BatchResponse(
        id=batch["id"],
        code=batch.get("code") or batch.get("batch_code") or batch["id"].upper(),
        name=batch.get("name") or batch.get("batch_name") or "",
        class_level=batch.get("class_level") or batch.get("class") or "11th",
        stream=batch.get("stream") or "Science",
        subjects=list(batch.get("subjects") or []),
        days_of_classes=list(batch.get("days_of_classes") or batch.get("days") or []),
        start_time=str(batch.get("start_time") or "16:00")[:5],
        end_time=str(batch.get("end_time") or "18:00")[:5],
        monthly_fee=int(batch.get("monthly_fee") or 4500),
        fee_pattern=batch.get("fee_pattern") or "monthly",
        capacity=int(batch.get("capacity") or 30),
        room=batch.get("room") or "Classroom A",
        status="active" if batch.get("is_active", True) and batch.get("status", "active") == "active" else "inactive",
        student_count=count,
        invite_token=batch.get("invite_token") or None,
        invite_enabled=bool(batch.get("invite_enabled", True)),
    )


def _next_batch_code(class_level: str, owner_id: str) -> str:
    cleaned = "".join(ch for ch in (class_level or "") if ch.isalnum()).upper()
    digits = "".join(ch for ch in cleaned if ch.isdigit())
    token = digits[:4] if digits else (cleaned[:4] or "GEN")
    prefix = f"BATCH-{token}"
    existing_codes = {
        str(b.get("code") or "").upper()
        for b in mock_store.BATCHES.values()
        if b["owner_id"] == owner_id
    }
    for suffix in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        candidate = f"{prefix}{suffix}"
        if candidate not in existing_codes:
            return candidate
    owner_batches = sum(1 for b in mock_store.BATCHES.values() if b["owner_id"] == owner_id)
    return f"{prefix}-{owner_batches + 1}"


def _get_db_client(access_token: Optional[str]):
    return get_supabase_user_client(access_token) or get_supabase_client()


def list_batches(
    owner_id: str,
    class_level: Optional[str] = None,
    search: Optional[str] = None,
    access_token: Optional[str] = None,
) -> BatchListResponse:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        query = client.table("batches").select("*").eq("owner_id", owner_id)
        if class_level:
            query = query.eq("class", class_level)
        rows = getattr(query.execute(), "data", None) or []

        stu_rows = (
            getattr(
                client.table("students").select("id, batch_id").eq("owner_id", owner_id).execute(),
                "data",
                None,
            )
            or []
        )
        counts: dict[str, int] = {}
        for s in stu_rows:
            bid = str(s.get("batch_id") or "")
            counts[bid] = counts.get(bid, 0) + 1

        q = (search or "").strip().lower()
        items: list[BatchResponse] = []
        for row in rows:
            days = list(row.get("days") or [])
            if q:
                hay = f"{row.get('batch_code', '')} {row.get('batch_name', '')} {row.get('stream', '')} {' '.join(days)}".lower()
                if q not in hay:
                    continue
            items.append(_to_batch_response(row, student_count=counts.get(str(row["id"]), 0)))
        return BatchListResponse(total=len(items), items=items)

    q = (search or "").strip().lower()
    items = []
    for batch in mock_store.BATCHES.values():
        if batch["owner_id"] != owner_id:
            continue
        if class_level and batch["class_level"] != class_level:
            continue
        if q:
            haystack = (
                f"{batch.get('code', '')} {batch['name']} {batch.get('stream', '')} "
                f"{' '.join(batch.get('days_of_classes') or [])}"
            ).lower()
            if q not in haystack:
                continue
        items.append(_to_batch_response(batch))
    return BatchListResponse(total=len(items), items=items)


def create_batch(
    owner_id: str,
    payload: BatchCreate,
    access_token: Optional[str] = None,
) -> BatchResponse:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        existing_rows = (
            getattr(
                client.table("batches").select("batch_code").eq("owner_id", owner_id).execute(),
                "data",
                None,
            )
            or []
        )
        cleaned = "".join(ch for ch in (payload.class_level or "") if ch.isalnum()).upper()
        digits = "".join(ch for ch in cleaned if ch.isdigit())
        token = digits[:4] if digits else (cleaned[:4] or "GEN")
        prefix = f"BATCH-{token}"
        used_codes = {str(r.get("batch_code") or "").upper() for r in existing_rows}
        code = payload.code.strip().upper() if payload.code else next(
            (f"{prefix}{c}" for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ" if f"{prefix}{c}" not in used_codes),
            f"{prefix}-{len(existing_rows) + 1}",
        )
        if code in used_codes:
            raise ConflictError(f"Batch code '{code}' already exists for your account.")

        insert_payload = {
            "owner_id": owner_id,
            "batch_code": code,
            "batch_name": payload.name.strip(),
            "class": payload.class_level,
            "days": list(payload.days_of_classes) or ["Monday", "Wednesday", "Friday"],
            "start_time": payload.start_time,
            "end_time": payload.end_time,
            "stream": payload.stream.strip() or "Science",
            "subjects": [s.strip() for s in payload.subjects if s.strip()],
            "monthly_fee": payload.monthly_fee,
            "fee_pattern": payload.fee_pattern,
            "capacity": payload.capacity,
            "room": payload.room.strip() or "Classroom A",
            "is_active": True,
            "invite_token": _generate_invite_token(),
            "invite_enabled": True,
        }
        try:
            res = client.table("batches").insert(insert_payload).execute()
        except Exception as exc:
            err_code = str(getattr(exc, "code", "") or "")
            if err_code in {"PGRST204", "42703"}:
                fallback_payload = {
                    k: v
                    for k, v in insert_payload.items()
                    if k not in {"invite_token", "invite_enabled"}
                }
                res = client.table("batches").insert(fallback_payload).execute()
            else:
                raise
        row = (getattr(res, "data", None) or [None])[0]
        if not row:
            raise NotFoundError("Unable to create batch.")
        return _to_batch_response(row, student_count=0)

    code = payload.code.strip().upper() if payload.code else _next_batch_code(payload.class_level, owner_id)
    if any(
        b["owner_id"] == owner_id and str(b.get("code") or "").upper() == code
        for b in mock_store.BATCHES.values()
    ):
        raise ConflictError(f"Batch code '{code}' already exists for your account.")

    slug = f"{owner_id[:8]}-{code.lower()}"
    batch_id = slug if slug not in mock_store.BATCHES else f"batch-{len(mock_store.BATCHES) + 1}"

    new_batch = {
        "id": batch_id,
        "owner_id": owner_id,
        "code": code,
        "name": payload.name.strip(),
        "class_level": payload.class_level,
        "stream": payload.stream.strip() or "Science",
        "subjects": [s.strip() for s in payload.subjects if s.strip()],
        "days_of_classes": list(payload.days_of_classes),
        "start_time": payload.start_time,
        "end_time": payload.end_time,
        "monthly_fee": payload.monthly_fee,
        "fee_pattern": payload.fee_pattern,
        "capacity": payload.capacity,
        "room": payload.room.strip() or "Classroom A",
        "status": "active",
        "invite_token": _generate_invite_token(),
        "invite_enabled": True,
    }
    mock_store.BATCHES[batch_id] = new_batch
    return _to_batch_response(new_batch)


def update_batch(
    owner_id: str,
    batch_id: str,
    payload: BatchUpdate,
    access_token: Optional[str] = None,
) -> BatchResponse:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        existing_res = (
            client.table("batches").select("*").eq("id", batch_id).eq("owner_id", owner_id).maybe_single().execute()
        )
        existing = getattr(existing_res, "data", None)
        if not existing:
            raise ForbiddenError("Batch not found or belongs to another teacher.")

        patch: dict = {}
        if payload.code is not None:
            patch["batch_code"] = payload.code.strip().upper()
        if payload.name is not None:
            patch["batch_name"] = payload.name.strip()
        if payload.class_level is not None:
            patch["class"] = payload.class_level
        if payload.stream is not None:
            patch["stream"] = payload.stream.strip()
        if payload.subjects is not None:
            patch["subjects"] = [s.strip() for s in payload.subjects if s.strip()]
        if payload.days_of_classes is not None:
            patch["days"] = list(payload.days_of_classes)
        if payload.start_time is not None:
            patch["start_time"] = payload.start_time
        if payload.end_time is not None:
            patch["end_time"] = payload.end_time
        if payload.monthly_fee is not None:
            patch["monthly_fee"] = payload.monthly_fee
        if payload.fee_pattern is not None:
            patch["fee_pattern"] = payload.fee_pattern
        if payload.capacity is not None:
            patch["capacity"] = payload.capacity
        if payload.room is not None:
            patch["room"] = payload.room.strip()
        if payload.status is not None:
            patch["is_active"] = payload.status == "active"

        if patch:
            updated_res = (
                client.table("batches")
                .update(patch)
                .eq("id", batch_id)
                .eq("owner_id", owner_id)
                .execute()
            )
            existing = (getattr(updated_res, "data", None) or [existing])[0]
        return _to_batch_response(existing)

    batch = mock_store.BATCHES.get(batch_id)
    if not batch:
        raise NotFoundError(f"Batch '{batch_id}' was not found.")
    if batch["owner_id"] != owner_id:
        raise ForbiddenError("Cross-teacher access denied: batch belongs to another teacher.")

    if payload.code is not None:
        normalized_code = payload.code.strip().upper()
        if any(
            bid != batch_id
            and b["owner_id"] == owner_id
            and str(b.get("code") or "").upper() == normalized_code
            for bid, b in mock_store.BATCHES.items()
        ):
            raise ConflictError(f"Batch code '{normalized_code}' already exists.")
        batch["code"] = normalized_code

    if payload.name is not None:
        batch["name"] = payload.name.strip()
    if payload.class_level is not None:
        batch["class_level"] = payload.class_level
    if payload.stream is not None:
        batch["stream"] = payload.stream.strip()
    if payload.subjects is not None:
        batch["subjects"] = [s.strip() for s in payload.subjects if s.strip()]
    if payload.days_of_classes is not None:
        batch["days_of_classes"] = list(payload.days_of_classes)
    if payload.start_time is not None:
        batch["start_time"] = payload.start_time
    if payload.end_time is not None:
        batch["end_time"] = payload.end_time
    if payload.monthly_fee is not None:
        batch["monthly_fee"] = payload.monthly_fee
    if payload.fee_pattern is not None:
        batch["fee_pattern"] = payload.fee_pattern
    if payload.capacity is not None:
        batch["capacity"] = payload.capacity
    if payload.room is not None:
        batch["room"] = payload.room.strip()
    if payload.status is not None:
        batch["status"] = payload.status

    return _to_batch_response(batch)


def delete_batch(
    owner_id: str,
    batch_id: str,
    access_token: Optional[str] = None,
) -> dict:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        existing = getattr(
            client.table("batches").select("id").eq("id", batch_id).eq("owner_id", owner_id).maybe_single().execute(),
            "data",
            None,
        )
        if not existing:
            raise ForbiddenError("Batch not found or belongs to another teacher.")

        assigned = getattr(
            client.table("students").select("id").eq("owner_id", owner_id).eq("batch_id", batch_id).limit(1).execute(),
            "data",
            None,
        ) or []
        if len(assigned) > 0:
            raise ConflictError("Cannot delete batch while students are assigned to it.")

        client.table("batches").delete().eq("id", batch_id).eq("owner_id", owner_id).execute()
        return {"deleted": True, "batch_id": batch_id}

    batch = mock_store.BATCHES.get(batch_id)
    if not batch:
        raise NotFoundError(f"Batch '{batch_id}' was not found.")
    if batch["owner_id"] != owner_id:
        raise ForbiddenError("Cross-teacher access denied: batch belongs to another teacher.")

    assigned_count = _count_students(batch_id, owner_id)
    if assigned_count > 0:
        raise ConflictError(
            f"Cannot delete batch '{batch_id}' because {assigned_count} student(s) are assigned to it."
        )

    del mock_store.BATCHES[batch_id]
    return {"deleted": True, "batch_id": batch_id}


def _to_invite_response(
    batch_id: str,
    batch_name: str,
    token: str,
    enabled: bool,
    *,
    batch_code: str = "",
    centre_name: str = "Coaching Fee Manager",
) -> BatchInviteResponse:
    return BatchInviteResponse(
        batch_id=batch_id,
        batch_code=batch_code or batch_id.upper(),
        batch_name=batch_name,
        centre_name=centre_name,
        invite_token=token,
        invite_enabled=enabled,
        invite_path=f"/?join={token}",
    )


def get_batch_invite(
    owner_id: str,
    batch_id: str,
    access_token: Optional[str] = None,
) -> BatchInviteResponse:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        row = getattr(
            client.table("batches")
            .select("*")
            .eq("id", batch_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if not row:
            raise ForbiddenError("Batch not found or belongs to another teacher.")

        token = str(row.get("invite_token") or "").strip()
        enabled = bool(row.get("invite_enabled", True))
        if not token:
            if "invite_token" not in row:
                raise AppException(
                    "Run migration 011_batch_invite_links.sql in Supabase SQL Editor to enable batch invite links.",
                    status_code=503,
                    code="DATABASE_SCHEMA_OUTDATED",
                )
            token = _generate_invite_token()
            client.table("batches").update(
                {
                    "invite_token": token,
                    "invite_enabled": enabled,
                    "invite_updated_at": datetime.now(timezone.utc).isoformat(),
                }
            ).eq("id", batch_id).eq("owner_id", owner_id).execute()
        centre_name = _resolve_centre_name_for_owner(owner_id, client=client)
        return _to_invite_response(
            str(row["id"]),
            str(row.get("batch_name") or ""),
            token,
            enabled,
            batch_code=str(row.get("batch_code") or "").strip().upper(),
            centre_name=centre_name,
        )

    batch = mock_store.BATCHES.get(batch_id)
    if not batch:
        raise NotFoundError(f"Batch '{batch_id}' was not found.")
    if batch["owner_id"] != owner_id:
        raise ForbiddenError("Cross-teacher access denied: batch belongs to another teacher.")
    if not batch.get("invite_token"):
        batch["invite_token"] = _generate_invite_token()
        batch.setdefault("invite_enabled", True)
    return _to_invite_response(
        batch["id"],
        batch["name"],
        batch["invite_token"],
        bool(batch.get("invite_enabled", True)),
        batch_code=str(batch.get("code") or batch["id"]).upper(),
        centre_name=_resolve_centre_name_for_owner(owner_id, client=None),
    )


def regenerate_batch_invite(
    owner_id: str,
    batch_id: str,
    access_token: Optional[str] = None,
) -> BatchInviteResponse:
    new_token = _generate_invite_token()
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        row = getattr(
            client.table("batches")
            .select("*")
            .eq("id", batch_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if not row:
            raise ForbiddenError("Batch not found or belongs to another teacher.")
        if "invite_token" not in row:
            raise AppException(
                "Run migration 011_batch_invite_links.sql in Supabase SQL Editor to enable batch invite links.",
                status_code=503,
                code="DATABASE_SCHEMA_OUTDATED",
            )
        enabled = bool(row.get("invite_enabled", True))
        client.table("batches").update(
            {
                "invite_token": new_token,
                "invite_updated_at": datetime.now(timezone.utc).isoformat(),
            }
        ).eq("id", batch_id).eq("owner_id", owner_id).execute()
        centre_name = _resolve_centre_name_for_owner(owner_id, client=client)
        return _to_invite_response(
            str(row["id"]),
            str(row.get("batch_name") or ""),
            new_token,
            enabled,
            batch_code=str(row.get("batch_code") or "").strip().upper(),
            centre_name=centre_name,
        )

    batch = mock_store.BATCHES.get(batch_id)
    if not batch:
        raise NotFoundError(f"Batch '{batch_id}' was not found.")
    if batch["owner_id"] != owner_id:
        raise ForbiddenError("Cross-teacher access denied: batch belongs to another teacher.")
    batch["invite_token"] = new_token
    return _to_invite_response(
        batch["id"],
        batch["name"],
        new_token,
        bool(batch.get("invite_enabled", True)),
        batch_code=str(batch.get("code") or batch["id"]).upper(),
        centre_name=_resolve_centre_name_for_owner(owner_id, client=None),
    )


def update_batch_invite(
    owner_id: str,
    batch_id: str,
    invite_enabled: bool,
    access_token: Optional[str] = None,
) -> BatchInviteResponse:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        row = getattr(
            client.table("batches")
            .select("*")
            .eq("id", batch_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if not row:
            raise ForbiddenError("Batch not found or belongs to another teacher.")
        if "invite_token" not in row:
            raise AppException(
                "Run migration 011_batch_invite_links.sql in Supabase SQL Editor to enable batch invite links.",
                status_code=503,
                code="DATABASE_SCHEMA_OUTDATED",
            )
        token = str(row.get("invite_token") or "").strip() or _generate_invite_token()
        client.table("batches").update(
            {
                "invite_token": token,
                "invite_enabled": bool(invite_enabled),
                "invite_updated_at": datetime.now(timezone.utc).isoformat(),
            }
        ).eq("id", batch_id).eq("owner_id", owner_id).execute()
        centre_name = _resolve_centre_name_for_owner(owner_id, client=client)
        return _to_invite_response(
            str(row["id"]),
            str(row.get("batch_name") or ""),
            token,
            bool(invite_enabled),
            batch_code=str(row.get("batch_code") or "").strip().upper(),
            centre_name=centre_name,
        )

    batch = mock_store.BATCHES.get(batch_id)
    if not batch:
        raise NotFoundError(f"Batch '{batch_id}' was not found.")
    if batch["owner_id"] != owner_id:
        raise ForbiddenError("Cross-teacher access denied: batch belongs to another teacher.")
    if not batch.get("invite_token"):
        batch["invite_token"] = _generate_invite_token()
    batch["invite_enabled"] = bool(invite_enabled)
    return _to_invite_response(
        batch["id"],
        batch["name"],
        batch["invite_token"],
        bool(invite_enabled),
        batch_code=str(batch.get("code") or batch["id"]).upper(),
        centre_name=_resolve_centre_name_for_owner(owner_id, client=None),
    )


def _resolve_centre_name_for_owner(owner_id: str, client=None) -> str:
    if client is not None:
        settings_row = getattr(
            client.table("app_settings")
            .select("centre_name")
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        name = str((settings_row or {}).get("centre_name") or "").strip()
        if name:
            return name
        profile_row = getattr(
            client.table("profiles")
            .select("full_name")
            .eq("id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        teacher_name = str((profile_row or {}).get("full_name") or "").strip()
        return f"{teacher_name}'s Classes" if teacher_name else "Coaching Fee Manager"

    profile = mock_store.TEACHER_PROFILES.get(owner_id) or {}
    teacher_name = str(profile.get("full_name") or "").strip()
    return f"{teacher_name}'s Classes" if teacher_name else "Coaching Fee Manager"


def _require_clean_invite_token(token: str) -> str:
    clean = str(token or "").strip()
    if len(clean) < 8 or len(clean) > 128 or not re.fullmatch(r"[A-Za-z0-9_-]+", clean):
        raise NotFoundError("This batch registration link is invalid or disabled.")
    return clean


def _generate_student_code(class_level: str, existing_codes: set[str]) -> str:
    cleaned = "".join(ch for ch in (class_level or "") if ch.isalnum()).upper()
    digits = "".join(ch for ch in cleaned if ch.isdigit())
    token = digits[:4] if digits else (cleaned[:4] or "GEN")
    prefix = f"JOIN-{token}"
    for seq in range(1, 10000):
        candidate = f"{prefix}-{seq:03d}"
        if candidate not in existing_codes:
            return candidate
    return f"{prefix}-{secrets.token_hex(3).upper()}"


def get_public_batch_by_token(token: str) -> PublicBatchInviteResponse:
    """
    Return strictly minimal, non-sensitive batch metadata for the public student join form.
    Never leaks teacher email, owner_id, student lists, or other batches.
    """
    clean_token = _require_clean_invite_token(token)
    settings = get_settings()
    if not settings.use_mock_data:
        rpc_client = get_supabase_auth_client() or get_supabase_client()
        if rpc_client is None:
            raise AppException(
                "Batch invite links require Supabase configuration on the server.",
                status_code=503,
                code="INVITE_SERVICE_UNAVAILABLE",
            )
        # Prefer the strict SECURITY DEFINER RPC (works without granting table access to anon)
        try:
            rpc_res = rpc_client.rpc("get_batch_invite_preview", {"p_token": clean_token}).execute()
            rpc_data = getattr(rpc_res, "data", None)
            if rpc_data is None:
                raise NotFoundError(
                    "This batch registration link is invalid or has been disabled by the teacher."
                )
            if isinstance(rpc_data, dict):
                return PublicBatchInviteResponse(**rpc_data)
        except NotFoundError:
            raise
        except Exception as rpc_exc:
            rpc_code = str(getattr(rpc_exc, "code", "") or "")
            if rpc_code not in {"PGRST202", "42883"}:
                raise

        # Fallback: direct service_role query if RPC migration 011 isn't installed yet
        client = get_supabase_client()
        if client is None:
            raise AppException(
                "Run migration 011_batch_invite_links.sql in Supabase SQL Editor to enable student invite links.",
                status_code=503,
                code="DATABASE_SCHEMA_OUTDATED",
            )
        try:
            batch_row = getattr(
                client.table("batches")
                .select(
                    "id, owner_id, batch_code, batch_name, class, stream, subjects, days, start_time, end_time, "
                    "monthly_fee, fee_pattern, capacity, room, is_active, invite_enabled"
                )
                .eq("invite_token", clean_token)
                .maybe_single()
                .execute(),
                "data",
                None,
            )
        except Exception as exc:
            if str(getattr(exc, "code", "") or "") == "42501":
                raise AppException(
                    "Run migration 011_batch_invite_links.sql in Supabase SQL Editor to enable student registration links without login.",
                    status_code=503,
                    code="DATABASE_SCHEMA_OUTDATED",
                ) from exc
            raise
        if not batch_row or not batch_row.get("is_active", True) or not batch_row.get("invite_enabled", True):
            raise NotFoundError("This batch registration link is invalid or has been disabled by the teacher.")

        owner_id = str(batch_row["owner_id"])
        batch_id = str(batch_row["id"])
        stu_rows = (
            getattr(
                client.table("students")
                .select("id")
                .eq("owner_id", owner_id)
                .eq("batch_id", batch_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        capacity = int(batch_row.get("capacity") or 30)
        remaining = max(0, capacity - len(stu_rows))
        return PublicBatchInviteResponse(
            batch_code=str(batch_row.get("batch_code") or batch_id).strip().upper(),
            batch_name=str(batch_row.get("batch_name") or ""),
            class_level=str(batch_row.get("class") or "11th"),
            stream=str(batch_row.get("stream") or "Science"),
            subjects=list(batch_row.get("subjects") or []),
            days_of_classes=list(batch_row.get("days") or []),
            start_time=str(batch_row.get("start_time") or "16:00")[:5],
            end_time=str(batch_row.get("end_time") or "18:00")[:5],
            monthly_fee=int(batch_row.get("monthly_fee") or 0),
            fee_pattern=str(batch_row.get("fee_pattern") or "monthly"),
            room=str(batch_row.get("room") or "Classroom A"),
            capacity=capacity,
            seats_remaining=remaining,
            is_full=remaining == 0,
            centre_name=_resolve_centre_name_for_owner(owner_id, client=client),
        )

    batch = next(
        (b for b in mock_store.BATCHES.values() if b.get("invite_token") == clean_token),
        None,
    )
    if not batch or batch.get("status", "active") != "active" or not batch.get("invite_enabled", True):
        raise NotFoundError("This batch registration link is invalid or has been disabled by the teacher.")

    assigned = _count_students(batch["id"], batch["owner_id"])
    capacity = int(batch.get("capacity") or 30)
    remaining = max(0, capacity - assigned)
    return PublicBatchInviteResponse(
        batch_code=str(batch.get("code") or batch["id"]).upper(),
        batch_name=batch["name"],
        class_level=batch["class_level"],
        stream=batch.get("stream") or "Science",
        subjects=list(batch.get("subjects") or []),
        days_of_classes=list(batch.get("days_of_classes") or []),
        start_time=str(batch.get("start_time") or "16:00")[:5],
        end_time=str(batch.get("end_time") or "18:00")[:5],
        monthly_fee=int(batch.get("monthly_fee") or 0),
        fee_pattern=batch.get("fee_pattern") or "monthly",
        room=batch.get("room") or "Classroom A",
        capacity=capacity,
        seats_remaining=remaining,
        is_full=remaining == 0,
        centre_name=_resolve_centre_name_for_owner(batch["owner_id"], client=None),
    )


def register_student_via_invite(
    token: str,
    payload: PublicStudentRegisterRequest,
) -> PublicStudentRegisterResponse:
    """
    Create a single student strictly inside the batch referenced by `token`.
    Derives owner_id, batch_id, monthly_fee, fee_pattern, class_days, and status server-side.
    """
    if (payload.website or "").strip():
        raise ValidationException("Submission rejected.")

    clean_token = _require_clean_invite_token(token)
    norm_name = " ".join(payload.full_name.strip().split()).lower()
    norm_phone = _normalize_phone_digits(payload.parent_phone)
    joining = payload.joining_date or date.today()

    settings = get_settings()
    if not settings.use_mock_data:
        rpc_client = get_supabase_auth_client() or get_supabase_client()
        if rpc_client is None:
            raise AppException(
                "Batch invite registration requires Supabase configuration on the server.",
                status_code=503,
                code="INVITE_SERVICE_UNAVAILABLE",
            )
        # Prefer the strict SECURITY DEFINER RPC (row-locks batch capacity & enforces isolation)
        try:
            rpc_res = rpc_client.rpc(
                "register_student_by_invite",
                {
                    "p_token": clean_token,
                    "p_full_name": payload.full_name.strip(),
                    "p_class_level": (payload.class_level or "").strip() or None,
                    "p_parent_name": payload.parent_name.strip(),
                    "p_parent_phone": payload.parent_phone.strip(),
                    "p_joining_date": joining.isoformat(),
                    "p_guardian_consent": bool(payload.guardian_consent),
                    "p_fee_pattern": payload.fee_pattern,
                },
            ).execute()
            rpc_data = getattr(rpc_res, "data", None)
            if isinstance(rpc_data, dict):
                return PublicStudentRegisterResponse(**rpc_data)
        except Exception as rpc_exc:
            rpc_code = str(getattr(rpc_exc, "code", "") or "")
            rpc_msg = str(getattr(rpc_exc, "message", "") or "").strip()
            if rpc_code == "P0002":
                raise NotFoundError(
                    rpc_msg or "This batch registration link is invalid or has been disabled by the teacher."
                ) from rpc_exc
            if rpc_code == "23505":
                raise ConflictError(rpc_msg or "Unable to register for this batch.") from rpc_exc
            if rpc_code == "22023":
                raise ValidationException(rpc_msg or "Invalid registration details.") from rpc_exc
            if rpc_code not in {"PGRST202", "42883"}:
                raise

        # Fallback: direct service_role query if RPC migration 011 isn't installed yet
        client = get_supabase_client()
        if client is None:
            raise AppException(
                "Run migration 011_batch_invite_links.sql in Supabase SQL Editor to enable student registration links.",
                status_code=503,
                code="DATABASE_SCHEMA_OUTDATED",
            )
        try:
            batch_row = getattr(
                client.table("batches")
                .select(
                    "id, owner_id, batch_code, batch_name, class, days, monthly_fee, fee_pattern, capacity, is_active, invite_enabled"
                )
                .eq("invite_token", clean_token)
                .maybe_single()
                .execute(),
                "data",
                None,
            )
        except Exception as exc:
            if str(getattr(exc, "code", "") or "") == "42501":
                raise AppException(
                    "Run migration 011_batch_invite_links.sql in Supabase SQL Editor to enable student registration links without login.",
                    status_code=503,
                    code="DATABASE_SCHEMA_OUTDATED",
                ) from exc
            raise
        if not batch_row or not batch_row.get("is_active", True) or not batch_row.get("invite_enabled", True):
            raise NotFoundError("This batch registration link is invalid or has been disabled by the teacher.")

        owner_id = str(batch_row["owner_id"])
        batch_id = str(batch_row["id"])
        batch_code = str(batch_row.get("batch_code") or batch_id).strip().upper()
        batch_name = str(batch_row.get("batch_name") or "")
        batch_class = str(batch_row.get("class") or "11th")
        class_level = (payload.class_level or batch_class).strip()
        monthly_fee = int(batch_row.get("monthly_fee") or 0)
        fee_pattern = payload.fee_pattern or str(batch_row.get("fee_pattern") or "monthly")
        class_days = ", ".join(batch_row.get("days") or []) or "As scheduled"
        capacity = int(batch_row.get("capacity") or 30)

        owner_students = (
            getattr(
                client.table("students")
                .select("id, batch_id, student_code, student_name, parent_phone")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        batch_students = [s for s in owner_students if str(s.get("batch_id") or "") == batch_id]
        if len(batch_students) >= capacity:
            raise ConflictError("This batch is currently full. Please contact your teacher.")

        for existing in batch_students:
            existing_name = " ".join(str(existing.get("student_name") or "").strip().split()).lower()
            existing_phone = _normalize_phone_digits(str(existing.get("parent_phone") or ""))
            if existing_name == norm_name and existing_phone == norm_phone:
                raise ConflictError("You are already registered in this batch.")

        existing_codes = {str(s.get("student_code") or "").upper() for s in owner_students}
        student_code = _generate_student_code(class_level, existing_codes)

        res = (
            client.table("students")
            .insert(
                {
                    "owner_id": owner_id,
                    "student_code": student_code,
                    "student_name": payload.full_name.strip(),
                    "class": class_level,
                    "batch_id": batch_id,
                    "class_days": class_days,
                    "parent_name": payload.parent_name.strip(),
                    "parent_phone": payload.parent_phone.strip(),
                    "monthly_fee": monthly_fee,
                    "fee_pattern": fee_pattern,
                    "joining_date": joining.isoformat(),
                    "is_active": True,
                }
            )
            .execute()
        )
        created = (getattr(res, "data", None) or [None])[0]
        if not created:
            raise AppException("Unable to complete registration. Please retry.", status_code=500)

        centre_name = _resolve_centre_name_for_owner(owner_id, client=client)
        return PublicStudentRegisterResponse(
            student_code=student_code,
            full_name=payload.full_name.strip(),
            class_level=class_level,
            batch_code=batch_code,
            batch_name=batch_name,
            centre_name=centre_name,
            joining_date=joining,
            monthly_fee=monthly_fee,
            fee_pattern=fee_pattern,
            message=f"You have been added to {batch_name}. Your teacher can now manage your fee schedule.",
        )

    batch = next(
        (b for b in mock_store.BATCHES.values() if b.get("invite_token") == clean_token),
        None,
    )
    if not batch or batch.get("status", "active") != "active" or not batch.get("invite_enabled", True):
        raise NotFoundError("This batch registration link is invalid or has been disabled by the teacher.")

    owner_id = batch["owner_id"]
    batch_id = batch["id"]
    batch_students = [
        s for s in mock_store.STUDENTS if s["owner_id"] == owner_id and s["batch_id"] == batch_id
    ]
    capacity = int(batch.get("capacity") or 30)
    if len(batch_students) >= capacity:
        raise ConflictError("This batch is currently full. Please contact your teacher.")

    for existing in batch_students:
        existing_name = " ".join(str(existing.get("full_name") or "").strip().split()).lower()
        existing_phone = _normalize_phone_digits(existing.get("parent_phone", ""))
        if existing_name == norm_name and existing_phone == norm_phone:
            raise ConflictError("You are already registered in this batch.")

    existing_codes = {
        str(s.get("student_id") or "").upper()
        for s in mock_store.STUDENTS
        if s["owner_id"] == owner_id
    }
    class_level = (payload.class_level or batch["class_level"]).strip()
    student_code = _generate_student_code(class_level, existing_codes)
    monthly_fee = int(batch.get("monthly_fee") or 0)
    fee_pattern = payload.fee_pattern or batch.get("fee_pattern") or "monthly"
    class_days = ", ".join(batch.get("days_of_classes") or []) or "As scheduled"

    new_record = {
        "id": f"stu-{len(mock_store.STUDENTS) + 101}",
        "owner_id": owner_id,
        "student_id": student_code,
        "full_name": payload.full_name.strip(),
        "class_level": class_level,
        "batch_id": batch_id,
        "class_days": class_days,
        "parent_name": payload.parent_name.strip(),
        "parent_phone": payload.parent_phone.strip(),
        "monthly_fee": monthly_fee,
        "fee_pattern": fee_pattern,
        "joining_date": joining,
        "status": "active",
    }
    mock_store.STUDENTS.insert(0, new_record)
    mock_store.AUDIT_LOGS.append(
        {
            "owner_id": owner_id,
            "action": "student_self_registered",
            "actor_name": "Student Invite Link",
            "student_id": new_record["id"],
            "batch_id": batch_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    centre_name = _resolve_centre_name_for_owner(owner_id, client=None)
    return PublicStudentRegisterResponse(
        student_code=student_code,
        full_name=payload.full_name.strip(),
        class_level=class_level,
        batch_code=str(batch.get("code") or batch["id"]).upper(),
        batch_name=batch["name"],
        centre_name=centre_name,
        joining_date=joining,
        monthly_fee=monthly_fee,
        fee_pattern=fee_pattern,
        message=f"You have been added to {batch['name']}. Your teacher can now manage your fee schedule.",
    )
