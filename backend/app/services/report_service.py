from datetime import date, datetime
from typing import Optional
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.schemas import (
    MonthlyReportResponse,
    MonthlyReportRow,
    PendingFeeRow,
    PendingReportResponse,
)
from app.services import fee_allocation_service, mock_store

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


def _settled_paid_map(owner_id: str) -> dict[tuple[str, str], int]:
    payment_by_id = {
        p["id"]: p for p in mock_store.PAYMENTS if p.get("owner_id") == owner_id
    }
    due_by_id = {
        d["id"]: d for d in mock_store.FEE_DUES if d.get("owner_id") == owner_id
    }

    allocated_payment_ids = {
        a["payment_id"]
        for a in mock_store.PAYMENT_ALLOCATIONS
        if a.get("owner_id") == owner_id
    }
    paid_by_student_month: dict[tuple[str, str], int] = {}

    for alloc in mock_store.PAYMENT_ALLOCATIONS:
        if alloc.get("owner_id") != owner_id:
            continue
        pay = payment_by_id.get(alloc["payment_id"])
        due = due_by_id.get(alloc["fee_due_id"])
        if not pay or not due or pay["status"] not in SETTLED_STATUSES:
            continue
        key = (due["student_id"], due["fee_month"])
        paid_by_student_month[key] = paid_by_student_month.get(key, 0) + int(
            alloc["allocated_amount"]
        )

    for pay in payment_by_id.values():
        if pay["id"] in allocated_payment_ids or pay["status"] not in SETTLED_STATUSES:
            continue
        key = (pay["student_id"], pay["fee_month"])
        paid_by_student_month[key] = paid_by_student_month.get(key, 0) + int(pay["amount"])

    return paid_by_student_month


