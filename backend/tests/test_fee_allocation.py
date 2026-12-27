import copy
import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import get_settings  # noqa: E402
from app.exceptions import ValidationException  # noqa: E402
from app.main import app  # noqa: E402
from app.schemas import (  # noqa: E402
    AllocationLineRequest,
    PaymentConfirmRequest,
    SuggestAllocationRequest,
)
from app.services import fee_allocation_service, mock_store  # noqa: E402


class FeeAllocationEngineTests(unittest.TestCase):
    def setUp(self) -> None:
        # Snapshot mock_store so each test starts cleanly without leaking mutations
        self._orig_students = copy.deepcopy(mock_store.STUDENTS)
        self._orig_dues = copy.deepcopy(mock_store.FEE_DUES)
        self._orig_payments = copy.deepcopy(mock_store.PAYMENTS)
        self._orig_allocs = copy.deepcopy(mock_store.PAYMENT_ALLOCATIONS)
        self._orig_audits = copy.deepcopy(mock_store.AUDIT_LOGS)

        # Add an isolated test student matching the exact specification example:
        # monthly_fee = 3000, joined 2026-10-01 -> Oct, Nov, Dec = 3000 each
        self.example_student_id = "stu-alloc-example"
        mock_store.STUDENTS.append(
            {
                "id": self.example_student_id,
                "owner_id": mock_store.MOCK_TEACHER_A_ID,
                "student_id": "ASA-11-900",
                "full_name": "Rohan Example",
                "class_level": "11th",
                "batch_id": "batch-11a",
                "class_days": "Monday, Wednesday, Friday",
                "parent_name": "Suresh Example",
                "parent_phone": "+91 98110 99999",
                "monthly_fee": 3000,
                "joining_date": date(2026, 10, 1),
                "status": "active",
            }
        )
        fee_allocation_service.generate_monthly_obligations(
            self.example_student_id,
            up_to_month="2026-12",
        )

    def tearDown(self) -> None:
        mock_store.STUDENTS[:] = self._orig_students
        mock_store.FEE_DUES[:] = self._orig_dues
        mock_store.PAYMENTS[:] = self._orig_payments
        mock_store.PAYMENT_ALLOCATIONS[:] = self._orig_allocs
        mock_store.AUDIT_LOGS[:] = self._orig_audits

    def test_1_generate_monthly_obligations_respects_joining_date_and_idempotency(self) -> None:
        dues = [d for d in mock_store.FEE_DUES if d["student_id"] == self.example_student_id]
        months = sorted(d["fee_month"] for d in dues)
        self.assertEqual(months, ["2026-10", "2026-11", "2026-12"])
        self.assertTrue(all(d["amount_due"] == 3000 for d in dues))

        # Re-running generation must not duplicate existing monthly dues
        added_again = fee_allocation_service.generate_monthly_obligations(
            self.example_student_id,
            up_to_month="2026-12",
        )
        self.assertEqual(added_again, [])

    def test_2_payment_date_suggests_december_while_exposing_october_and_november(self) -> None:
        suggestion = fee_allocation_service.suggest_payment_allocation(
            SuggestAllocationRequest(
                student_id=self.example_student_id,
                payment_amount=3000,
                payment_date=date(2026, 12, 11),
            )
        )
        self.assertEqual(suggestion.suggested_fee_month, "2026-12")
        self.assertEqual(
            [m.fee_month for m in suggestion.outstanding_months],
            ["2026-10", "2026-11", "2026-12"],
        )
        self.assertEqual(len(suggestion.proposed_allocations), 1)
        self.assertEqual(suggestion.proposed_allocations[0].fee_month, "2026-12")
        self.assertEqual(suggestion.proposed_allocations[0].allocated_amount, 3000)

    def test_3_manual_override_to_october_and_multi_month_partial_4000(self) -> None:
        # Case A: User receives 3000 on 11 Dec and manually selects October -> 3000 to October
        manual_oct = fee_allocation_service.suggest_payment_allocation(
            SuggestAllocationRequest(
                student_id=self.example_student_id,
                payment_amount=3000,
                payment_date=date(2026, 12, 11),
                selected_months=["2026-10"],
            )
        )
        self.assertEqual(len(manual_oct.proposed_allocations), 1)
        self.assertEqual(manual_oct.proposed_allocations[0].fee_month, "2026-10")
        self.assertEqual(manual_oct.proposed_allocations[0].allocated_amount, 3000)

        # Case B: User receives 4000 and selects October and November -> Oct = 3000, Nov = 1000
        multi = fee_allocation_service.suggest_payment_allocation(
            SuggestAllocationRequest(
                student_id=self.example_student_id,
                payment_amount=4000,
                payment_date=date(2026, 12, 11),
                selected_months=["2026-10", "2026-11"],
            )
        )
        self.assertEqual(
            [(a.fee_month, a.allocated_amount) for a in multi.proposed_allocations],
            [("2026-10", 3000), ("2026-11", 1000)],
        )
        self.assertEqual(multi.total_allocated, 4000)
        self.assertEqual(multi.remaining_payment_amount, 0)

        # Confirm the 4000 multi-month payment and verify balances derived from allocations
        res = fee_allocation_service.confirm_allocated_payment(
            PaymentConfirmRequest(
                student_id=self.example_student_id,
                allocations=multi.proposed_allocations,
                amount=4000,
                transaction_id="634900112233",
                transaction_date=date(2026, 12, 11),
                sender_name="Suresh Example",
                payment_method="UPI",
                payment_status="recorded",
            ),
            recorded_by="Rajesh Sharma",
        )
        self.assertEqual(len(res.allocations), 2)
        self.assertEqual(res.total_student_outstanding, 5000)  # 9000 - 4000

        after = fee_allocation_service.get_student_obligations(self.example_student_id)
        by_month = {m.fee_month: m for m in after.all_obligations}
        self.assertEqual(by_month["2026-10"].status, "paid")
        self.assertEqual(by_month["2026-10"].outstanding_amount, 0)
        self.assertEqual(by_month["2026-11"].status, "partial")
        self.assertEqual(by_month["2026-11"].amount_paid, 1000)
        self.assertEqual(by_month["2026-11"].outstanding_amount, 2000)
        self.assertEqual(by_month["2026-12"].status, "unpaid")
        self.assertEqual(by_month["2026-12"].outstanding_amount, 3000)

    def test_4_prevent_month_overpayment_and_atomic_rollback(self) -> None:
        payments_before = len(mock_store.PAYMENTS)
        allocs_before = len(mock_store.PAYMENT_ALLOCATIONS)

        # Attempt to allocate 3500 to Oct (max 3000) and 500 to Nov -> must fail atomically
        with self.assertRaises(ValidationException):
            fee_allocation_service.confirm_allocated_payment(
                PaymentConfirmRequest(
                    student_id=self.example_student_id,
                    allocations=[
                        AllocationLineRequest(fee_month="2026-10", allocated_amount=3500),
                        AllocationLineRequest(fee_month="2026-11", allocated_amount=500),
                    ],
                    amount=4000,
                    transaction_id="634900445566",
                    transaction_date=date(2026, 12, 11),
                    sender_name="Suresh Example",
                    payment_method="UPI",
                    payment_status="recorded",
                ),
                recorded_by="Rajesh Sharma",
            )

        # Neither payment nor partial allocations should persist
        self.assertEqual(len(mock_store.PAYMENTS), payments_before)
        self.assertEqual(len(mock_store.PAYMENT_ALLOCATIONS), allocs_before)

    def test_5_prevent_total_allocations_exceeding_or_mismatching_payment_amount(self) -> None:
        with self.assertRaises(ValidationException):
            fee_allocation_service.confirm_allocated_payment(
                PaymentConfirmRequest(
                    student_id=self.example_student_id,
                    allocations=[
                        AllocationLineRequest(fee_month="2026-10", allocated_amount=3000),
                        AllocationLineRequest(fee_month="2026-11", allocated_amount=1000),
                    ],
                    amount=3000,  # Allocated 4000 > Payment 3000
                    transaction_id="634900778899",
                    transaction_date=date(2026, 12, 11),
                    sender_name="Suresh Example",
                    payment_method="UPI",
                    payment_status="recorded",
                ),
                recorded_by="Rajesh Sharma",
            )

    def test_6_concurrent_submissions_prevent_double_allocation(self) -> None:
        def submit_october(txn_suffix: str) -> str:
            try:
                fee_allocation_service.confirm_allocated_payment(
                    PaymentConfirmRequest(
                        student_id=self.example_student_id,
                        allocations=[
                            AllocationLineRequest(fee_month="2026-10", allocated_amount=3000),
                        ],
                        amount=3000,
                        transaction_id=f"63490099{txn_suffix}",
                        transaction_date=date(2026, 12, 11),
                        sender_name="Suresh Example",
                        payment_method="UPI",
                        payment_status="recorded",
                    ),
                    recorded_by="Rajesh Sharma",
                )
                return "ok"
            except ValidationException:
                return "rejected"

        with ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(submit_october, "1111")
            f2 = pool.submit(submit_october, "2222")
            outcomes = sorted([f1.result(), f2.result()])

        self.assertEqual(outcomes, ["ok", "rejected"])
        after = fee_allocation_service.get_student_obligations(self.example_student_id)
        oct_due = next(m for m in after.all_obligations if m.fee_month == "2026-10")
        self.assertEqual(oct_due.amount_paid, 3000)
        self.assertEqual(oct_due.outstanding_amount, 0)

    def test_7_auditable_reversal_preserves_history_and_restores_due(self) -> None:
        confirmed = fee_allocation_service.confirm_allocated_payment(
            PaymentConfirmRequest(
                student_id=self.example_student_id,
                allocations=[
                    AllocationLineRequest(fee_month="2026-10", allocated_amount=3000),
                ],
                amount=3000,
                transaction_id="634911223344",
                transaction_date=date(2026, 12, 11),
                sender_name="Suresh Example",
                payment_method="UPI",
                payment_status="recorded",
            ),
            recorded_by="Rajesh Sharma",
        )

        reversed_pay = fee_allocation_service.reverse_payment(
            confirmed.payment.id,
            reason="UPI transfer bounced in bank reconciliation",
            actor_name="Rajesh Sharma",
        )
        self.assertEqual(reversed_pay.status, "reversed")

        # Original payment record is preserved in history
        stored = next(p for p in mock_store.PAYMENTS if p["id"] == confirmed.payment.id)
        self.assertEqual(stored["amount"], 3000)
        self.assertEqual(stored["status"], "reversed")

        # Audit log recorded both INSERT and UPDATE reversal
        self.assertTrue(any(a["record_id"] == confirmed.payment.id and a["action"] == "UPDATE" for a in mock_store.AUDIT_LOGS))

        # October balance is restored as unpaid
        after = fee_allocation_service.get_student_obligations(self.example_student_id)
        oct_due = next(m for m in after.all_obligations if m.fee_month == "2026-10")
        self.assertEqual(oct_due.outstanding_amount, 3000)
        self.assertEqual(oct_due.status, "unpaid")

    def test_8_api_endpoints_for_obligations_and_allocation_suggestion(self) -> None:
        get_settings.cache_clear()
        client = TestClient(app)
        token = jwt.encode(
            {
                "sub": mock_store.MOCK_TEACHER_A_ID,
                "email": "meera.iyer@apexscholars.in",
            },
            os.environ["SUPABASE_JWT_SECRET"],
            algorithm="HS256",
        )
        headers = {"Authorization": f"Bearer {token}"}

        r_ob = client.get(
            f"/api/students/{self.example_student_id}/fee-obligations",
            headers=headers,
            params={"payment_date": "2026-12-11"},
        )
        self.assertEqual(r_ob.status_code, 200)
        self.assertEqual(r_ob.json()["suggested_fee_month"], "2026-12")
        self.assertEqual(r_ob.json()["total_outstanding"], 9000)

        r_sug = client.post(
            "/api/payments/suggest-allocation",
            headers=headers,
            json={
                "student_id": self.example_student_id,
                "payment_amount": 4000,
                "payment_date": "2026-12-11",
                "selected_months": ["2026-10", "2026-11"],
            },
        )
        self.assertEqual(r_sug.status_code, 200)
        self.assertEqual(
            r_sug.json()["proposed_allocations"],
            [
                {"fee_month": "2026-10", "allocated_amount": 3000},
                {"fee_month": "2026-11", "allocated_amount": 1000},
            ],
        )

    def test_9_partial_cash_payment_and_status_update_persist(self) -> None:
        get_settings.cache_clear()
        client = TestClient(app)
        token = jwt.encode(
            {
                "sub": mock_store.MOCK_TEACHER_A_ID,
                "email": "meera.iyer@apexscholars.in",
            },
            os.environ["SUPABASE_JWT_SECRET"],
            algorithm="HS256",
        )
        headers = {"Authorization": f"Bearer {token}"}

        # Non-Cash without UTR rejected cleanly
        bad_upi = client.post(
            "/api/payments/confirm",
            headers=headers,
            json={
                "student_id": self.example_student_id,
                "allocations": [{"fee_month": "2026-10", "allocated_amount": 1000}],
                "amount": 1000,
                "transaction_id": "",
                "transaction_date": "2026-12-27",
                "payment_method": "UPI",
                "payment_status": "recorded",
            },
        )
        self.assertEqual(bad_upi.status_code, 422)

        # Partial Cash payment without UTR succeeds and persists
        cash_res = client.post(
            "/api/payments/confirm",
            headers=headers,
            json={
                "student_id": self.example_student_id,
                "allocations": [{"fee_month": "2026-10", "allocated_amount": 1000}],
                "amount": 1000,
                "transaction_id": None,
                "transaction_date": "2026-12-27",
                "payment_method": "Cash",
                "payment_status": "recorded",
            },
        )
        self.assertEqual(cash_res.status_code, 201)
        created = cash_res.json()["payment"]
        self.assertEqual(created["amount"], 1000)
        self.assertEqual(created["status"], "recorded")
        self.assertEqual(created["transaction_id"], "Cash (N/A)")

        # Appears on subsequent GET /api/payments (simulating page reload)
        listed = client.get("/api/payments", headers=headers, params={"student_id": self.example_student_id})
        self.assertEqual(listed.status_code, 200)
        self.assertTrue(any(p["id"] == created["id"] and p["amount"] == 1000 for p in listed.json()["items"]))

        # Status transition recorded -> reconciled persists
        patched = client.patch(
            f"/api/payments/{created['id']}/status",
            headers=headers,
            json={"status": "reconciled", "note": "Cash counted and deposited"},
        )
        self.assertEqual(patched.status_code, 200)
        self.assertEqual(patched.json()["status"], "reconciled")

        # After reversal, moving back to active status is rejected (409)
        rev = client.post(
            f"/api/payments/{created['id']}/reverse",
            headers=headers,
            json={"reason": "Recorded under wrong student"},
        )
        self.assertEqual(rev.status_code, 200)
        unreverse = client.patch(
            f"/api/payments/{created['id']}/status",
            headers=headers,
            json={"status": "reconciled"},
        )
        self.assertEqual(unreverse.status_code, 409)


if __name__ == "__main__":
    unittest.main()
