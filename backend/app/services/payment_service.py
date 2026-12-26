from typing import Optional
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.schemas import (
    AllocationLineResponse,
    PaymentConfirmRequest,
    PaymentConfirmResponse,
    PaymentListResponse,
    PaymentResponse,
)
from app.services import fee_allocation_service, mock_store


def has_duplicate_transaction_id(
    transaction_id: str,
    owner_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> bool:
    return fee_allocation_service.has_duplicate_transaction_id(
        transaction_id, owner_id=owner_id, access_token=access_token
    )


def list_payments(
    owner_id: str,
    student_id: Optional[str] = None,
    class_level: Optional[str] = None,
    batch_id: Optional[str] = None,
    fee_month: Optional[str] = None,
    status: Optional[str] = None,
    transaction_id: Optional[str] = None,
    access_token: Optional[str] = None,
) -> PaymentListResponse:
    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()
    if client is not None and not settings.use_mock_data:
        query = (
            client.table("payments")
            .select("*")
            .eq("owner_id", owner_id)
            .order("payment_date", desc=True)
        )
        if student_id:
            query = query.eq("student_id", student_id)
        if status:
            query = query.eq("reconciliation_status", status)
        rows = getattr(query.execute(), "data", None) or []

        stu_rows = (
            getattr(
                client.table("students")
                .select("id, student_name, class, batch_id")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        batch_rows = (
            getattr(
                client.table("batches")
                .select("id, batch_name")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        alloc_all = (
            getattr(
                client.table("payment_allocations")
                .select("id, payment_id, fee_due_id, allocated_amount")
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
                .select("id, fee_month")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        batches_by_id = {str(b["id"]): b for b in batch_rows}
        students_by_id = {str(s["id"]): s for s in stu_rows}
        dues_by_id = {str(d["id"]): d for d in due_rows}
        allocs_by_pay: dict[str, list[dict]] = {}
        for a in alloc_all:
            a["fee_dues"] = dues_by_id.get(str(a.get("fee_due_id") or "")) or {}
            allocs_by_pay.setdefault(str(a.get("payment_id") or ""), []).append(a)
        for r in rows:
            stu_obj = dict(students_by_id.get(str(r.get("student_id") or "")) or {})
            stu_obj["batches"] = batches_by_id.get(str(stu_obj.get("batch_id") or "")) or {}
            r["students"] = stu_obj
            r["payment_allocations"] = allocs_by_pay.get(str(r.get("id") or ""), [])

        txn_q = (transaction_id or "").strip().lower()
        items: list[PaymentResponse] = []
        for r in rows:
            stu = r.get("students") or {}
            batch = stu.get("batches") or {}
            stu_class = str(stu.get("class") or "11th")
            stu_batch_id = str(stu.get("batch_id") or "")
            if class_level and stu_class != class_level:
                continue
            if batch_id and stu_batch_id != batch_id:
                continue

            alloc_rows = r.get("payment_allocations") or []
            allocs = [
                AllocationLineResponse(
                    id=str(a["id"]),
                    fee_due_id=str(a["fee_due_id"]),
                    fee_month=str((a.get("fee_dues") or {}).get("fee_month") or str(r["payment_date"])[:7]),
                    allocated_amount=int(a["allocated_amount"]),
                )
                for a in alloc_rows
            ]
            months = {a.fee_month for a in allocs} or {str(r["payment_date"])[:7]}
            if fee_month and fee_month not in months:
                continue

            pay_code = f"PAY-{str(r['id'])[:8].upper()}"
            txn_val = str(r.get("transaction_id") or "Cash (N/A)")
            if txn_q and txn_q not in txn_val.lower() and txn_q not in pay_code.lower():
                continue

            items.append(
                PaymentResponse(
                    id=str(r["id"]),
                    payment_id=pay_code,
                    student_id=str(r["student_id"]),
                    student_name=str(stu.get("student_name") or "Student"),
                    class_level=stu_class,
                    batch_id=stu_batch_id,
                    batch_name=str(batch.get("batch_name") or "Batch"),
                    amount=int(r["amount"]),
                    transaction_id=txn_val,
                    payment_date=r["payment_date"],
                    fee_month=allocs[0].fee_month if allocs else str(r["payment_date"])[:7],
                    payment_method=r["payment_method"],
                    recorded_by="Teacher",
                    status=r["reconciliation_status"],
                    has_screenshot=bool(r.get("screenshot_path")),
                    screenshot_path=r.get("screenshot_path"),
                    correction_reason=r.get("correction_reason"),
                    allocations=allocs,
                )
            )
        return PaymentListResponse(total=len(items), items=items)

    txn_q = (transaction_id or "").strip().lower()
    allocs_by_payment: dict[str, set[str]] = {}
    for alloc in mock_store.PAYMENT_ALLOCATIONS:
        if alloc.get("owner_id") != owner_id:
            continue
        allocs_by_payment.setdefault(alloc["payment_id"], set()).add(alloc["fee_month"])

    items = []
    for rec in mock_store.PAYMENTS:
        if rec.get("owner_id") != owner_id:
            continue
        resp = fee_allocation_service._to_payment_response(rec)
        if student_id and resp.student_id != student_id:
            continue
        if class_level and resp.class_level != class_level:
            continue
        if batch_id and resp.batch_id != batch_id:
            continue
        if fee_month:
            allocated_months = allocs_by_payment.get(rec["id"], {resp.fee_month})
            if fee_month not in allocated_months:
                continue
        if status and resp.status != status:
            continue
        if txn_q and txn_q not in resp.transaction_id.lower() and txn_q not in resp.payment_id.lower():
            continue
        items.append(resp)

    return PaymentListResponse(total=len(items), items=items)


def confirm_payment(
    payload: PaymentConfirmRequest,
    recorded_by: str,
    recorded_by_id: str,
    access_token: Optional[str] = None,
) -> PaymentConfirmResponse:
    return fee_allocation_service.confirm_allocated_payment(
        payload,
        recorded_by=recorded_by,
        recorded_by_id=recorded_by_id,
        owner_id=recorded_by_id,
        access_token=access_token,
    )
