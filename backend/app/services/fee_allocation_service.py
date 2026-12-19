import threading
from datetime import date, datetime, timezone
from typing import Optional
from app.config import get_settings
from app.database import get_supabase_client
from app.exceptions import ConflictError, NotFoundError, ValidationException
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

# Process-level lock ensuring atomic concurrency safety for mock store transactions
# (mirrors PostgreSQL row-level `FOR UPDATE` locking in 004_fee_allocation_engine.sql).
_ALLOCATION_LOCK = threading.RLock()

SETTLED_STATUSES = {"reconciled", "recorded"}


def _iter_months(start_month: str, end_month: str) -> list[str]:
    sy, sm = map(int, start_month.split("-"))
    ey, em = map(int, end_month.split("-"))
    months: list[str] = []
    y, m = sy, sm
    while (y, m) <= (ey, em):
        months.append(f"{y:04d}-{m:02d}")
        m += 1
        if m > 12:
            m = 1
            y += 1
    return months


def _get_student_or_raise(student_id: str) -> dict:
    student = next((s for s in mock_store.STUDENTS if s["id"] == student_id), None)
    if not student:
        raise NotFoundError(f"Registered student '{student_id}' was not found.")
    return student


def _record_audit(table_name: str, record_id: str, action: str, actor: str, old_data: dict | None, new_data: dict | None) -> None:
    mock_store.AUDIT_LOGS.append(
        {
            "id": f"audit-{len(mock_store.AUDIT_LOGS) + 1}",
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
) -> list[dict]:
    """
    Generate separate monthly fee obligations from the student's joining_date up to `up_to_month`.
    Never duplicates an existing (student_id, fee_month) obligation.
    """
    with _ALLOCATION_LOCK:
        student = _get_student_or_raise(student_id)
        joined_month = student["joining_date"].strftime("%Y-%m")
        if up_to_month < joined_month:
            return []

        existing_months = {
            d["fee_month"]
            for d in mock_store.FEE_DUES
            if d["student_id"] == student_id
        }

        created: list[dict] = []
        for month_key in _iter_months(joined_month, up_to_month):
            if month_key in existing_months:
                continue
            due_row = {
                "id": f"due-{len(mock_store.FEE_DUES) + 1}",
                "student_id": student_id,
                "fee_month": month_key,
                "amount_due": int(student["monthly_fee"]),
            }
            mock_store.FEE_DUES.append(due_row)
            created.append(due_row)
        return created


def _compute_obligation_item(due_row: dict) -> FeeObligationItem:
    payment_by_id = {p["id"]: p for p in mock_store.PAYMENTS}

    settled_paid = 0
    pending_verification = 0
    for alloc in mock_store.PAYMENT_ALLOCATIONS:
        if alloc["fee_due_id"] != due_row["id"]:
            continue
        pay = payment_by_id.get(alloc["payment_id"])
        if not pay or pay["status"] == "reversed":
            continue
        if pay["status"] in SETTLED_STATUSES:
            settled_paid += int(alloc["allocated_amount"])
        elif pay["status"] == "needs_verification":
            pending_verification += int(alloc["allocated_amount"])

    # Outstanding amount is strictly derived from obligation minus non-reversed allocations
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
    """
    Use payment date (YYYY-MM) to suggest the fee month when it is outstanding;
    otherwise fall back to the earliest outstanding month, or the payment's month.
    """
    payment_month = payment_date.strftime("%Y-%m")
    if any(m.fee_month == payment_month and m.outstanding_amount > 0 for m in outstanding_months):
        return payment_month
    if outstanding_months:
        return outstanding_months[0].fee_month
    return payment_month


def get_student_obligations(
    student_id: str,
    up_to_month: str = "2026-12",
    reference_payment_date: Optional[date] = None,
) -> StudentObligationsResponse:
    with _ALLOCATION_LOCK:
        student = _get_student_or_raise(student_id)
        generate_monthly_obligations(student_id, up_to_month=up_to_month)

        student_dues = sorted(
            [d for d in mock_store.FEE_DUES if d["student_id"] == student_id],
            key=lambda d: d["fee_month"],
        )
        all_items = [_compute_obligation_item(d) for d in student_dues]
        outstanding_items = [item for item in all_items if item.outstanding_amount > 0]

        ref_date = reference_payment_date or date(2026, 12, 19)
        suggested = suggest_fee_month(ref_date, outstanding_items)

        return StudentObligationsResponse(
            student_id=student_id,
            monthly_fee=int(student["monthly_fee"]),
            joining_date=student["joining_date"],
            suggested_fee_month=suggested,
            total_due=sum(i.amount_due for i in all_items),
            total_paid=sum(i.amount_paid for i in all_items),
            total_outstanding=sum(i.outstanding_amount for i in outstanding_items),
            outstanding_months=outstanding_items,
            all_obligations=all_items,
        )


def suggest_payment_allocation(payload: SuggestAllocationRequest) -> SuggestAllocationResponse:
    """
    Suggest fee month from payment_date while returning all outstanding months
    and calculating partial/multi-month allocations for any manually selected months.
    """
    with _ALLOCATION_LOCK:
        target_month = payload.payment_date.strftime("%Y-%m")
        obligations = get_student_obligations(
            payload.student_id,
            up_to_month=max("2026-12", target_month),
            reference_payment_date=payload.payment_date,
        )
        outstanding_by_month = {m.fee_month: m for m in obligations.outstanding_months}
        suggested = suggest_fee_month(payload.payment_date, obligations.outstanding_months)

        chosen_months = (
            payload.selected_months
            if payload.selected_months is not None and len(payload.selected_months) > 0
            else [suggested]
        )

        # Preserve caller's order if explicitly supplied, deduplicating safely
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
    student = next((s for s in mock_store.STUDENTS if s["id"] == record["student_id"]), None)
    batch = mock_store.BATCHES.get(record["batch_id"], {})
    allocs = [
        AllocationLineResponse(
            id=a["id"],
            fee_due_id=a["fee_due_id"],
            fee_month=a["fee_month"],
            allocated_amount=a["allocated_amount"],
        )
        for a in mock_store.PAYMENT_ALLOCATIONS
        if a["payment_id"] == record["id"]
    ]
    return PaymentResponse(
        id=record["id"],
        payment_id=record["payment_id"],
        student_id=record["student_id"],
        student_name=student["full_name"] if student else "Unknown Student",
        class_level=student["class_level"] if student else batch.get("class_level", "11th"),
        batch_id=record["batch_id"],
        batch_name=batch.get("name", "Unassigned"),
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


def has_duplicate_transaction_id(transaction_id: str) -> bool:
    normalized = transaction_id.strip().upper()
    if not normalized or normalized == "CASH (N/A)":
        return False
    return any(
        p["status"] != "reversed" and str(p.get("transaction_id", "")).strip().upper() == normalized
        for p in mock_store.PAYMENTS
    )


def confirm_allocated_payment(
    payload: PaymentConfirmRequest,
    recorded_by: str,
    recorded_by_id: Optional[str] = None,
) -> PaymentConfirmResponse:
    """
    Atomically validate & record one payment across one or more monthly fee_dues rows:
    - Strictly rejects duplicate non-reversed transaction IDs
    - Never allocates more than a month's outstanding amount
    - Never allows total allocations to exceed or mismatch payment amount
    - Preserves original screenshot_path and logs who recorded the payment
    """
    with _ALLOCATION_LOCK:
        student = _get_student_or_raise(payload.student_id)

        if has_duplicate_transaction_id(payload.transaction_id):
            raise ConflictError(
                f"Duplicate Transaction ID '{payload.transaction_id}' already exists. Duplicate transaction IDs are rejected.",
                details={"duplicate_transaction_id": True},
            )

        requested_lines = payload.allocations
        if not requested_lines:
            if not payload.fee_month:
                raise ValidationException("Provide either `allocations` or `fee_month`.")
            requested_lines = [
                AllocationLineRequest(fee_month=payload.fee_month, allocated_amount=payload.amount)
            ]

        # Ensure obligations exist up to the max requested month
        max_month = max(line.fee_month for line in requested_lines)
        generate_monthly_obligations(student["id"], up_to_month=max("2026-12", max_month))

        # Merge duplicate months if sent twice in the same payload, then validate atomically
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
            if d["student_id"] == student["id"]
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

        # When connected to live Supabase PostgreSQL, invoke the atomic RPC
        settings = get_settings()
        supa_admin = get_supabase_client()
        if supa_admin is not None and not settings.use_mock_data:
            rpc_allocs = [
                {"fee_due_id": due_row["id"], "allocated_amount": alloc_amount}
                for due_row, alloc_amount in validated_allocs
            ]
            supa_admin.rpc(
                "record_payment_with_allocations",
                {
                    "p_student_id": student["id"],
                    "p_amount": int(payload.amount),
                    "p_transaction_id": payload.transaction_id.strip(),
                    "p_payment_date": payload.transaction_date.isoformat(),
                    "p_payment_method": payload.payment_method,
                    "p_screenshot_path": (payload.screenshot_path or "").strip() or None,
                    "p_reconciliation_status": payload.payment_status,
                    "p_allocations": rpc_allocs,
                },
            ).execute()
            if payload.upload_id:
                supa_admin.table("uploads").update(
                    {"processing_status": "confirmed", "matched_student_id": student["id"]}
                ).eq("id", payload.upload_id).execute()

        # All validations passed — commit payment & allocation rows atomically
        next_seq = 1001 + len(mock_store.PAYMENTS)
        payment_id = f"pay-{next_seq}"
        clean_screenshot_path = (payload.screenshot_path or "").strip() or None
        new_payment = {
            "id": payment_id,
            "payment_id": f"PAY-{next_seq}",
            "student_id": student["id"],
            "batch_id": student["batch_id"],
            "amount": int(payload.amount),
            "transaction_id": payload.transaction_id.strip(),
            "payment_date": payload.transaction_date,
            "fee_month": validated_allocs[0][0]["fee_month"],
            "payment_method": payload.payment_method,
            "recorded_by": recorded_by,
            "recorded_by_id": recorded_by_id,
            "status": payload.payment_status,
            "has_screenshot": bool(clean_screenshot_path),
            "screenshot_path": clean_screenshot_path,
            "upload_id": payload.upload_id,
            "notes": payload.notes or f"Confirmed by {recorded_by}.",
        }
        mock_store.PAYMENTS.insert(0, new_payment)

        created_alloc_responses: list[AllocationLineResponse] = []
        for due_row, alloc_amount in validated_allocs:
            alloc_row = {
                "id": f"alloc-{len(mock_store.PAYMENT_ALLOCATIONS) + 1}",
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
                "recorded_by_id": recorded_by_id,
                "screenshot_path": clean_screenshot_path,
                "amount": new_payment["amount"],
                "allocations": merged_by_month,
            },
        )

        # Compute remaining balance for the primary month & overall student outstanding
        primary_due_item = _compute_obligation_item(validated_allocs[0][0])
        obligations_after = get_student_obligations(
            student["id"],
            up_to_month=max("2026-12", max_month),
            reference_payment_date=payload.transaction_date,
        )

        return PaymentConfirmResponse(
            message="Payment and allocations saved atomically. Bank reconciliation is still required for screenshot-only entries.",
            payment=_to_payment_response(new_payment),
            allocations=created_alloc_responses,
            remaining_balance_for_month=primary_due_item.outstanding_amount,
            total_student_outstanding=obligations_after.total_outstanding,
        )


def reverse_payment(payment_id: str, reason: str, actor_name: str) -> PaymentResponse:
    """
    Auditable reversal of a historical payment: preserves the original record
    and frees its allocated dues for subsequent payments without silent edits.
    """
    with _ALLOCATION_LOCK:
        target = next(
            (p for p in mock_store.PAYMENTS if p["id"] == payment_id or p["payment_id"] == payment_id),
            None,
        )
        if not target:
            raise NotFoundError(f"Payment '{payment_id}' was not found.")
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
        )
        return _to_payment_response(target)
