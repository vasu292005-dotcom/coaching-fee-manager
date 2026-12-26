from typing import Optional
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.schemas import StudentCreate, StudentListResponse, StudentResponse, StudentUpdate
from app.services import fee_allocation_service, mock_store

SETTLED_STATUSES = {"reconciled", "recorded"}


def _get_db_client(access_token: Optional[str]):
    return get_supabase_user_client(access_token) or get_supabase_client()


def _compute_student_totals(student: dict, payments: list[dict], owner_id: str) -> tuple[int, int]:
    joined_month = student["joining_date"].strftime("%Y-%m")
    fee_pattern = student.get("fee_pattern") or "monthly"
    applicable_months = [
        m
        for m in mock_store.SESSION_MONTHS
        if fee_allocation_service.is_billing_month(joined_month, m, fee_pattern)
    ]
    total_expected = (
        len(applicable_months) * student["monthly_fee"] if student["status"] == "active" else 0
    )

    total_paid = sum(
        p["amount"]
        for p in payments
        if p["owner_id"] == owner_id
        and p["student_id"] == student["id"]
        and p["status"] in SETTLED_STATUSES
    )
    pending = max(0, total_expected - total_paid)
    return total_paid, pending


def _to_student_response(student: dict) -> StudentResponse:
    owner_id = student["owner_id"]
    batch = mock_store.BATCHES.get(student["batch_id"], {})
    batch_name = batch.get("name", "Unassigned") if batch.get("owner_id") == owner_id else "Unassigned"
    total_paid, pending_fees = _compute_student_totals(student, mock_store.PAYMENTS, owner_id)
    return StudentResponse(
        id=student["id"],
        student_id=student["student_id"],
        full_name=student["full_name"],
        class_level=student["class_level"],
        batch_id=student["batch_id"],
        batch_name=batch_name,
        class_days=student["class_days"],
        parent_name=student["parent_name"],
        parent_phone=student["parent_phone"],
        monthly_fee=student["monthly_fee"],
        fee_pattern=student.get("fee_pattern") or "monthly",
        joining_date=student["joining_date"],
        status=student["status"],
        total_paid=total_paid,
        pending_fees=pending_fees,
    )


def _db_row_to_student_response(row: dict, paid_by_stu: dict[str, int], due_by_stu: dict[str, int]) -> StudentResponse:
    batch_info = row.get("batches") or {}
    stu_id = str(row["id"])
    total_paid = paid_by_stu.get(stu_id, 0)
    total_due = due_by_stu.get(stu_id, 0)
    return StudentResponse(
        id=stu_id,
        student_id=str(row.get("student_code") or ""),
        full_name=str(row.get("student_name") or ""),
        class_level=str(row.get("class") or "11th"),
        batch_id=str(row.get("batch_id") or ""),
        batch_name=str(batch_info.get("batch_name") or "Unassigned"),
        class_days=str(row.get("class_days") or ", ".join(batch_info.get("days") or [])),
        parent_name=str(row.get("parent_name") or ""),
        parent_phone=str(row.get("parent_phone") or ""),
        monthly_fee=int(row.get("monthly_fee") or 0),
        fee_pattern=str(row.get("fee_pattern") or "monthly"),
        joining_date=row.get("joining_date"),
        status="active" if row.get("is_active", True) else "inactive",
        total_paid=total_paid,
        pending_fees=max(0, total_due - total_paid),
    )


