import copy
import os
import unittest
from datetime import date
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.services import mock_store  # noqa: E402

TEACHER_A_ID = mock_store.MOCK_TEACHER_A_ID
TEACHER_B_ID = mock_store.MOCK_TEACHER_B_ID
NEW_OTP_TEACHER_ID = "33333333-3333-4333-8333-333333333333"


def _make_token(sub: str, email: str, user_metadata: dict | None = None) -> str:
    return jwt.encode(
        {
            "sub": sub,
            "email": email,
            "app_metadata": {},
            "user_metadata": user_metadata or {},
        },
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )


class MultiTeacherIsolationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)

    def setUp(self) -> None:
        self._orig_profiles = copy.deepcopy(mock_store.TEACHER_PROFILES)
        self._orig_batches = copy.deepcopy(mock_store.BATCHES)
        self._orig_students = copy.deepcopy(mock_store.STUDENTS)
        self._orig_dues = copy.deepcopy(mock_store.FEE_DUES)
        self._orig_payments = copy.deepcopy(mock_store.PAYMENTS)
        self._orig_allocs = copy.deepcopy(mock_store.PAYMENT_ALLOCATIONS)
        self._orig_audits = copy.deepcopy(mock_store.AUDIT_LOGS)

        self.teacher_a_headers = {
            "Authorization": f"Bearer {_make_token(TEACHER_A_ID, 'meera.iyer@apexscholars.in')}"
        }
        self.teacher_b_headers = {
            "Authorization": f"Bearer {_make_token(TEACHER_B_ID, 'rajesh.sharma@apexscholars.in')}"
        }

    def tearDown(self) -> None:
        mock_store.TEACHER_PROFILES.clear()
        mock_store.TEACHER_PROFILES.update(self._orig_profiles)
        mock_store.BATCHES.clear()
        mock_store.BATCHES.update(self._orig_batches)
        mock_store.STUDENTS[:] = self._orig_students
        mock_store.FEE_DUES[:] = self._orig_dues
        mock_store.PAYMENTS[:] = self._orig_payments
        mock_store.PAYMENT_ALLOCATIONS[:] = self._orig_allocs
        mock_store.AUDIT_LOGS[:] = self._orig_audits

    def test_unauthenticated_blocked_on_all_protected_routes(self) -> None:
        protected = [
            ("GET", "/api/auth/me"),
            ("PATCH", "/api/auth/me"),
            ("GET", "/api/batches"),
            ("POST", "/api/batches"),
            ("GET", "/api/students"),
            ("POST", "/api/students"),
            ("GET", "/api/payments"),
            ("POST", "/api/analyze-screenshot"),
            ("POST", "/api/payments/confirm"),
            ("GET", "/api/reports/monthly"),
            ("GET", "/api/reports/pending"),
        ]
        for method, path in protected:
            res = self.client.request(method, path)
            self.assertEqual(res.status_code, 401, f"{method} {path} should return 401")

    def test_otp_new_user_auto_provisions_isolated_teacher_profile_and_ignores_spoofed_role(self) -> None:
        spoofed_token = _make_token(
            sub=NEW_OTP_TEACHER_ID,
            email="fresh.teacher@example.com",
            user_metadata={"role": "admin", "owner_id": TEACHER_A_ID},
        )
        headers = {"Authorization": f"Bearer {spoofed_token}"}

        me = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        profile = me.json()
        self.assertEqual(profile["id"], NEW_OTP_TEACHER_ID)
        self.assertEqual(profile["role"], "teacher")
        self.assertTrue(profile["is_active"])
        self.assertIn(NEW_OTP_TEACHER_ID, mock_store.TEACHER_PROFILES)

        # Fresh teacher starts with completely isolated empty workspace (never sees Teacher A's data)
        self.assertEqual(self.client.get("/api/batches", headers=headers).json()["total"], 0)
        self.assertEqual(self.client.get("/api/students", headers=headers).json()["total"], 0)
        self.assertEqual(self.client.get("/api/payments", headers=headers).json()["total"], 0)

    def test_teacher_a_and_teacher_b_full_cross_tenant_isolation(self) -> None:
        # Teacher B creates their own batch and student using the SAME student_id code 'ASA-11-001'
        # (validating per-teacher unique student codes)
        batch_b_res = self.client.post(
            "/api/batches",
            headers=self.teacher_b_headers,
            json={
                "code": "BATCH-B11",
                "name": "Teacher B Morning Batch",
                "class_level": "11th",
                "days_of_classes": ["Monday", "Wednesday"],
                "start_time": "08:00",
                "end_time": "10:00",
                "monthly_fee": 3500,
            },
        )
        self.assertEqual(batch_b_res.status_code, 201)
        batch_b_id = batch_b_res.json()["id"]

        stu_b_res = self.client.post(
            "/api/students",
            headers=self.teacher_b_headers,
            json={
                "student_id": "ASA-11-001",  # Same code as Teacher A's stu-101 -> allowed!
                "full_name": "Priya Nair",
                "class_level": "11th",
                "batch_id": batch_b_id,
                "class_days": "Monday, Wednesday",
                "parent_name": "Ramesh Nair",
                "parent_phone": "9811098110",
                "monthly_fee": 3500,
                "joining_date": "2026-11-01",
                "status": "active",
            },
        )
        self.assertEqual(stu_b_res.status_code, 201)
        stu_b_id = stu_b_res.json()["id"]

        # Teacher B uploads screenshot & records payment (same UTR allowed in separate teacher scope,
        # but duplicate within Teacher B's own scope is strictly rejected)
        up_b = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_b_headers,
            files={"file": ("priya.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
        )
        self.assertEqual(up_b.status_code, 200)
        b_path = up_b.json()["screenshot_path"]
        self.assertTrue(b_path.startswith(f"{TEACHER_B_ID}/"))
        # Teacher B's screenshot analysis never leaks Teacher A's students
        matched_ids = {m["student_id"] for m in up_b.json()["matching_students"]}
        self.assertNotIn("stu-101", matched_ids)
        self.assertNotIn("stu-103", matched_ids)

        pay_b = self.client.post(
            "/api/payments/confirm",
            headers=self.teacher_b_headers,
            json={
                "student_id": stu_b_id,
                "fee_month": "2026-11",
                "amount": 3500,
                "transaction_id": "UTR-TEACHER-B-101",
                "transaction_date": "2026-11-12",
                "sender_name": "Ramesh Nair",
                "payment_method": "UPI",
                "payment_status": "recorded",
                "screenshot_path": b_path,
            },
        )
        self.assertEqual(pay_b.status_code, 201)
        pay_b_id = pay_b.json()["payment"]["id"]

        # Duplicate UTR in Teacher B's own workspace is strictly rejected (409)
        dup_b = self.client.post(
            "/api/payments/confirm",
            headers=self.teacher_b_headers,
            json={
                "student_id": stu_b_id,
                "fee_month": "2026-12",
                "amount": 3500,
                "transaction_id": "UTR-TEACHER-B-101",
                "transaction_date": "2026-12-12",
                "sender_name": "Ramesh Nair",
                "payment_method": "UPI",
                "payment_status": "recorded",
            },
        )
        self.assertEqual(dup_b.status_code, 409)

        # ---- Cross-teacher access prevention checks (Teacher A <-> Teacher B) ----
        # 1. List endpoints never bleed across teachers
        a_students = {s["id"] for s in self.client.get("/api/students", headers=self.teacher_a_headers).json()["items"]}
        b_students = {s["id"] for s in self.client.get("/api/students", headers=self.teacher_b_headers).json()["items"]}
        self.assertIn("stu-101", a_students)
        self.assertNotIn(stu_b_id, a_students)
        self.assertEqual(b_students, {stu_b_id})

        b_payments = {p["id"] for p in self.client.get("/api/payments", headers=self.teacher_b_headers).json()["items"]}
        self.assertEqual(b_payments, {pay_b_id})

        # 2. Teacher A cannot edit Teacher B's student or batch, nor assign own student to B's batch
        self.assertEqual(
            self.client.patch(
                f"/api/students/{stu_b_id}",
                headers=self.teacher_a_headers,
                json={"monthly_fee": 9999},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/students",
                headers=self.teacher_a_headers,
                json={
                    "student_id": "ASA-11-999",
                    "full_name": "Cross Batch Attempt",
                    "class_level": "11th",
                    "batch_id": batch_b_id,
                    "class_days": "Mon, Wed",
                    "parent_name": "Test Parent",
                    "parent_phone": "9811011223",
                    "monthly_fee": 4500,
                    "joining_date": date(2026, 12, 1).isoformat(),
                },
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f"/api/batches/{batch_b_id}", headers=self.teacher_a_headers).status_code,
            403,
        )

        # 3. Teacher A cannot access Teacher B's student dues, confirm payment for B's student, or reverse B's payment
        self.assertEqual(
            self.client.get(
                f"/api/students/{stu_b_id}/fee-obligations",
                headers=self.teacher_a_headers,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/payments/confirm",
                headers=self.teacher_a_headers,
                json={
                    "student_id": stu_b_id,
                    "fee_month": "2026-12",
                    "amount": 3500,
                    "transaction_id": "CROSS-TENANT-99",
                    "transaction_date": "2026-12-12",
                    "sender_name": "Attacker",
                    "payment_method": "UPI",
                    "payment_status": "recorded",
                },
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                f"/api/payments/{pay_b_id}/reverse",
                headers=self.teacher_a_headers,
                json={"reason": "Unauthorized cross-teacher reversal"},
            ).status_code,
            403,
        )

        # 4. Teacher A cannot view or delete Teacher B's screenshot or attach B's screenshot path
        self.assertEqual(
            self.client.get(
                "/api/screenshots/signed-url",
                headers=self.teacher_a_headers,
                params={"screenshot_path": b_path},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(
                "/api/screenshots",
                headers=self.teacher_a_headers,
                params={"screenshot_path": b_path},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/payments/confirm",
                headers=self.teacher_a_headers,
                json={
                    "student_id": "stu-103",
                    "fee_month": "2026-11",
                    "amount": 4500,
                    "transaction_id": "STOLEN-SCREENSHOT-1",
                    "transaction_date": "2026-12-12",
                    "sender_name": "Neha Verma",
                    "payment_method": "UPI",
                    "payment_status": "needs_verification",
                    "screenshot_path": b_path,
                },
            ).status_code,
            403,
        )

        # 5. Teacher B's reports strictly include only Teacher B's figures
        monthly_b = self.client.get("/api/reports/monthly", headers=self.teacher_b_headers).json()
        self.assertEqual(monthly_b["total_collected"], 3500)
        pending_b = self.client.get("/api/reports/pending", headers=self.teacher_b_headers).json()
        self.assertEqual(pending_b["total_pending_amount"], 3500)

    def test_es256_jwt_falls_back_to_supabase_auth_api(self) -> None:
        from types import SimpleNamespace
        from unittest.mock import MagicMock, patch

        fake_es256_header_token = "eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0In0.sig"
        fake_client = MagicMock()
        fake_client.auth.get_user.return_value = SimpleNamespace(
            user=SimpleNamespace(id=TEACHER_A_ID, email="meera.iyer@apexscholars.in")
        )

        with patch("app.auth.get_supabase_auth_client", return_value=fake_client):
            res = self.client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {fake_es256_header_token}"},
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["id"], TEACHER_A_ID)
        fake_client.auth.get_user.assert_called_once_with(fake_es256_header_token)

    def test_forged_jwt_rejected_even_when_supabase_auth_fallback_available(self) -> None:
        from unittest.mock import MagicMock, patch

        bad_token = jwt.encode(
            {"sub": TEACHER_A_ID, "email": "meera.iyer@apexscholars.in"},
            "wrong-secret-key-not-matching-supabase",
            algorithm="HS256",
        )
        fake_client = MagicMock()
        fake_client.auth.get_user.side_effect = RuntimeError("invalid JWT")

        with patch("app.auth.get_supabase_auth_client", return_value=fake_client):
            res = self.client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {bad_token}"},
            )
        self.assertEqual(res.status_code, 401)
        fake_client.auth.get_user.assert_called_once_with(bad_token)

    def test_expired_hs256_jwt_rejected_without_fallback(self) -> None:
        from unittest.mock import MagicMock, patch

        expired_token = jwt.encode(
            {"sub": TEACHER_A_ID, "email": "meera.iyer@apexscholars.in", "exp": 1},
            os.environ["SUPABASE_JWT_SECRET"],
            algorithm="HS256",
        )
        fake_client = MagicMock()

        with patch("app.auth.get_supabase_auth_client", return_value=fake_client):
            res = self.client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {expired_token}"},
            )
        self.assertEqual(res.status_code, 401)
        fake_client.auth.get_user.assert_not_called()


if __name__ == "__main__":
    unittest.main()
