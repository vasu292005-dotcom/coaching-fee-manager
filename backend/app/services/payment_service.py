from typing import Optional
from app.schemas import (
    PaymentConfirmRequest,
    PaymentConfirmResponse,
    PaymentListResponse,
    PaymentResponse,
)
from app.services import fee_allocation_service, mock_store


def has_duplicate_transaction_id(transaction_id: str) -> bool:
    return fee_allocation_service.has_duplicate_transaction_id(transaction_id)


def list_payments(
    student_id: Optional[str] = None,
    class_level: Optional[str] = None,
    batch_id: Optional[str] = None,
    fee_month: Optional[str] = None,
    status: Optional[str] = None,
    transaction_id: Optional[str] = None,
) -> PaymentListResponse:
    txn_q = (transaction_id or "").strip().lower()
    allocs_by_payment: dict[str, set[str]] = {}
    for alloc in mock_store.PAYMENT_ALLOCATIONS:
        allocs_by_payment.setdefault(alloc["payment_id"], set()).add(alloc["fee_month"])

    items: list[PaymentResponse] = []
    for rec in mock_store.PAYMENTS:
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
    recorded_by_id: Optional[str] = None,
) -> PaymentConfirmResponse:
    return fee_allocation_service.confirm_allocated_payment(
        payload,
        recorded_by=recorded_by,
        recorded_by_id=recorded_by_id,
    )
