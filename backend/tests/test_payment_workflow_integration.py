import copy
import os
import unittest
from datetime import date
from unittest.mock import patch
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.schemas_extraction import (  # noqa: E402
    GeminiExtractedPayment,
    GeminiExtractedStudent,
    GeminiExtractionPayload,
)
from app.services import fee_allocation_service, mock_store  # noqa: E402


def _make_token(sub: str, email: str, role: str) -> str:
    return jwt.encode(
        {
            "sub": sub,
            "email": email,
            "app_metadata": {"role": role},
            "user_metadata": {},
        },
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )


def _make_png_bytes() -> bytes:
    return (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc`\x00\x00\x00"
        b"\x02\x00\x01H'\xb4d\x00\x00\x00\x00IEND\xaeB`\x82"
    )


class PaymentWorkflowIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)

    def setUp(self) -> None:
        self._orig_students = copy.deepcopy(mock_store.STUDENTS)
        self._orig_dues = copy.deepcopy(mock_store.FEE_DUES)
        self._orig_payments = copy.deepcopy(mock_store.PAYMENTS)
        self._orig_allocs = copy.deepcopy(mock_store.PAYMENT_ALLOCATIONS)
        self._orig_audits = copy.deepcopy(mock_store.AUDIT_LOGS)
        self._orig_settings_cache = get_settings.cache_clear

        # Create an isolated test student with 3 clear unpaid months (Oct, Nov, Dec = 3000 each)
        self.student_uuid = "stu-e2e-rohan"
        mock_store.STUDENTS.append(
            {
                "id": self.student_uuid,
                "student_id": "ASA-11-888",
                "full_name": "Rohan Deshmukh",
                "class_level": "11th",
                "batch_id": "batch-11a",
                "class_days": "Monday, Wednesday, Friday",
                "parent_name": "Suresh Deshmukh",
                "parent_phone": "+91 98110 88888",
                "monthly_fee": 3000,
                "joining_date": date(2026, 10, 1),
                "status": "active",
            }
        )
        fee_allocation_service.generate_monthly_obligations(
            self.student_uuid,
            up_to_month="2026-12",
        )

        self.admin_headers = {
            "Authorization": f"Bearer {_make_token('usr-admin-1', 'owner@apexscholars.in', 'admin')}"
        }
        self.teacher_headers = {
            "Authorization": f"Bearer {_make_token('usr-tch-1', 'meera.iyer@apexscholars.in', 'teacher')}"
        }
        self.restricted_teacher_headers = {
            "Authorization": f"Bearer {_make_token('usr-tch-3', 'ananya.d@apexscholars.in', 'teacher')}"
        }

    def tearDown(self) -> None:
        mock_store.STUDENTS[:] = self._orig_students
        mock_store.FEE_DUES[:] = self._orig_dues
        mock_store.PAYMENTS[:] = self._orig_payments
        mock_store.PAYMENT_ALLOCATIONS[:] = self._orig_allocs
        mock_store.AUDIT_LOGS[:] = self._orig_audits
        get_settings.cache_clear()

    def test_complete_20_step_payment_workflow_end_to_end(self) -> None:
        # Step 1-6: Authorized teacher uploads WhatsApp screenshot to /api/analyze-screenshot
        # Simulate Gemini returning extracted fields from a screenshot saying "Paid" on 11 Dec.
        fake_ai_result = GeminiExtractionPayload(
            confidence=0.95,
            whatsapp_text_summary="Rohan Deshmukh Class 11th Batch 11A MWF",
            receipt_summary="UPI Payment Rs 4000 Paid on 2026-12-11 UTR 634988887777",
            warnings=[],
            student=GeminiExtractedStudent(
                student_name="Rohan Deshmukh",
                class_level="11th",
                batch_name="Batch 11A",
                class_days="Monday, Wednesday, Friday",
            ),
            payment=GeminiExtractedPayment(
                amount=4000,
                transaction_id="634988887777",
                transaction_date=date(2026, 12, 11),
                payment_status_as_shown="Paid",
                sender_name="Suresh Deshmukh",
                payment_method="UPI",
            ),
        )

        # Capture baseline pending & monthly figures before confirming payment
        pending_before = self.client.get("/api/reports/pending", headers=self.admin_headers).json()
        monthly_before = self.client.get("/api/reports/monthly", headers=self.admin_headers).json()
        payments_before = len(mock_store.PAYMENTS)

        with patch.dict(os.environ, {"GEMINI_API_KEY": "fake-test-gemini-key"}), patch(
            "app.services.gemini_service.extract_payment_from_screenshot",
            return_value=fake_ai_result,
        ):
            get_settings.cache_clear()
            analyze_res = self.client.post(
                "/api/analyze-screenshot",
                headers=self.teacher_headers,
                files={"file": ("whatsapp_rohan.png", _make_png_bytes(), "image/png")},
            )

        self.assertEqual(analyze_res.status_code, 200)
        analysis = analyze_res.json()

        # AI extraction cannot confirm payments or prove settlement
        self.assertEqual(analysis["analysis_mode"], "gemini")
        self.assertEqual(analysis["payment_details"]["payment_status_as_shown"], "Paid")
        self.assertEqual(analysis["payment_details"]["payment_status"], "needs_verification")
        self.assertFalse(analysis["duplicate_transaction_id"])
        self.assertEqual(analysis["suggested_fee_month"], "2026-12")
        self.assertEqual(analysis["matching_students"][0]["student_id"], self.student_uuid)
        self.assertEqual(analysis["match_status"], "high_confidence")
        screenshot_path = analysis["screenshot_path"]
        upload_id = analysis["upload_id"]
        self.assertIn(mock_store.DEFAULT_COACHING_CENTRE_ID, screenshot_path)

        # No payment saved merely by analysing the screenshot
        self.assertEqual(len(mock_store.PAYMENTS), payments_before)

        # Step 8: Authorized staff can request a private short-lived signed URL for the screenshot
        signed_res = self.client.get(
            "/api/screenshots/signed-url",
            params={"screenshot_path": screenshot_path},
            headers=self.teacher_headers,
        )
        self.assertEqual(signed_res.status_code, 200)
        self.assertIn("token=", signed_res.json()["signed_url"])

        # Step 11-15: Teacher inspects student obligations & changes allocation from suggested Dec
        # to cover full October (3000) + partial November (1000)
        obligations_res = self.client.get(
            f"/api/students/{self.student_uuid}/fee-obligations",
            params={"up_to_month": "2026-12", "payment_date": "2026-12-11"},
            headers=self.teacher_headers,
        )
        self.assertEqual(obligations_res.status_code, 200)
        obligations = obligations_res.json()
        self.assertEqual(obligations["total_outstanding"], 9000)
        self.assertEqual(obligations["suggested_fee_month"], "2026-12")

        # Step 17-19: User confirms & records payment -> atomic record + allocations + audit log
        # (Recorded status counts directly toward settled dues and monthly reports)
        confirm_payload = {
            "student_id": self.student_uuid,
            "allocations": [
                {"fee_month": "2026-10", "allocated_amount": 3000},
                {"fee_month": "2026-11", "allocated_amount": 1000},
            ],
            "amount": 4000,
            "transaction_id": "634988887777",
            "transaction_date": "2026-12-11",
            "sender_name": "Suresh Deshmukh",
            "payment_method": "UPI",
            "payment_status": "recorded",
            "screenshot_path": screenshot_path,
            "upload_id": upload_id,
            "notes": "Verified WhatsApp screenshot manually against Oct+Nov dues.",
        }
        confirm_res = self.client.post(
            "/api/payments/confirm",
            headers=self.teacher_headers,
            json=confirm_payload,
        )
        self.assertEqual(confirm_res.status_code, 201)
        confirmed = confirm_res.json()
        self.assertEqual(confirmed["payment"]["transaction_id"], "634988887777")
        self.assertEqual(confirmed["payment"]["status"], "recorded")
        self.assertEqual(confirmed["payment"]["screenshot_path"], screenshot_path)
        self.assertEqual(confirmed["payment"]["recorded_by"], "Dr. Meera Iyer")
        self.assertEqual(confirmed["total_student_outstanding"], 5000)
        self.assertEqual(len(confirmed["allocations"]), 2)

        # Step 20: Payment history, Pending dues, Monthly reports, and Audit logs reflect the change
        pay_list = self.client.get(
            "/api/payments",
            params={"transaction_id": "634988887777"},
            headers=self.teacher_headers,
        ).json()
        self.assertEqual(pay_list["total"], 1)
        self.assertEqual(pay_list["items"][0]["screenshot_path"], screenshot_path)

        pending_after = self.client.get("/api/reports/pending", headers=self.admin_headers).json()
        monthly_after = self.client.get("/api/reports/monthly", headers=self.admin_headers).json()
        self.assertEqual(
            pending_before["total_pending_amount"] - 4000,
            pending_after["total_pending_amount"],
        )
        self.assertEqual(
            monthly_before["total_collected"] + 4000,
            monthly_after["total_collected"],
        )

        # Duplicate Transaction ID MUST be strictly rejected with 409 Conflict
        dup_res = self.client.post(
            "/api/payments/confirm",
            headers=self.admin_headers,
            json=confirm_payload,
        )
        self.assertEqual(dup_res.status_code, 409)
        self.assertEqual(len(mock_store.PAYMENTS), payments_before + 1)

        # Restricted teacher (can_record_payments=False) cannot confirm another payment (403)
        unauth_confirm = self.client.post(
            "/api/payments/confirm",
            headers=self.restricted_teacher_headers,
            json={**confirm_payload, "transaction_id": "634988880000"},
        )
        self.assertEqual(unauth_confirm.status_code, 403)

        # Invalid over-allocation fails atomically without leaving partial records
        alloc_count_before = len(mock_store.PAYMENT_ALLOCATIONS)
        bad_alloc_res = self.client.post(
            "/api/payments/confirm",
            headers=self.teacher_headers,
            json={
                **confirm_payload,
                "transaction_id": "634988881111",
                "amount": 5000,
                "allocations": [
                    {"fee_month": "2026-11", "allocated_amount": 5000},  # Exceeds 2000 remaining
                ],
            },
        )
        self.assertEqual(bad_alloc_res.status_code, 422)
        self.assertEqual(len(mock_store.PAYMENTS), payments_before + 1)
        self.assertEqual(len(mock_store.PAYMENT_ALLOCATIONS), alloc_count_before)

        # Admin reverses payment -> preserves screenshot_path & audit history, sets corrected_by
        created_payment_id = confirmed["payment"]["id"]
        rev_res = self.client.post(
            f"/api/payments/{created_payment_id}/reverse",
            headers=self.admin_headers,
            json={"reason": "Bank statement showed UPI failure after timeout"},
        )
        self.assertEqual(rev_res.status_code, 200)
        reversed_pay = rev_res.json()
        self.assertEqual(reversed_pay["status"], "reversed")
        self.assertEqual(reversed_pay["corrected_by"], "Rajesh Sharma")
        self.assertEqual(reversed_pay["screenshot_path"], screenshot_path)

        # Outstanding balance returns cleanly to 9000 after reversal
        obligations_post_rev = self.client.get(
            f"/api/students/{self.student_uuid}/fee-obligations",
            params={"up_to_month": "2026-12"},
            headers=self.admin_headers,
        ).json()
        self.assertEqual(obligations_post_rev["total_outstanding"], 9000)

        # Audit logs recorded both recording and reversal attribution
        audit_entries = [
            a for a in mock_store.AUDIT_LOGS
            if a["table_name"] == "payments" and a["record_id"] == created_payment_id
        ]
        self.assertEqual({a["action"] for a in audit_entries}, {"INSERT", "UPDATE"})
        recorded_audit = next(a for a in audit_entries if a["action"] == "INSERT")
        reversed_audit = next(a for a in audit_entries if a["action"] == "UPDATE")
        self.assertEqual(recorded_audit["actor"], "Dr. Meera Iyer")
        self.assertEqual(recorded_audit["new_data"]["screenshot_path"], screenshot_path)
        self.assertEqual(reversed_audit["actor"], "Rajesh Sharma")
        self.assertEqual(reversed_audit["new_data"]["corrected_by"], "Rajesh Sharma")


if __name__ == "__main__":
    unittest.main()