def list_students(
    owner_id: str,
    class_level: Optional[str] = None,
    batch_id: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    access_token: Optional[str] = None,
) -> StudentListResponse:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        query = (
            client.table("students")
            .select("*")
            .eq("owner_id", owner_id)
        )
        if class_level:
            query = query.eq("class", class_level)
        if batch_id:
            query = query.eq("batch_id", batch_id)
        if status:
            query = query.eq("is_active", status == "active")

        rows = getattr(query.execute(), "data", None) or []
        batch_rows = (
            getattr(
                client.table("batches")
                .select("id, batch_name, days")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        batches_by_id = {str(b["id"]): b for b in batch_rows}
        for r in rows:
            r["batches"] = batches_by_id.get(str(r.get("batch_id") or "")) or {}
        pay_rows = (
            getattr(
                client.table("payments")
                .select("student_id, amount, reconciliation_status")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        due_rows = (
            getattr(
                client.table("fee_dues")
                .select("student_id, amount_due")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )

        paid_by_stu: dict[str, int] = {}
        for p in pay_rows:
            if p.get("reconciliation_status") in SETTLED_STATUSES:
                sid = str(p["student_id"])
                paid_by_stu[sid] = paid_by_stu.get(sid, 0) + int(p.get("amount") or 0)

        due_by_stu: dict[str, int] = {}
        for d in due_rows:
            sid = str(d["student_id"])
            due_by_stu[sid] = due_by_stu.get(sid, 0) + int(d.get("amount_due") or 0)

        q = (search or "").strip().lower()
        items: list[StudentResponse] = []
        for r in rows:
            if q:
                if q not in str(r.get("student_name") or "").lower() and q not in str(r.get("student_code") or "").lower():
                    continue
            items.append(_db_row_to_student_response(r, paid_by_stu, due_by_stu))
        return StudentListResponse(total=len(items), items=items)

    q = (search or "").strip().lower()
    filtered = []
    for stu in mock_store.STUDENTS:
        if stu["owner_id"] != owner_id:
            continue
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


def create_student(
    owner_id: str,
    payload: StudentCreate,
    access_token: Optional[str] = None,
) -> StudentResponse:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        dup = getattr(
            client.table("students")
            .select("id")
            .eq("owner_id", owner_id)
            .eq("student_code", payload.student_id)
            .limit(1)
            .execute(),
            "data",
            None,
        ) or []
        if dup:
            raise ConflictError(f"Student ID '{payload.student_id}' already exists for your account.")

        batch_row = getattr(
            client.table("batches")
            .select("id, batch_name, days")
            .eq("id", payload.batch_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if not batch_row:
            raise ForbiddenError("Selected batch does not exist or belongs to another teacher.")

        res = (
            client.table("students")
            .insert(
                {
                    "owner_id": owner_id,
                    "student_code": payload.student_id,
                    "student_name": payload.full_name.strip(),
                    "class": payload.class_level,
                    "batch_id": payload.batch_id,
                    "class_days": payload.class_days.strip(),
                    "parent_name": payload.parent_name.strip(),
                    "parent_phone": payload.parent_phone,
                    "monthly_fee": payload.monthly_fee,
                    "fee_pattern": payload.fee_pattern,
                    "joining_date": payload.joining_date.isoformat(),
                    "is_active": payload.status == "active",
                }
            )
            .execute()
        )
        created = (getattr(res, "data", None) or [None])[0]
        if not created:
            raise NotFoundError("Unable to create student.")
        created["batches"] = batch_row
        return _db_row_to_student_response(created, {}, {})

    # Per-teacher uniqueness for student_id (student_code)
    if any(
        s["owner_id"] == owner_id and s["student_id"].upper() == payload.student_id
        for s in mock_store.STUDENTS
    ):
        raise ConflictError(f"Student ID '{payload.student_id}' already exists for your account.")

    batch = mock_store.BATCHES.get(payload.batch_id)
    if not batch:
        raise NotFoundError(f"Batch '{payload.batch_id}' does not exist.")
    if batch["owner_id"] != owner_id:
        raise ForbiddenError("Cross-teacher access denied: batch belongs to another teacher.")

    new_record = {
        "id": f"stu-{len(mock_store.STUDENTS) + 101}",
        "owner_id": owner_id,
        "student_id": payload.student_id,
        "full_name": payload.full_name.strip(),
        "class_level": payload.class_level,
        "batch_id": payload.batch_id,
        "class_days": payload.class_days.strip(),
        "parent_name": payload.parent_name.strip(),
        "parent_phone": payload.parent_phone,
        "monthly_fee": payload.monthly_fee,
        "fee_pattern": payload.fee_pattern,
        "joining_date": payload.joining_date,
        "status": payload.status,
    }
    mock_store.STUDENTS.insert(0, new_record)
    return _to_student_response(new_record)


def update_student(
    owner_id: str,
    student_id: str,
    payload: StudentUpdate,
    access_token: Optional[str] = None,
) -> StudentResponse:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        existing = getattr(
            client.table("students")
            .select("*")
            .eq("id", student_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if not existing:
            raise ForbiddenError("Student not found or belongs to another teacher.")
        existing_batch_id = str(existing.get("batch_id") or "")
        existing["batches"] = (
            getattr(
                client.table("batches")
                .select("id, batch_name, days")
                .eq("id", existing_batch_id)
                .eq("owner_id", owner_id)
                .maybe_single()
                .execute(),
                "data",
                None,
            )
            if existing_batch_id
            else {}
        ) or {}

        patch: dict = {}
        if payload.student_id is not None:
            dup = getattr(
                client.table("students")
                .select("id")
                .eq("owner_id", owner_id)
                .eq("student_code", payload.student_id)
                .neq("id", student_id)
                .limit(1)
                .execute(),
                "data",
                None,
            ) or []
            if dup:
                raise ConflictError(f"Student ID '{payload.student_id}' already exists for your account.")
            patch["student_code"] = payload.student_id

        if payload.batch_id is not None:
            batch_row = getattr(
                client.table("batches")
                .select("id, batch_name, days")
                .eq("id", payload.batch_id)
                .eq("owner_id", owner_id)
                .maybe_single()
                .execute(),
                "data",
                None,
            )
            if not batch_row:
                raise ForbiddenError("Selected batch does not exist or belongs to another teacher.")
            patch["batch_id"] = payload.batch_id
            existing["batches"] = batch_row

        if payload.full_name is not None:
            patch["student_name"] = payload.full_name.strip()
        if payload.class_level is not None:
            patch["class"] = payload.class_level
        if payload.class_days is not None:
            patch["class_days"] = payload.class_days.strip()
        if payload.parent_name is not None:
            patch["parent_name"] = payload.parent_name.strip()
        if payload.parent_phone is not None:
            patch["parent_phone"] = payload.parent_phone
        if payload.monthly_fee is not None:
            patch["monthly_fee"] = payload.monthly_fee
        if payload.fee_pattern is not None:
            patch["fee_pattern"] = payload.fee_pattern
        if payload.joining_date is not None:
            patch["joining_date"] = payload.joining_date.isoformat()
        if payload.status is not None:
            patch["is_active"] = payload.status == "active"

        if patch:
            res = (
                client.table("students")
                .update(patch)
                .eq("id", student_id)
                .eq("owner_id", owner_id)
                .execute()
            )
            updated_row = (getattr(res, "data", None) or [existing])[0]
            updated_row["batches"] = existing.get("batches")
            existing = updated_row
        return _db_row_to_student_response(existing, {}, {})

    target = next((s for s in mock_store.STUDENTS if s["id"] == student_id), None)
    if not target:
        raise NotFoundError(f"Student '{student_id}' was not found.")
    if target["owner_id"] != owner_id:
        raise ForbiddenError("Cross-teacher access denied: student belongs to another teacher.")

    if payload.student_id is not None and any(
        s["id"] != student_id
        and s["owner_id"] == owner_id
        and s["student_id"].upper() == payload.student_id
        for s in mock_store.STUDENTS
    ):
        raise ConflictError(f"Student ID '{payload.student_id}' already exists for your account.")

    if payload.batch_id is not None:
        batch = mock_store.BATCHES.get(payload.batch_id)
        if not batch:
            raise NotFoundError(f"Batch '{payload.batch_id}' does not exist.")
        if batch["owner_id"] != owner_id:
            raise ForbiddenError("Cross-teacher access denied: batch belongs to another teacher.")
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
    if payload.fee_pattern is not None:
        target["fee_pattern"] = payload.fee_pattern
    if payload.joining_date is not None:
        target["joining_date"] = payload.joining_date
    if payload.status is not None:
        target["status"] = payload.status

    return _to_student_response(target)


def delete_student(
    owner_id: str,
    student_id: str,
    access_token: Optional[str] = None,
) -> dict:
    settings = get_settings()
    client = _get_db_client(access_token)
    if client is not None and not settings.use_mock_data:
        existing = getattr(
            client.table("students")
            .select("id")
            .eq("id", student_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if not existing:
            raise NotFoundError("Student not found or belongs to another teacher.")

        has_payments = (
            getattr(
                client.table("payments")
                .select("id")
                .eq("owner_id", owner_id)
                .eq("student_id", student_id)
                .limit(1)
                .execute(),
                "data",
                None,
            )
            or []
        )
        if has_payments:
            raise ConflictError(
                "Cannot delete a student with existing payment records. Mark them Inactive or delete workspace data."
            )

        client.table("fee_dues").delete().eq("owner_id", owner_id).eq("student_id", student_id).execute()
        client.table("students").delete().eq("owner_id", owner_id).eq("id", student_id).execute()
        return {"deleted": True, "id": student_id}

    target = next((s for s in mock_store.STUDENTS if s["id"] == student_id), None)
    if not target:
        raise NotFoundError(f"Student '{student_id}' was not found.")
    if target["owner_id"] != owner_id:
        raise ForbiddenError("Cross-teacher access denied: student belongs to another teacher.")

    has_payments = any(
        p["owner_id"] == owner_id and p["student_id"] == student_id
        for p in mock_store.PAYMENTS
    )
    if has_payments:
        raise ConflictError(
            "Cannot delete a student with existing payment records. Mark them Inactive or delete workspace data."
        )

    mock_store.STUDENTS[:] = [s for s in mock_store.STUDENTS if s["id"] != student_id]
    mock_store.FEE_DUES[:] = [
        d for d in mock_store.FEE_DUES if not (d.get("owner_id") == owner_id and d.get("student_id") == student_id)
    ]
    return {"deleted": True, "id": student_id}