def get_monthly_report(
    owner_id: str,
    start_month: Optional[str] = None,
    end_month: Optional[str] = None,
    class_level: Optional[str] = None,
    access_token: Optional[str] = None,
) -> MonthlyReportResponse:
    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()
    if client is not None and not settings.use_mock_data:
        stu_q = client.table("students").select("id, class").eq("owner_id", owner_id).eq("is_active", True)
        if class_level:
            stu_q = stu_q.eq("class", class_level)
        stu_rows = getattr(stu_q.execute(), "data", None) or []
        stu_ids = {str(s["id"]) for s in stu_rows}

        dues_q = client.table("fee_dues_summary").select("*").eq("owner_id", owner_id)
        if start_month:
            dues_q = dues_q.gte("fee_month", start_month)
        if end_month:
            dues_q = dues_q.lte("fee_month", end_month)
        due_rows = getattr(dues_q.execute(), "data", None) or []

        by_month: dict[str, dict[str, int]] = {}
        for d in due_rows:
            if str(d["student_id"]) not in stu_ids:
                continue
            m = d["fee_month"]
            bucket = by_month.setdefault(m, {"expected": 0, "collected": 0})
            bucket["expected"] += int(d.get("amount_due") or 0)
            bucket["collected"] += int(d.get("amount_paid_settled") or 0)

        rows: list[MonthlyReportRow] = []
        for m in sorted(by_month.keys()):
            exp = by_month[m]["expected"]
            col = by_month[m]["collected"]
            pend = max(0, exp - col)
            rows.append(
                MonthlyReportRow(
                    month_key=m,
                    month_label=_format_month_label(m),
                    expected_amount=exp,
                    collected_amount=col,
                    pending_amount=pend,
                    collection_rate_pct=_calc_rate(col, exp),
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

    paid_map = _settled_paid_map(owner_id)
    active_students = [
        s
        for s in mock_store.STUDENTS
        if s.get("owner_id") == owner_id
        and s["status"] == "active"
        and (not class_level or s["class_level"] == class_level)
    ]

    rows = []
    for month_key in mock_store.SESSION_MONTHS:
        if start_month and month_key < start_month:
            continue
        if end_month and month_key > end_month:
            continue

        expected = 0
        collected = 0
        for stu in active_students:
            joined_month = stu["joining_date"].strftime("%Y-%m")
            if not fee_allocation_service.is_billing_month(
                joined_month, month_key, stu.get("fee_pattern") or "monthly"
            ):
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
    owner_id: str,
    class_level: Optional[str] = None,
    batch_id: Optional[str] = None,
    month_key: Optional[str] = None,
    access_token: Optional[str] = None,
) -> PendingReportResponse:
    settings = get_settings()
    client = get_supabase_user_client(access_token) or get_supabase_client()
    if client is not None and not settings.use_mock_data:
        stu_q = (
            client.table("students")
            .select("id, student_code, student_name, class, batch_id")
            .eq("owner_id", owner_id)
            .eq("is_active", True)
        )
        if class_level:
            stu_q = stu_q.eq("class", class_level)
        if batch_id:
            stu_q = stu_q.eq("batch_id", batch_id)
        stu_rows = getattr(stu_q.execute(), "data", None) or []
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
        batches_by_id = {str(b["id"]): b for b in batch_rows}
        for s in stu_rows:
            s["batches"] = batches_by_id.get(str(s.get("batch_id") or "")) or {}
        stu_map = {str(s["id"]): s for s in stu_rows}

        dues_q = client.table("fee_dues_summary").select("*").eq("owner_id", owner_id)
        if month_key:
            dues_q = dues_q.eq("fee_month", month_key)
        due_rows = getattr(dues_q.execute(), "data", None) or []

        pay_rows = (
            getattr(
                client.table("payments")
                .select("student_id, payment_date, reconciliation_status")
                .eq("owner_id", owner_id)
                .execute(),
                "data",
                None,
            )
            or []
        )
        last_paid: dict[str, date] = {}
        for p in pay_rows:
            if p.get("reconciliation_status") not in SETTLED_STATUSES:
                continue
            dt = date.fromisoformat(str(p["payment_date"])[:10])
            sid = str(p["student_id"])
            if sid not in last_paid or dt > last_paid[sid]:
                last_paid[sid] = dt

        rows: list[PendingFeeRow] = []
        for d in due_rows:
            sid = str(d["student_id"])
            stu = stu_map.get(sid)
            if not stu:
                continue
            due_amt = int(d.get("amount_due") or 0)
            paid_amt = int(d.get("amount_paid_settled") or 0)
            rem = max(0, due_amt - paid_amt)
            if rem <= 0:
                continue
            yr, mo = map(int, d["fee_month"].split("-"))
            overdue_days = max(0, (datetime.utcnow() - datetime(yr, mo, DUE_DAY)).days)
            st = "partial" if paid_amt > 0 else ("overdue" if overdue_days > 15 else "pending")
            batch_info = stu.get("batches") or {}
            rows.append(
                PendingFeeRow(
                    student_id=sid,
                    roll_no=str(stu.get("student_code") or ""),
                    student_name=str(stu.get("student_name") or ""),
                    class_level=str(stu.get("class") or "11th"),
                    batch_id=str(stu.get("batch_id") or ""),
                    batch_name=str(batch_info.get("batch_name") or "Unassigned"),
                    fee_month=d["fee_month"],
                    total_due=due_amt,
                    amount_paid=paid_amt,
                    remaining_balance=rem,
                    last_payment_date=last_paid.get(sid),
                    status=st,
                )
            )
        total_pending = sum(r.remaining_balance for r in rows)
        return PendingReportResponse(
            total_pending_amount=total_pending,
            total_installments=len(rows),
            items=rows,
        )

    paid_map = _settled_paid_map(owner_id)
    last_paid_by_student: dict[str, object] = {}
    for p in mock_store.PAYMENTS:
        if p.get("owner_id") != owner_id or p["status"] not in SETTLED_STATUSES:
            continue
        prev = last_paid_by_student.get(p["student_id"])
        if not prev or p["payment_date"] > prev:
            last_paid_by_student[p["student_id"]] = p["payment_date"]

    rows = []
    for stu in mock_store.STUDENTS:
        if stu.get("owner_id") != owner_id or stu["status"] != "active":
            continue
        if class_level and stu["class_level"] != class_level:
            continue
        if batch_id and stu["batch_id"] != batch_id:
            continue

        batch = mock_store.BATCHES.get(stu["batch_id"], {})
        joined_month = stu["joining_date"].strftime("%Y-%m")

        for m_key in mock_store.SESSION_MONTHS:
            if not fee_allocation_service.is_billing_month(
                joined_month, m_key, stu.get("fee_pattern") or "monthly"
            ):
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
                    batch_name=batch.get("name", "Unassigned") if batch.get("owner_id") == owner_id else "Unassigned",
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
