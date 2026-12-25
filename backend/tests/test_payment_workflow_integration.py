import copy
import json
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


def _make_token(sub: str, email: str) -> str:
    return jwt.encode(
        {"sub": sub, "email": email},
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
        self._orig_uploads = copy.deepcopy(mock_store.UPLOADS)

        self.student_uuid = "stu-e2e-rohan"
        mock_store.STUDENTS.append(
            {
                "id": self.student_uuid,
                "owner_id": mock_store.MOCK_TEACHER_A_ID,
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
            owner_id=mock_store.MOCK_TEACHER_A_ID,
        )

        self.teacher_a_headers = {
            "Authorization": f"Bearer {_make_token(mock_store.MOCK_TEACHER_A_ID, 'meera.iyer@apexscholars.in')}"
        }
        self.teacher_b_headers = {
            "Authorization": f"Bearer {_make_token(mock_store.MOCK_TEACHER_B_ID, 'rajesh.sharma@apexscholars.in')}"
        }

    def tearDown(self) -> None:
        mock_store.STUDENTS[:] = self._orig_students
        mock_store.FEE_DUES[:] = self._orig_dues
        mock_store.PAYMENTS[:] = self._orig_payments
        mock_store.PAYMENT_ALLOCATIONS[:] = self._orig_allocs
        mock_store.AUDIT_LOGS[:] = self._orig_audits
        mock_store.UPLOADS[:] = self._orig_uploads
        get_settings.cache_clear()

    def test_complete_payment_workflow_end_to_end(self) -> None:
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

        pending_before = self.client.get("/api/reports/pending", headers=self.teacher_a_headers).json()
        monthly_before = self.client.get("/api/reports/monthly", headers=self.teacher_a_headers).json()
        payments_before = len(mock_store.PAYMENTS)

        with patch.dict(os.environ, {"GEMINI_API_KEY": "fake-test-gemini-key"}), patch(
            "app.services.gemini_service.extract_payment_from_screenshot",
            return_value=fake_ai_result,
        ):
            get_settings.cache_clear()
            analyze_res = self.client.post(
                "/api/analyze-screenshot",
                headers=self.teacher_a_headers,
                files={"file": ("whatsapp_rohan.png", _make_png_bytes(), "image/png")},
            )

        self.assertEqual(analyze_res.status_code, 200)
        analysis = analyze_res.json()

        self.assertEqual(analysis["analysis_mode"], "gemini")
        self.assertEqual(analysis["payment_details"]["payment_status_as_shown"], "Paid")
        self.assertEqual(analysis["payment_details"]["payment_status"], "needs_verification")
        self.assertFalse(analysis["duplicate_transaction_id"])
        self.assertEqual(analysis["suggested_fee_month"], "2026-12")
        self.assertEqual(analysis["matching_students"][0]["student_id"], self.student_uuid)
        self.assertEqual(analysis["match_status"], "high_confidence")
        screenshot_path = analysis["screenshot_path"]
        upload_id = analysis["upload_id"]
        self.assertTrue(screenshot_path.startswith(f"{mock_store.MOCK_TEACHER_A_ID}/"))

        # Analyzing screenshot never creates a payment
        self.assertEqual(len(mock_store.PAYMENTS), payments_before)

        # Signed URL available to owning teacher, blocked for Teacher B
        self.assertEqual(
            self.client.get(
                "/api/screenshots/signed-url",
                params={"screenshot_path": screenshot_path},
                headers=self.teacher_a_headers,
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.get(
                "/api/screenshots/signed-url",
                params={"screenshot_path": screenshot_path},
                headers=self.teacher_b_headers,
            ).status_code,
            403,
        )

        # Obligations & manual multi-month allocation (Oct 3000 + Nov 1000)
        obligations = self.client.get(
            f"/api/students/{self.student_uuid}/fee-obligations",
            params={"up_to_month": "2026-12", "payment_date": "2026-12-11"},
            headers=self.teacher_a_headers,
        ).json()
        self.assertEqual(obligations["total_outstanding"], 9000)
        self.assertEqual(obligations["suggested_fee_month"], "2026-12")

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
            headers=self.teacher_a_headers,
            json=confirm_payload,
        )
        self.assertEqual(confirm_res.status_code, 201)
        confirmed = confirm_res.json()
        self.assertEqual(confirmed["payment"]["screenshot_path"], screenshot_path)
        self.assertEqual(confirmed["total_student_outstanding"], 5000)
        self.assertEqual(len(confirmed["allocations"]), 2)

        pending_after = self.client.get("/api/reports/pending", headers=self.teacher_a_headers).json()
        monthly_after = self.client.get("/api/reports/monthly", headers=self.teacher_a_headers).json()
        self.assertEqual(pending_before["total_pending_amount"] - 4000, pending_after["total_pending_amount"])
        self.assertEqual(monthly_before["total_collected"] + 4000, monthly_after["total_collected"])

        # Duplicate Transaction ID strictly rejected (409)
        self.assertEqual(
            self.client.post(
                "/api/payments/confirm",
                headers=self.teacher_a_headers,
                json=confirm_payload,
            ).status_code,
            409,
        )

        # Teacher B blocked from confirming payment for Teacher A's student (403)
        self.assertEqual(
            self.client.post(
                "/api/payments/confirm",
                headers=self.teacher_b_headers,
                json={**confirm_payload, "transaction_id": "634988880000"},
            ).status_code,
            403,
        )

        # Invalid over-allocation fails atomically leaving no partial records
        alloc_count_before = len(mock_store.PAYMENT_ALLOCATIONS)
        self.assertEqual(
            self.client.post(
                "/api/payments/confirm",
                headers=self.teacher_a_headers,
                json={
                    **confirm_payload,
                    "transaction_id": "634988881111",
                    "amount": 5000,
                    "allocations": [{"fee_month": "2026-11", "allocated_amount": 5000}],
                },
            ).status_code,
            422,
        )
        self.assertEqual(len(mock_store.PAYMENTS), payments_before + 1)
        self.assertEqual(len(mock_store.PAYMENT_ALLOCATIONS), alloc_count_before)

        # Auditable reversal by owning teacher
        created_payment_id = confirmed["payment"]["id"]
        rev_res = self.client.post(
            f"/api/payments/{created_payment_id}/reverse",
            headers=self.teacher_a_headers,
            json={"reason": "Bank statement showed UPI failure after timeout"},
        )
        self.assertEqual(rev_res.status_code, 200)
        self.assertEqual(rev_res.json()["status"], "reversed")
        self.assertEqual(rev_res.json()["corrected_by"], "Dr. Meera Iyer")

        obligations_post_rev = self.client.get(
            f"/api/students/{self.student_uuid}/fee-obligations",
            params={"up_to_month": "2026-12"},
            headers=self.teacher_a_headers,
        ).json()
        self.assertEqual(obligations_post_rev["total_outstanding"], 9000)

    def test_duplicate_screenshot_and_rescreenshot_detected(self) -> None:
        with patch.dict(os.environ, {"FEATURE_AI_EXTRACTION": "false", "FEATURE_DUPLICATE_SCREENSHOT_GUARD": "true"}):
            get_settings.cache_clear()
            png_bytes = _make_png_bytes()
            original_fp = {
                "fullDHash": "abcdef0123456789",
                "centerDHash": "1122334455667788",
                "tightDHash": "8877665544332211",
            }
            res_1 = self.client.post(
                "/api/analyze-screenshot",
                headers=self.teacher_a_headers,
                files={"file": ("receipt_orig.png", png_bytes, "image/png")},
                data={"image_fingerprint": json.dumps(original_fp)},
            )
            self.assertEqual(res_1.status_code, 200)
            d1 = res_1.json()
            self.assertFalse(d1["duplicate_screenshot"])

            confirm_1 = self.client.post(
                "/api/payments/confirm",
                headers=self.teacher_a_headers,
                json={
                    "student_id": self.student_uuid,
                    "allocations": [{"fee_month": "2026-10", "allocated_amount": 3000}],
                    "amount": 3000,
                    "transaction_id": "634900001111",
                    "transaction_date": "2026-10-12",
                    "sender_name": "Suresh Deshmukh",
                    "payment_method": "UPI",
                    "payment_status": "needs_verification",
                    "screenshot_path": d1["screenshot_path"],
                    "upload_id": d1["upload_id"],
                },
            )
            self.assertEqual(confirm_1.status_code, 201)

            # Re-capturing a screenshot of the previously submitted screenshot (different bytes, 1-bit perceptual drift)
            recaptured_bytes = png_bytes + b"\x00recaptured"
            near_fp = {
                "fullDHash": "9999999999999999",
                "centerDHash": "1122334455667789",  # 1 bit Hamming distance from original centerDHash
                "tightDHash": "8877665544332211",
            }
            res_2 = self.client.post(
                "/api/analyze-screenshot",
                headers=self.teacher_a_headers,
                files={"file": ("screenshot_of_ss.png", recaptured_bytes, "image/png")},
                data={"image_fingerprint": json.dumps(near_fp)},
            )
            self.assertEqual(res_2.status_code, 200)
            d2 = res_2.json()
            self.assertTrue(d2["duplicate_screenshot"])
            self.assertIsNotNone(d2["duplicate_screenshot_reason"])

            # Attempting to force-confirm that duplicate screenshot with a different UTR is still rejected (409)
            confirm_2 = self.client.post(
                "/api/payments/confirm",
                headers=self.teacher_a_headers,
                json={
                    "student_id": self.student_uuid,
                    "allocations": [{"fee_month": "2026-11", "allocated_amount": 3000}],
                    "amount": 3000,
                    "transaction_id": "634900009999",
                    "transaction_date": "2026-11-12",
                    "sender_name": "Suresh Deshmukh",
                    "payment_method": "UPI",
                    "payment_status": "needs_verification",
                    "screenshot_path": d2["screenshot_path"],
                    "upload_id": d2["upload_id"],
                },
            )
            self.assertEqual(confirm_2.status_code, 409)


if __name__ == "__main__":
    unittest.main()
