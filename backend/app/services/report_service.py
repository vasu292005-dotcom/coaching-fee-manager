from datetime import datetime
from typing import Optional
from app.schemas import (
    MonthlyReportResponse,
    MonthlyReportRow,
    PendingFeeRow,
    PendingReportResponse,
)
from app.services import mock_store

SETTLED_STATUSES = {"reconciled", "recorded"}
DUE_DAY = 10
REFERENCE_DATE = datetime(2026, 12, 16)


def _format_month_label(month_key: str) -> str:
    dt = datetime.strptime(month_key, "%Y-%m")
    return dt.strftime("%b %Y")


def _calc_rate(part: int, total: int) -> int:
    if total <= 0:
        return 0
    return round((part / total) * 100)


def _settled_paid_map() -> dict[tuple[str, str], int]:
    """
    Calculate settled collected amount per (student_id, fee_month) from payment_allocations
    joined to non-reversed settled payments (falling back to payment.fee_month when unallocated).
    """
    payment_by_id = {p["id"]: p for p in mock_store.PAYMENTS}
    due_by_id = {d["id"]: d for d in mock_store.FEE_DUES}

    allocated_payment_ids = {a["payment_id"] for a in mock_store.PAYMENT_ALLOCATIONS}
    paid_by_student_month: dict[tuple[str, str], int] = {}

    for alloc in mock_store.PAYMENT_ALLOCATIONS:
        pay = payment_by_id.get(alloc["payment_id"])
        due = due_by_id.get(alloc["fee_due_id"])
        if not pay or not due or pay["status"] not in SETTLED_STATUSES:
            continue
        key = (due["student_id"], due["fee_month"])
        paid_by_student_month[key] = paid_by_student_month.get(key, 0) + int(
            alloc["allocated_amount"]
        )

    for pay in mock_store.PAYMENTS:
        if pay["id"] in allocated_payment_ids or pay["status"] not in SETTLED_STATUSES:
            continue
        key = (pay["student_id"], pay["fee_month"])
        paid_by_student_month[key] = paid_by_student_month.get(key, 0) + int(pay["amount"])

    return paid_by_student_month


def get_monthly_report(
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    class_level: Optional[str] = None,
) -> MonthlyReportResponse:
    paid_map = _settled_paid_map()
    active_students = [
        s
        for s in mock_store.STUDENTS
        if s["status"] == "active" and (not class_level or s["class_level"] == class_level)
    ]

    rows: list[MonthlyReportRow] = []
    for month_key in mock_store.SESSION_MONTHS:
        if start_month and month_key < start_month:
            continue
        if end_month and month_key > end_month:
            continue

        expected = 0
        collected = 0
        for stu in active_students:
            if month_key < stu["joining_date"].strftime("%Y-%m"):
                continue
            expected += stu["monthly_fee"]
            collected += paid_map.get((stu["id"], month_key), 0)

        pending = max(0, expected - collected)
        rows.append(
            MonthlyReportRow(
                month_key=month_key,
                month_label=_format_month_label(month_key),
                expected_amount=expected,
                collected_amount=collected,
                pending_amount=pending,
                collection_rate_pct=_calc_rate(collected, expected),
            )
        )

    total_expected = sum(r.expected_amount for r in rows)
    total_collected = sum(r.collected_amount for r in rows)
    total_pending = sum(r.pending_amount for r in rows)

    return MonthlyReportResponse(
        total_expected=total_expected,
        total_collected=total_collected,
        total_pending=total_pending,
        collection_rate_pct=_calc_rate(total_collected, total_expected),
        items=rows,
    )


def get_pending_report(
    class_level: Optional[str] = None,
    batch_id: Optional[str] = None,
    month_key: Optional[str] = None,
) -> PendingReportResponse:
    paid_map = _settled_paid_map()
    last_paid_by_student: dict[str, object] = {}
    for p in mock_store.PAYMENTS:
        if p["status"] not in SETTLED_STATUSES:
            continue
        prev = last_paid_by_student.get(p["student_id"])
        if not prev or p["payment_date"] > prev:
            last_paid_by_student[p["student_id"]] = p["payment_date"]

    rows: list[PendingFeeRow] = []
    for stu in mock_store.STUDENTS:
        if stu["status"] != "active":
            continue
        if class_level and stu["class_level"] != class_level:
            continue
        if batch_id and stu["batch_id"] != batch_id:
            continue

        batch = mock_store.BATCHES.get(stu["batch_id"], {})
        joined_month = stu["joining_date"].strftime("%Y-%m")

        for m_key in mock_store.SESSION_MONTHS:
            if m_key < joined_month:
                continue
            if month_key and m_key != month_key:
                continue

            paid = paid_map.get((stu["id"], m_key), 0)
            remaining = max(0, stu["monthly_fee"] - paid)
            if remaining <= 0:
                continue

            yr, mo = map(int, m_key.split("-"))
            overdue_days = max(0, (REFERENCE_DATE - datetime(yr, mo, DUE_DAY)).days)
            if paid > 0:
                status = "partial"
            elif overdue_days > 15:
                status = "overdue"
            else:
                status = "pending"

            rows.append(
                PendingFeeRow(
                    student_id=stu["id"],
                    roll_no=stu["student_id"],
                    student_name=stu["full_name"],
                    class_level=stu["class_level"],
                    batch_id=stu["batch_id"],
                    batch_name=batch.get("name", "Unassigned"),
                    fee_month=m_key,
                    total_due=stu["monthly_fee"],
                    amount_paid=paid,
                    remaining_balance=remaining,
                    last_payment_date=last_paid_by_student.get(stu["id"]),
                    status=status,
                )
            )

    total_pending = sum(r.remaining_balance for r in rows)
    return PendingReportResponse(
        total_pending_amount=total_pending,
        total_installments=len(rows),
        items=rows,
    )
