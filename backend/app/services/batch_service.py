from typing import Optional
from app.exceptions import ConflictError, NotFoundError
from app.schemas import BatchCreate, BatchListResponse, BatchResponse, BatchUpdate
from app.services import mock_store


def _count_students(batch_id: str) -> int:
    return sum(1 for s in mock_store.STUDENTS if s["batch_id"] == batch_id)


def _to_batch_response(batch: dict) -> BatchResponse:
    return BatchResponse(
        id=batch["id"],
        code=batch.get("code") or batch["id"].upper(),
        name=batch["name"],
        class_level=batch["class_level"],
        stream=batch.get("stream") or "Science",
        subjects=list(batch.get("subjects") or []),
        days_of_classes=list(batch.get("days_of_classes") or []),
        start_time=batch.get("start_time") or "16:00",
        end_time=batch.get("end_time") or "18:00",
        monthly_fee=int(batch["monthly_fee"]),
        capacity=int(batch.get("capacity") or 30),
        room=batch.get("room") or "Hall A (201)",
        status=batch.get("status") or "active",
        student_count=_count_students(batch["id"]),
    )


def _next_batch_code(class_level: str) -> str:
    prefix = "BATCH-12" if class_level == "12th" else "BATCH-11"
    existing_codes = {str(b.get("code") or "").upper() for b in mock_store.BATCHES.values()}
    for suffix in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        candidate = f"{prefix}{suffix}"
        if candidate not in existing_codes:
            return candidate
    return f"{prefix}-{len(mock_store.BATCHES) + 1}"


def list_batches(
    class_level: Optional[str] = None,
    search: Optional[str] = None,
) -> BatchListResponse:
    q = (search or "").strip().lower()
    items: list[BatchResponse] = []
    for batch in mock_store.BATCHES.values():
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


def create_batch(payload: BatchCreate) -> BatchResponse:
    code = payload.code.strip().upper() if payload.code else _next_batch_code(payload.class_level)
    if any(str(b.get("code") or "").upper() == code for b in mock_store.BATCHES.values()):
        raise ConflictError(f"Batch code '{code}' already exists.")

    slug = code.lower()
    batch_id = slug if slug not in mock_store.BATCHES else f"batch-{len(mock_store.BATCHES) + 1}"

    new_batch = {
        "id": batch_id,
        "code": code,
        "name": payload.name.strip(),
        "class_level": payload.class_level,
        "stream": payload.stream.strip() or "Science",
        "subjects": [s.strip() for s in payload.subjects if s.strip()],
        "days_of_classes": list(payload.days_of_classes),
        "start_time": payload.start_time,
        "end_time": payload.end_time,
        "monthly_fee": payload.monthly_fee,
        "capacity": payload.capacity,
        "room": payload.room.strip() or "Hall A (201)",
        "status": "active",
    }
    mock_store.BATCHES[batch_id] = new_batch
    return _to_batch_response(new_batch)


def update_batch(batch_id: str, payload: BatchUpdate) -> BatchResponse:
    batch = mock_store.BATCHES.get(batch_id)
    if not batch:
        raise NotFoundError(f"Batch '{batch_id}' was not found.")

    if payload.code is not None:
        normalized_code = payload.code.strip().upper()
        if any(
            bid != batch_id and str(b.get("code") or "").upper() == normalized_code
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
    if payload.capacity is not None:
        batch["capacity"] = payload.capacity
    if payload.room is not None:
        batch["room"] = payload.room.strip()
    if payload.status is not None:
        batch["status"] = payload.status

    return _to_batch_response(batch)


def delete_batch(batch_id: str) -> dict:
    if batch_id not in mock_store.BATCHES:
        raise NotFoundError(f"Batch '{batch_id}' was not found.")

    assigned_count = _count_students(batch_id)
    if assigned_count > 0:
        raise ConflictError(
            f"Cannot delete batch '{batch_id}' because {assigned_count} student(s) are assigned to it."
        )

    del mock_store.BATCHES[batch_id]
    return {"deleted": True, "batch_id": batch_id}
