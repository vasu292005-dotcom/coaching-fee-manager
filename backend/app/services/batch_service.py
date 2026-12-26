from typing import Optional
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.schemas import BatchCreate, BatchListResponse, BatchResponse, BatchUpdate
from app.services import mock_store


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

        res = (
            client.table("batches")
            .insert(
                {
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
                }
            )
            .execute()
        )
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
