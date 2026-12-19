from typing import Optional
from app.exceptions import ConflictError, NotFoundError
from app.schemas import StudentCreate, StudentListResponse, StudentResponse, StudentUpdate
from app.services import mock_store

SETTLED_STATUSES = {"reconciled", "recorded"}


def _compute_student_totals(student: dict, payments: list[dict]) -> tuple[int, int]:
    joined_month = student["joining_date"].strftime("%Y-%m")
    applicable_months = [m for m in mock_store.SESSION_MONTHS if m >= joined_month]
    total_expected = len(applicable_months) * student["monthly_fee"] if student["status"] == "active" else 0

    total_paid = sum(
        p["amount"]
        for p in payments
        if p["student_id"] == student["id"] and p["status"] in SETTLED_STATUSES
    )
    pending = max(0, total_expected - total_paid)
    return total_paid, pending


def _to_student_response(student: dict) -> StudentResponse:
    batch = mock_store.BATCHES.get(student["batch_id"], {})
    total_paid, pending_fees = _compute_student_totals(student, mock_store.PAYMENTS)
    return StudentResponse(
        id=student["id"],
        student_id=student["student_id"],
        full_name=student["full_name"],
        class_level=student["class_level"],
        batch_id=student["batch_id"],
        batch_name=batch.get("name", "Unassigned"),
        class_days=student["class_days"],
        parent_name=student["parent_name"],
        parent_phone=student["parent_phone"],
        monthly_fee=student["monthly_fee"],
        joining_date=student["joining_date"],
        status=student["status"],
        total_paid=total_paid,
        pending_fees=pending_fees,
    )


def list_students(
    class_level: Optional[str] = None,
    batch_id: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
) -> StudentListResponse:
    q = (search or "").strip().lower()
    filtered = []
    for stu in mock_store.STUDENTS:
        if class_level and stu["class_level"] != class_level:
            continue
        if batch_id and stu["batch_id"] != batch_id:
            continue
        if status and stu["status"] != status:
            continue
        if q and q not in stu["full_name"].lower() and q not in stu["student_id"].lower():
            continue
        filtered.append(_to_student_response(stu))

    return StudentListResponse(total=len(filtered), items=filtered)


def create_student(payload: StudentCreate) -> StudentResponse:
    if any(s["student_id"].upper() == payload.student_id for s in mock_store.STUDENTS):
        raise ConflictError(f"Student ID '{payload.student_id}' already exists.")

    if payload.batch_id not in mock_store.BATCHES:
        raise NotFoundError(f"Batch '{payload.batch_id}' does not exist.")

    new_record = {
        "id": f"stu-{len(mock_store.STUDENTS) + 101}",
        "student_id": payload.student_id,
        "full_name": payload.full_name.strip(),
        "class_level": payload.class_level,
        "batch_id": payload.batch_id,
        "class_days": payload.class_days.strip(),
        "parent_name": payload.parent_name.strip(),
        "parent_phone": payload.parent_phone,
        "monthly_fee": payload.monthly_fee,
        "joining_date": payload.joining_date,
        "status": payload.status,
    }
    mock_store.STUDENTS.insert(0, new_record)
    return _to_student_response(new_record)


def update_student(student_id: str, payload: StudentUpdate) -> StudentResponse:
    target = next((s for s in mock_store.STUDENTS if s["id"] == student_id), None)
    if not target:
        raise NotFoundError(f"Student '{student_id}' was not found.")

    if payload.student_id is not None and any(
        s["id"] != student_id and s["student_id"].upper() == payload.student_id
        for s in mock_store.STUDENTS
    ):
        raise ConflictError(f"Student ID '{payload.student_id}' already exists.")

    if payload.batch_id is not None:
        if payload.batch_id not in mock_store.BATCHES:
            raise NotFoundError(f"Batch '{payload.batch_id}' does not exist.")
        target["batch_id"] = payload.batch_id

    if payload.student_id is not None:
        target["student_id"] = payload.student_id
    if payload.full_name is not None:
        target["full_name"] = payload.full_name.strip()
    if payload.class_level is not None:
        target["class_level"] = payload.class_level
    if payload.class_days is not None:
        target["class_days"] = payload.class_days.strip()
    if payload.parent_name is not None:
        target["parent_name"] = payload.parent_name.strip()
    if payload.parent_phone is not None:
        target["parent_phone"] = payload.parent_phone
    if payload.monthly_fee is not None:
        target["monthly_fee"] = payload.monthly_fee
    if payload.joining_date is not None:
        target["joining_date"] = payload.joining_date
    if payload.status is not None:
        target["status"] = payload.status

    return _to_student_response(target)
