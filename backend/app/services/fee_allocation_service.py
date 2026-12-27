import re
import threading
from datetime import date, datetime, timezone
from typing import Optional
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationException
from app.schemas import (
    AllocationLineRequest,
    AllocationLineResponse,
    FeeObligationItem,
    PaymentConfirmRequest,
    PaymentConfirmResponse,
    PaymentResponse,
    StudentObligationsResponse,
    SuggestAllocationRequest,
    SuggestAllocationResponse,
)
from app.services import mock_store

_ALLOCATION_LOCK = threading.RLock()
SETTLED_STATUSES = {"reconciled", "recorded"}
FEE_PATTERN_MONTHS = {
    "monthly": 1,
    "quarterly": 3,
    "half_yearly": 6,
    "annual": 12,
}


def is_billing_month(joined_month: str, month_key: str, fee_pattern: str = "monthly") -> bool:
    """Return True when `month_key` falls on a due billing cycle starting at `joined_month`."""
    if not month_key or not joined_month or month_key < joined_month:
        return False
    jy, jm = map(int, joined_month.split("-"))
    my, mm = map(int, month_key.split("-"))
    months_diff = (my - jy) * 12 + (mm - jm)
    step = FEE_PATTERN_MONTHS.get(fee_pattern or "monthly", 1)
    return months_diff >= 0 and (months_diff % step == 0)


def _iter_months(start_month: str, end_month: str, step: int = 1) -> list[str]:
    sy, sm = map(int, start_month.split("-"))
    ey, em = map(int, end_month.split("-"))
    months: list[str] = []
    y, m = sy, sm
    while (y, m) <= (ey, em):
        months.append(f"{y:04d}-{m:02d}")
        m += step
        while m > 12:
            m -= 12
            y += 1
    return months


def _get_student_or_raise(student_id: str, owner_id: Optional[str] = None) -> dict:
    student = next((s for s in mock_store.STUDENTS if s["id"] == student_id), None)
    if not student:
        raise NotFoundError(f"Registered student '{student_id}' was not found.")
    if owner_id is not None and student.get("owner_id") != owner_id:
        raise ForbiddenError("Cross-teacher access denied: student belongs to another teacher.")
    return student


def _record_audit(
    table_name: str,
    record_id: str,
    action: str,
    actor: str,
    old_data: dict | None,
    new_data: dict | None,
    owner_id: Optional[str] = None,
) -> None:
    mock_store.AUDIT_LOGS.append(
        {
            "id": f"audit-{len(mock_store.AUDIT_LOGS) + 1}",
            "owner_id": owner_id,
            "table_name": table_name,
            "record_id": record_id,
            "action": action,
            "actor": actor,
            "old_data": old_data,
            "new_data": new_data,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
    )


def generate_monthly_obligations(
    student_id: str,
    up_to_month: str = "2026-12",
    owner_id: Optional[str] = None,
) -> list[dict]:
    """
    Generate separate monthly fee obligations from the student's joining_date up to `up_to_month`,
    strictly scoped to `owner_id`.
    """
    with _ALLOCATION_LOCK:
        student = _get_student_or_raise(student_id, owner_id=owner_id)
        resolved_owner_id = student["owner_id"]
        joined_month = student["joining_date"].strftime("%Y-%m")
        if up_to_month < joined_month:
            return []

        fee_pattern = student.get("fee_pattern") or "monthly"
        step = FEE_PATTERN_MONTHS.get(fee_pattern, 1)

        existing_months = {
            d["fee_month"]
            for d in mock_store.FEE_DUES
            if d["student_id"] == student_id and d["owner_id"] == resolved_owner_id
        }

        created: list[dict] = []
        for month_key in _iter_months(joined_month, up_to_month, step=step):
            if month_key in existing_months:
                continue
            due_row = {
                "id": f"due-{len(mock_store.FEE_DUES) + 1}",
                "owner_id": resolved_owner_id,
                "student_id": student_id,
                "fee_month": month_key,
                "amount_due": int(student["monthly_fee"]),
            }
            mock_store.FEE_DUES.append(due_row)
            created.append(due_row)
        return created


def _compute_obligation_item(due_row: dict) -> FeeObligationItem:
    owner_id = due_row["owner_id"]
    payment_by_id = {
        p["id"]: p for p in mock_store.PAYMENTS if p.get("owner_id") == owner_id
    }

    settled_paid = 0
    pending_verification = 0
    for alloc in mock_store.PAYMENT_ALLOCATIONS:
        if alloc["fee_due_id"] != due_row["id"] or alloc.get("owner_id") != owner_id:
            continue
        pay = payment_by_id.get(alloc["payment_id"])
        if not pay or pay["status"] == "reversed":
            continue
        if pay["status"] in SETTLED_STATUSES:
            settled_paid += int(alloc["allocated_amount"])
        elif pay["status"] == "needs_verification":
            pending_verification += int(alloc["allocated_amount"])

    reserved_total = settled_paid + pending_verification
    outstanding = max(0, int(due_row["amount_due"]) - reserved_total)

    if outstanding == 0:
        status = "paid"
    elif reserved_total > 0:
        status = "partial"
    else:
        status = "unpaid"

    return FeeObligationItem(
        fee_due_id=due_row["id"],
        student_id=due_row["student_id"],
        fee_month=due_row["fee_month"],
        amount_due=int(due_row["amount_due"]),
        amount_paid=settled_paid,
        pending_verification_amount=pending_verification,
        outstanding_amount=outstanding,
        status=status,
    )


def suggest_fee_month(
    payment_date: date,
    outstanding_months: list[FeeObligationItem],
) -> str:
    payment_month = payment_date.strftime("%Y-%m")
    if any(m.fee_month == payment_month and m.outstanding_amount > 0 for m in outstanding_months):
        return payment_month
    if outstanding_months:
        return outstanding_months[0].fee_month
    return payment_month


def _get_db_obligations(
    student_id: str,
    owner_id: str,
    up_to_month: str,
    reference_payment_date: Optional[date],
    access_token: Optional[str],
) -> Optional[StudentObligationsResponse]:
    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()
    if client is None or settings.use_mock_data:
        return None

    stu_row = getattr(
        client.table("students")
        .select("id, monthly_fee, fee_pattern, joining_date, owner_id")
        .eq("id", student_id)
        .eq("owner_id", owner_id)
        .maybe_single()
        .execute(),
        "data",
        None,
    )
    if not stu_row:
        raise ForbiddenError("Student not found or belongs to another teacher.")

    try:
        client.rpc(
            "generate_monthly_fee_dues",
            {"p_student_id": student_id, "p_up_to_month": up_to_month},
        ).execute()
    except Exception:
        pass

    dues_rows = (
        getattr(
            client.table("fee_dues_summary")
            .select("*")
            .eq("owner_id", owner_id)
            .eq("student_id", student_id)
            .order("fee_month")
            .execute(),
            "data",
            None,
        )
        or []
    )
    all_items: list[FeeObligationItem] = []
    for d in dues_rows:
        paid = int(d.get("amount_paid_settled") or 0)
        pending_ver = int(d.get("amount_pending_verification") or 0)
        due_amt = int(d.get("amount_due") or 0)
        outstanding = max(0, due_amt - paid - pending_ver)
        st = "paid" if outstanding == 0 else ("partial" if (paid + pending_ver) > 0 else "unpaid")
        all_items.append(
            FeeObligationItem(
                fee_due_id=str(d["fee_due_id"]),
                student_id=student_id,
                fee_month=d["fee_month"],
                amount_due=due_amt,
                amount_paid=paid,
                pending_verification_amount=pending_ver,
                outstanding_amount=outstanding,
                status=st,
            )
        )

    outstanding_items = [item for item in all_items if item.outstanding_amount > 0]
    ref_date = reference_payment_date or date(2026, 12, 19)
    suggested = suggest_fee_month(ref_date, outstanding_items)
    joining = stu_row["joining_date"]
    joining_dt = joining if isinstance(joining, date) else date.fromisoformat(str(joining)[:10])

    return StudentObligationsResponse(
        student_id=student_id,
        monthly_fee=int(stu_row["monthly_fee"]),
        fee_pattern=str(stu_row.get("fee_pattern") or "monthly"),
        joining_date=joining_dt,
        suggested_fee_month=suggested,
        total_due=sum(i.amount_due for i in all_items),
        total_paid=sum(i.amount_paid for i in all_items),
        total_outstanding=sum(i.outstanding_amount for i in outstanding_items),
        outstanding_months=outstanding_items,
        all_obligations=all_items,
    )


def get_student_obligations(
    student_id: str,
    up_to_month: str = "2026-12",
    reference_payment_date: Optional[date] = None,
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> StudentObligationsResponse:
    if owner_id is not None:
        db_result = _get_db_obligations(
            student_id=student_id,
            owner_id=owner_id,
            up_to_month=up_to_month,
            reference_payment_date=reference_payment_date,
            access_token=access_token,
        )
        if db_result is not None:
            return db_result

    with _ALLOCATION_LOCK:
        student = _get_student_or_raise(student_id, owner_id=owner_id)
        resolved_owner = student["owner_id"]
        generate_monthly_obligations(student_id, up_to_month=up_to_month, owner_id=resolved_owner)

        joined_month = student["joining_date"].strftime("%Y-%m")
        fee_pattern = student.get("fee_pattern") or "monthly"
        student_dues = sorted(
            [
                d
                for d in mock_store.FEE_DUES
                if d["student_id"] == student_id
                and d["owner_id"] == resolved_owner
                and is_billing_month(joined_month, d["fee_month"], fee_pattern)
            ],
            key=lambda d: d["fee_month"],
        )
        all_items = [_compute_obligation_item(d) for d in student_dues]
        outstanding_items = [item for item in all_items if item.outstanding_amount > 0]

        ref_date = reference_payment_date or date(2026, 12, 19)
        suggested = suggest_fee_month(ref_date, outstanding_items)

        return StudentObligationsResponse(
            student_id=student_id,
            monthly_fee=int(student["monthly_fee"]),
            fee_pattern=student.get("fee_pattern") or "monthly",
            joining_date=student["joining_date"],
            suggested_fee_month=suggested,
            total_due=sum(i.amount_due for i in all_items),
            total_paid=sum(i.amount_paid for i in all_items),
            total_outstanding=sum(i.outstanding_amount for i in outstanding_items),
            outstanding_months=outstanding_items,
            all_obligations=all_items,
        )


def suggest_payment_allocation(
    payload: SuggestAllocationRequest,
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> SuggestAllocationResponse:
    with _ALLOCATION_LOCK:
        target_month = payload.payment_date.strftime("%Y-%m")
        obligations = get_student_obligations(
            payload.student_id,
            up_to_month=max("2026-12", target_month),
            reference_payment_date=payload.payment_date,
            owner_id=owner_id,
            access_token=access_token,
        )
        outstanding_by_month = {m.fee_month: m for m in obligations.outstanding_months}
        suggested = suggest_fee_month(payload.payment_date, obligations.outstanding_months)

        chosen_months = (
            payload.selected_months
            if payload.selected_months is not None and len(payload.selected_months) > 0
            else [suggested]
        )

        ordered_months: list[str] = []
        for m in chosen_months:
            if m not in ordered_months:
                ordered_months.append(m)

        remaining_payment = int(payload.payment_amount)
        proposed: list[AllocationLineRequest] = []

        for m_key in ordered_months:
            if remaining_payment <= 0:
                break
            due_item = outstanding_by_month.get(m_key)
            if not due_item or due_item.outstanding_amount <= 0:
                continue
            alloc = min(due_item.outstanding_amount, remaining_payment)
            if alloc > 0:
                proposed.append(AllocationLineRequest(fee_month=m_key, allocated_amount=alloc))
                remaining_payment -= alloc

        total_allocated = sum(a.allocated_amount for a in proposed)

        return SuggestAllocationResponse(
            student_id=payload.student_id,
            payment_date=payload.payment_date,
            payment_amount=payload.payment_amount,
            suggested_fee_month=suggested,
            outstanding_months=obligations.outstanding_months,
            proposed_allocations=proposed,
            total_allocated=total_allocated,
            remaining_payment_amount=payload.payment_amount - total_allocated,
        )


def _to_payment_response(record: dict) -> PaymentResponse:
    owner_id = record["owner_id"]
    student = next(
        (s for s in mock_store.STUDENTS if s["id"] == record["student_id"] and s["owner_id"] == owner_id),
        None,
    )
    batch = mock_store.BATCHES.get(record["batch_id"], {})
    allocs = [
        AllocationLineResponse(
            id=a["id"],
            fee_due_id=a["fee_due_id"],
            fee_month=a["fee_month"],
            allocated_amount=a["allocated_amount"],
        )
        for a in mock_store.PAYMENT_ALLOCATIONS
        if a["payment_id"] == record["id"] and a.get("owner_id") == owner_id
    ]
    return PaymentResponse(
        id=record["id"],
        payment_id=record["payment_id"],
        student_id=record["student_id"],
        student_name=student["full_name"] if student else "Unknown Student",
        class_level=student["class_level"] if student else batch.get("class_level", "11th"),
        batch_id=record["batch_id"],
        batch_name=batch.get("name", "Unassigned") if batch.get("owner_id") == owner_id else "Unassigned",
        amount=record["amount"],
        transaction_id=record["transaction_id"] or "Cash (N/A)",
        payment_date=record["payment_date"],
        fee_month=record["fee_month"],
        payment_method=record["payment_method"],
        recorded_by=record["recorded_by"],
        status=record["status"],
        has_screenshot=record.get("has_screenshot", False) or bool(record.get("screenshot_path")),
        screenshot_path=record.get("screenshot_path"),
        correction_reason=record.get("correction_reason"),
        corrected_by=record.get("corrected_by"),
        allocations=allocs,
        notes=record.get("notes"),
    )


def _normalize_utr(value: Optional[str]) -> str:
    return re.sub(r"[^A-Z0-9]", "", (value or "").strip().upper())


def has_duplicate_transaction_id(
    transaction_id: str,
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> bool:
    normalized = _normalize_utr(transaction_id)
    if not normalized or normalized == "CASHNA":
        return False

    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()
    if client is not None and not settings.use_mock_data and owner_id:
        rows = (
            getattr(
                client.table("payments")
                .select("transaction_id")
                .eq("owner_id", owner_id)
                .neq("reconciliation_status", "reversed")
                .execute(),
                "data",
                None,
            )
            or []
        )
        return any(_normalize_utr(str(r.get("transaction_id") or "")) == normalized for r in rows)

    return any(
        (owner_id is None or p.get("owner_id") == owner_id)
        and p["status"] != "reversed"
        and _normalize_utr(str(p.get("transaction_id", ""))) == normalized
        for p in mock_store.PAYMENTS
    )


def confirm_allocated_payment(
    payload: PaymentConfirmRequest,
    recorded_by: str,
    recorded_by_id: Optional[str] = None,
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> PaymentConfirmResponse:
    """
    Atomically validate & record one payment across one or more monthly fee_dues rows
    strictly within `owner_id`'s scope.
    """
    resolved_owner_id = owner_id or recorded_by_id
    clean_txn_id = (payload.transaction_id or "").strip()
    if payload.payment_method != "Cash" and len(clean_txn_id) < 4:
        raise ValidationException(
            f"Transaction ID / UTR (at least 4 characters) is required for {payload.payment_method} payments."
        )
    if payload.payment_method == "Cash" and not clean_txn_id:
        clean_txn_id = ""
    txn_display = clean_txn_id or "Cash (N/A)"
    clean_sender = (payload.sender_name or "").strip() or recorded_by or "Guardian"

    clean_screenshot_path = (payload.screenshot_path or "").strip() or None
    if clean_screenshot_path and resolved_owner_id:
        if clean_screenshot_path.lower().startswith(("http://", "https://")) or (
            clean_screenshot_path.split("/", 1)[0].lower() != resolved_owner_id.lower()
        ):
            raise ForbiddenError("Cross-teacher access denied: screenshot belongs to another teacher.")

    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()
    if client is not None and not settings.use_mock_data and resolved_owner_id:
        today_month = date.today().strftime("%Y-%m")
        target_up_to = max(
            "2026-12",
            today_month,
            payload.transaction_date.strftime("%Y-%m"),
            max((a.fee_month for a in (payload.allocations or [])), default=payload.fee_month or "2026-12"),
        )
        obligations_before = get_student_obligations(
            payload.student_id,
            up_to_month=target_up_to,
            reference_payment_date=payload.transaction_date,
            owner_id=resolved_owner_id,
            access_token=access_token,
        )
        if clean_txn_id and has_duplicate_transaction_id(
            clean_txn_id, owner_id=resolved_owner_id, access_token=access_token
        ):
            raise ConflictError(
                f"Duplicate Transaction ID '{clean_txn_id}' already exists.",
                details={"duplicate_transaction_id": True},
            )

        # Reject duplicate screenshot re-submissions (same file or visual match already confirmed)
        if payload.image_sha256 or payload.upload_id:
            from app.services.screenshot_service import _compare_backend_fingerprints

            current_fp = {"sha256": payload.image_sha256 or ""}
            if payload.upload_id:
                curr_row = getattr(
                    client.table("uploads")
                    .select("extracted_data")
                    .eq("id", payload.upload_id)
                    .eq("owner_id", resolved_owner_id)
                    .maybe_single()
                    .execute(),
                    "data",
                    None,
                )
                if isinstance(curr_row, dict) and isinstance(curr_row.get("extracted_data"), dict):
                    stored_fp = curr_row["extracted_data"].get("_fingerprint")
                    if isinstance(stored_fp, dict):
                        current_fp = {**stored_fp, "sha256": payload.image_sha256 or stored_fp.get("sha256", "")}

            confirmed_uploads = (
                getattr(
                    client.table("uploads")
                    .select("id, extracted_data")
                    .eq("owner_id", resolved_owner_id)
                    .eq("processing_status", "confirmed")
                    .execute(),
                    "data",
                    None,
                )
                or []
            )
            for cu in confirmed_uploads:
                if payload.upload_id and str(cu.get("id")) == payload.upload_id:
                    continue
                ext = cu.get("extracted_data") or {}
                old_fp = ext.get("_fingerprint") if isinstance(ext, dict) else None
                matched = _compare_backend_fingerprints(current_fp, old_fp or {})
                if matched:
                    reason, _ = matched
                    raise ConflictError(
                        f"Duplicate Screenshot rejected: {reason}",
                        details={"duplicate_screenshot": True},
                    )

        requested_lines = payload.allocations or [
            AllocationLineRequest(
                fee_month=payload.fee_month or obligations_before.suggested_fee_month,
                allocated_amount=payload.amount,
            )
        ]
        merged: dict[str, int] = {}
        for line in requested_lines:
            merged[line.fee_month] = merged.get(line.fee_month, 0) + int(line.allocated_amount)

        total_alloc = sum(merged.values())
        if total_alloc != payload.amount:
            raise ValidationException(
                f"Total allocations ({total_alloc}) must equal payment amount ({payload.amount})."
            )

        due_map = {item.fee_month: item for item in obligations_before.all_obligations}
        rpc_allocs = []
        for month_key, alloc_amt in sorted(merged.items()):
            item = due_map.get(month_key)
            if not item:
                raise ValidationException(f"No fee obligation exists for {month_key}.")
            if alloc_amt > item.outstanding_amount:
                raise ValidationException(
                    f"Allocation of {alloc_amt} exceeds outstanding balance ({item.outstanding_amount}) for {month_key}."
                )
            rpc_allocs.append({"fee_due_id": item.fee_due_id, "allocated_amount": alloc_amt})

        rpc_res = client.rpc(
            "record_payment_with_allocations",
            {
                "p_student_id": payload.student_id,
                "p_amount": int(payload.amount),
                "p_transaction_id": clean_txn_id or None,
                "p_payment_date": payload.transaction_date.isoformat(),
                "p_payment_method": payload.payment_method,
                "p_screenshot_path": clean_screenshot_path,
                "p_reconciliation_status": payload.payment_status,
                "p_allocations": rpc_allocs,
            },
        ).execute()
        new_payment_uuid = str(getattr(rpc_res, "data", "") or "")

        if payload.upload_id:
            client.table("uploads").update(
                {"processing_status": "confirmed", "matched_student_id": payload.student_id}
            ).eq("id", payload.upload_id).eq("owner_id", resolved_owner_id).execute()

        obligations_after = get_student_obligations(
            payload.student_id,
            up_to_month=max(target_up_to, max(merged.keys())),
            reference_payment_date=payload.transaction_date,
            owner_id=resolved_owner_id,
            access_token=access_token,
        )
        stu_row = getattr(
            client.table("students")
            .select("student_name, class, batch_id")
            .eq("id", payload.student_id)
            .eq("owner_id", resolved_owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        ) or {}
        batch_id_val = str(stu_row.get("batch_id") or "")
        batch_info = (
            getattr(
                client.table("batches")
                .select("batch_name")
                .eq("id", batch_id_val)
                .eq("owner_id", resolved_owner_id)
                .maybe_single()
                .execute(),
                "data",
                None,
            )
            if batch_id_val
            else None
        ) or {}
        alloc_responses = [
            AllocationLineResponse(
                id=f"alloc-{idx + 1}",
                fee_due_id=due_map[m].fee_due_id,
                fee_month=m,
                allocated_amount=amt,
            )
            for idx, (m, amt) in enumerate(sorted(merged.items()))
        ]
        first_month = sorted(merged.keys())[0]
        primary_after = next(
            (i.outstanding_amount for i in obligations_after.all_obligations if i.fee_month == first_month),
            0,
        )
        payment_resp = PaymentResponse(
            id=new_payment_uuid or f"pay-{txn_display}",
            payment_id=f"PAY-{new_payment_uuid[:8].upper()}" if new_payment_uuid else txn_display,
            student_id=payload.student_id,
            student_name=str(stu_row.get("student_name") or "Student"),
            class_level=str(stu_row.get("class") or "11th"),
            batch_id=batch_id_val,
            batch_name=str(batch_info.get("batch_name") or "Batch"),
            amount=int(payload.amount),
            transaction_id=txn_display,
            payment_date=payload.transaction_date,
            fee_month=first_month,
            payment_method=payload.payment_method,
            recorded_by=recorded_by,
            status=payload.payment_status,
            has_screenshot=bool(clean_screenshot_path),
            screenshot_path=clean_screenshot_path,
            allocations=alloc_responses,
            notes=payload.notes or f"Recorded by {clean_sender}.",
        )
        return PaymentConfirmResponse(
            message="Payment and allocations saved atomically.",
            payment=payment_resp,
            allocations=alloc_responses,
            remaining_balance_for_month=primary_after,
            total_student_outstanding=obligations_after.total_outstanding,
        )

    with _ALLOCATION_LOCK:
        student = _get_student_or_raise(payload.student_id, owner_id=resolved_owner_id)
        owner = student["owner_id"]

        if clean_txn_id and has_duplicate_transaction_id(clean_txn_id, owner_id=owner):
            raise ConflictError(
                f"Duplicate Transaction ID '{clean_txn_id}' already exists. Duplicate transaction IDs are rejected.",
                details={"duplicate_transaction_id": True},
            )

        if payload.image_sha256 or payload.upload_id:
            from app.services.screenshot_service import _compare_backend_fingerprints

            current_upload = (
                next(
                    (
                        rec
                        for rec in mock_store.UPLOADS
                        if rec.get("id") == payload.upload_id and rec.get("owner_id") == owner
                    ),
                    None,
                )
                if payload.upload_id
                else None
            )
            current_fp = dict(current_upload.get("fingerprint") or {}) if current_upload else {}
            if payload.image_sha256:
                current_fp["sha256"] = payload.image_sha256

            reversed_upload_ids = {
                p.get("upload_id")
                for p in mock_store.PAYMENTS
                if p.get("owner_id") == owner and p.get("status") == "reversed" and p.get("upload_id")
            }
            for rec in mock_store.UPLOADS:
                if rec.get("owner_id") != owner or rec.get("processing_status") != "confirmed":
                    continue
                if rec.get("id") in reversed_upload_ids:
                    continue
                if payload.upload_id and rec.get("id") == payload.upload_id:
                    continue
                matched = _compare_backend_fingerprints(current_fp, rec.get("fingerprint") or {})
                if matched:
                    reason, _ = matched
                    raise ConflictError(
                        f"Duplicate Screenshot rejected: {reason}",
                        details={"duplicate_screenshot": True},
                    )

        requested_lines = payload.allocations
        if not requested_lines:
            if not payload.fee_month:
                raise ValidationException("Provide either `allocations` or `fee_month`.")
            requested_lines = [
                AllocationLineRequest(fee_month=payload.fee_month, allocated_amount=payload.amount)
            ]

        max_month = max(line.fee_month for line in requested_lines)
        generate_monthly_obligations(student["id"], up_to_month=max("2026-12", max_month), owner_id=owner)

        merged_by_month: dict[str, int] = {}
        for line in requested_lines:
            merged_by_month[line.fee_month] = merged_by_month.get(line.fee_month, 0) + int(
                line.allocated_amount
            )

        total_allocated = sum(merged_by_month.values())
        if total_allocated > payload.amount:
            raise ValidationException(
                f"Total allocations ({total_allocated}) cannot exceed payment amount ({payload.amount})."
            )
        if total_allocated != payload.amount:
            raise ValidationException(
                f"Total allocations ({total_allocated}) must equal payment amount ({payload.amount})."
            )

        due_by_month = {
            d["fee_month"]: d
            for d in mock_store.FEE_DUES
            if d["student_id"] == student["id"] and d["owner_id"] == owner
        }

        validated_allocs: list[tuple[dict, int]] = []
        for month_key, alloc_amount in sorted(merged_by_month.items()):
            due_row = due_by_month.get(month_key)
            if not due_row:
                raise ValidationException(
                    f"No monthly fee obligation exists for {month_key} (student joined {student['joining_date']})."
                )
            item = _compute_obligation_item(due_row)
            if alloc_amount > item.outstanding_amount:
                raise ValidationException(
                    f"Allocation of {alloc_amount} exceeds outstanding balance ({item.outstanding_amount}) for {month_key}."
                )
            validated_allocs.append((due_row, alloc_amount))

        next_seq = 1001 + len(mock_store.PAYMENTS)
        payment_id = f"pay-{next_seq}"
        new_payment = {
            "id": payment_id,
            "owner_id": owner,
            "payment_id": f"PAY-{next_seq}",
            "student_id": student["id"],
            "batch_id": student["batch_id"],
            "amount": int(payload.amount),
            "transaction_id": txn_display,
            "payment_date": payload.transaction_date,
            "fee_month": validated_allocs[0][0]["fee_month"],
            "payment_method": payload.payment_method,
            "recorded_by": recorded_by,
            "recorded_by_id": recorded_by_id or owner,
            "status": payload.payment_status,
            "has_screenshot": bool(clean_screenshot_path),
            "screenshot_path": clean_screenshot_path,
            "upload_id": payload.upload_id,
            "notes": payload.notes or f"Confirmed by {recorded_by}.",
        }
        mock_store.PAYMENTS.insert(0, new_payment)
        if payload.upload_id:
            for rec in mock_store.UPLOADS:
                if rec.get("id") == payload.upload_id and rec.get("owner_id") == owner:
                    rec["processing_status"] = "confirmed"
                    rec["payment_id"] = new_payment["payment_id"]
                    if payload.image_sha256:
                        rec.setdefault("fingerprint", {})["sha256"] = payload.image_sha256

        created_alloc_responses: list[AllocationLineResponse] = []
        for due_row, alloc_amount in validated_allocs:
            alloc_row = {
                "id": f"alloc-{len(mock_store.PAYMENT_ALLOCATIONS) + 1}",
                "owner_id": owner,
                "payment_id": payment_id,
                "fee_due_id": due_row["id"],
                "fee_month": due_row["fee_month"],
                "allocated_amount": alloc_amount,
            }
            mock_store.PAYMENT_ALLOCATIONS.append(alloc_row)
            created_alloc_responses.append(
                AllocationLineResponse(
                    id=alloc_row["id"],
                    fee_due_id=due_row["id"],
                    fee_month=due_row["fee_month"],
                    allocated_amount=alloc_amount,
                )
            )

        _record_audit(
            "payments",
            payment_id,
            "INSERT",
            recorded_by,
            None,
            {
                "payment_id": new_payment["payment_id"],
                "recorded_by": recorded_by,
                "recorded_by_id": recorded_by_id or owner,
                "screenshot_path": clean_screenshot_path,
                "amount": new_payment["amount"],
                "allocations": merged_by_month,
            },
            owner_id=owner,
        )

        primary_due_item = _compute_obligation_item(validated_allocs[0][0])
        obligations_after = get_student_obligations(
            student["id"],
            up_to_month=max("2026-12", max_month),
            reference_payment_date=payload.transaction_date,
            owner_id=owner,
        )

        return PaymentConfirmResponse(
            message="Payment and allocations saved atomically. Bank reconciliation is still required for screenshot-only entries.",
            payment=_to_payment_response(new_payment),
            allocations=created_alloc_responses,
            remaining_balance_for_month=primary_due_item.outstanding_amount,
            total_student_outstanding=obligations_after.total_outstanding,
        )


def _fetch_flat_payment_context(client, owner_id: str, existing: dict) -> tuple[dict, dict, list[AllocationLineResponse]]:
    stu_id = str(existing.get("student_id") or "")
    stu = (
        getattr(
            client.table("students")
            .select("student_name, class, batch_id")
            .eq("id", stu_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if stu_id
        else None
    ) or {}
    batch_id_val = str(stu.get("batch_id") or "")
    batch = (
        getattr(
            client.table("batches")
            .select("batch_name")
            .eq("id", batch_id_val)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if batch_id_val
        else None
    ) or {}
    alloc_rows = (
        getattr(
            client.table("payment_allocations")
            .select("id, fee_due_id, allocated_amount")
            .eq("owner_id", owner_id)
            .eq("payment_id", str(existing["id"]))
            .execute(),
            "data",
            None,
        )
        or []
    )
    due_ids = [str(a["fee_due_id"]) for a in alloc_rows if a.get("fee_due_id")]
    due_rows = (
        getattr(
            client.table("fee_dues")
            .select("id, fee_month")
            .eq("owner_id", owner_id)
            .in_("id", due_ids)
            .execute(),
            "data",
            None,
        )
        if due_ids
        else []
    ) or []
    due_month_map = {str(d["id"]): str(d["fee_month"]) for d in due_rows}
    allocs = [
        AllocationLineResponse(
            id=str(a["id"]),
            fee_due_id=str(a["fee_due_id"]),
            fee_month=due_month_map.get(str(a["fee_due_id"]), str(existing["payment_date"])[:7]),
            allocated_amount=int(a["allocated_amount"]),
        )
        for a in alloc_rows
    ]
    return stu, batch, allocs


def update_payment_status(
    payment_id: str,
    next_status: str,
    note: Optional[str],
    actor_name: str,
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> PaymentResponse:
    if next_status not in {"recorded", "needs_verification", "reconciled"}:
        raise ValidationException(f"Invalid status transition target: {next_status}.")

    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()
    if client is not None and not settings.use_mock_data and owner_id:
        existing = getattr(
            client.table("payments")
            .select("*")
            .eq("id", payment_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if not existing:
            raise ForbiddenError("Payment not found or belongs to another teacher.")
        if existing.get("reconciliation_status") == "reversed":
            raise ConflictError("Reversed payments cannot be moved back to an active status.")

        client.table("payments").update(
            {"reconciliation_status": next_status}
        ).eq("id", payment_id).eq("owner_id", owner_id).execute()

        stu, batch, allocs = _fetch_flat_payment_context(client, owner_id, existing)
        return PaymentResponse(
            id=str(existing["id"]),
            payment_id=f"PAY-{str(existing['id'])[:8].upper()}",
            student_id=str(existing["student_id"]),
            student_name=str(stu.get("student_name") or "Student"),
            class_level=str(stu.get("class") or "11th"),
            batch_id=str(stu.get("batch_id") or ""),
            batch_name=str(batch.get("batch_name") or "Batch"),
            amount=int(existing["amount"]),
            transaction_id=str(existing.get("transaction_id") or "Cash (N/A)"),
            payment_date=existing["payment_date"],
            fee_month=allocs[0].fee_month if allocs else str(existing["payment_date"])[:7],
            payment_method=existing["payment_method"],
            recorded_by=actor_name,
            status=next_status,
            has_screenshot=bool(existing.get("screenshot_path")),
            screenshot_path=existing.get("screenshot_path"),
            correction_reason=existing.get("correction_reason"),
            allocations=allocs,
            notes=note or "",
        )

    with _ALLOCATION_LOCK:
        target = next(
            (p for p in mock_store.PAYMENTS if p["id"] == payment_id or p["payment_id"] == payment_id),
            None,
        )
        if not target:
            raise NotFoundError(f"Payment '{payment_id}' was not found.")
        if owner_id is not None and target.get("owner_id") != owner_id:
            raise ForbiddenError("Cross-teacher access denied: payment belongs to another teacher.")
        if target["status"] == "reversed":
            raise ConflictError("Reversed payments cannot be moved back to an active status.")

        old_snapshot = {"status": target["status"], "notes": target.get("notes")}
        target["status"] = next_status
        if note:
            target["notes"] = note.strip()

        _record_audit(
            "payments",
            target["id"],
            "UPDATE",
            actor_name,
            old_snapshot,
            {"status": next_status, "note": note},
            owner_id=target["owner_id"],
        )
        return _to_payment_response(target)


def reverse_payment(
    payment_id: str,
    reason: str,
    actor_name: str,
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> PaymentResponse:
    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()
    if client is not None and not settings.use_mock_data and owner_id:
        existing = getattr(
            client.table("payments")
            .select("*")
            .eq("id", payment_id)
            .eq("owner_id", owner_id)
            .maybe_single()
            .execute(),
            "data",
            None,
        )
        if not existing:
            raise ForbiddenError("Payment not found or belongs to another teacher.")
        if existing.get("reconciliation_status") == "reversed":
            raise ConflictError("Payment is already reversed.")
        client.table("payments").update(
            {
                "reconciliation_status": "reversed",
                "correction_reason": reason.strip(),
                "corrected_by": owner_id,
            }
        ).eq("id", payment_id).eq("owner_id", owner_id).execute()
        stu, batch, allocs = _fetch_flat_payment_context(client, owner_id, existing)
        return PaymentResponse(
            id=str(existing["id"]),
            payment_id=f"PAY-{str(existing['id'])[:8].upper()}",
            student_id=str(existing["student_id"]),
            student_name=str(stu.get("student_name") or "Student"),
            class_level=str(stu.get("class") or "11th"),
            batch_id=str(stu.get("batch_id") or ""),
            batch_name=str(batch.get("batch_name") or "Batch"),
            amount=int(existing["amount"]),
            transaction_id=str(existing.get("transaction_id") or "Cash (N/A)"),
            payment_date=existing["payment_date"],
            fee_month=allocs[0].fee_month if allocs else str(existing["payment_date"])[:7],
            payment_method=existing["payment_method"],
            recorded_by=actor_name,
            status="reversed",
            has_screenshot=bool(existing.get("screenshot_path")),
            screenshot_path=existing.get("screenshot_path"),
            correction_reason=reason.strip(),
            corrected_by=actor_name,
            allocations=allocs,
        )

    with _ALLOCATION_LOCK:
        target = next(
            (p for p in mock_store.PAYMENTS if p["id"] == payment_id or p["payment_id"] == payment_id),
            None,
        )
        if not target:
            raise NotFoundError(f"Payment '{payment_id}' was not found.")
        if owner_id is not None and target.get("owner_id") != owner_id:
            raise ForbiddenError("Cross-teacher access denied: payment belongs to another teacher.")
        if target["status"] == "reversed":
            raise ConflictError(f"Payment '{target['payment_id']}' is already reversed.")

        old_snapshot = {"status": target["status"], "notes": target.get("notes")}
        target["status"] = "reversed"
        target["correction_reason"] = reason.strip()
        target["corrected_by"] = actor_name
        target["notes"] = f"{target.get('notes', '')} [REVERSED by {actor_name}: {reason.strip()}]".strip()

        _record_audit(
            "payments",
            target["id"],
            "UPDATE",
            actor_name,
            old_snapshot,
            {"status": "reversed", "corrected_by": actor_name, "correction_reason": reason.strip()},
            owner_id=target["owner_id"],
        )
        return _to_payment_response(target)
