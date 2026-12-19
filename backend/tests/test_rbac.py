import os
import unittest
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402


def _make_token(
    sub: str,
    email: str,
    app_metadata: dict | None = None,
    user_metadata: dict | None = None,
) -> str:
    payload = {
        "sub": sub,
        "email": email,
        "app_metadata": app_metadata or {},
        "user_metadata": user_metadata or {},
    }
    return jwt.encode(payload, os.environ["SUPABASE_JWT_SECRET"], algorithm="HS256")


class RbacSecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)

    def test_unauthenticated_blocked_on_all_protected_routes(self) -> None:
        protected = [
            ("GET", "/api/auth/me"),
            ("GET", "/api/students"),
            ("POST", "/api/students"),
            ("GET", "/api/payments"),
            ("POST", "/api/analyze-screenshot"),
            ("POST", "/api/payments/confirm"),
            ("GET", "/api/reports/monthly"),
            ("GET", "/api/reports/pending"),
            ("GET", "/api/admin/teachers"),
            ("POST", "/api/admin/teachers/invite"),
        ]
        for method, path in protected:
            res = self.client.request(method, path)
            self.assertEqual(res.status_code, 401, f"{method} {path} should return 401")

    def test_user_metadata_role_spoofing_cannot_escalate_to_admin(self) -> None:
        spoofed_token = _make_token(
            sub="usr-tch-3",
            email="ananya.d@apexscholars.in",
            app_metadata={"role": "teacher"},
            user_metadata={"role": "admin"},
        )
        headers = {"Authorization": f"Bearer {spoofed_token}"}
        me = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["role"], "teacher")
        self.assertEqual(self.client.get("/api/admin/teachers", headers=headers).status_code, 403)
        self.assertEqual(self.client.get("/api/reports/monthly", headers=headers).status_code, 403)

    def test_admin_full_access_and_teacher_invite_workflow(self) -> None:
        admin_token = _make_token("usr-admin-1", "owner@apexscholars.in", {"role": "admin"})
        headers = {"Authorization": f"Bearer {admin_token}"}

        me = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["role"], "admin")

        # Invite a new teacher (always role='teacher')
        invite_res = self.client.post(
            "/api/admin/teachers/invite",
            headers=headers,
            json={
                "email": "neha.k@apexscholars.in",
                "full_name": "Neha Kulkarni",
                "can_record_payments": False,
                "can_view_payments": False,
            },
        )
        self.assertEqual(invite_res.status_code, 201)
        invited = invite_res.json()
        self.assertEqual(invited["role"], "teacher")
        self.assertFalse(invited["can_record_payments"])

        # Admin authorizes payment recording then deactivates teacher
        patch_res = self.client.patch(
            f"/api/admin/teachers/{invited['id']}",
            headers=headers,
            json={"can_record_payments": True, "is_active": False},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertTrue(patch_res.json()["can_record_payments"])
        self.assertFalse(patch_res.json()["is_active"])

        # Deactivated teacher is blocked with 403
        deactivated_token = _make_token(invited["id"], invited["email"], {"role": "teacher"})
        self.assertEqual(
            self.client.get("/api/students", headers={"Authorization": f"Bearer {deactivated_token}"}).status_code,
            403,
        )

        # Admin accesses reports & creates a student
        self.assertEqual(self.client.get("/api/reports/monthly", headers=headers).status_code, 200)
        self.assertEqual(self.client.get("/api/reports/pending", headers=headers).status_code, 200)
        stu_res = self.client.post(
            "/api/students",
            headers=headers,
            json={
                "student_id": "ASA-11-777",
                "full_name": "RBAC Test Student",
                "class_level": "11th",
                "batch_id": "batch-11a",
                "class_days": "Monday, Wednesday, Friday",
                "parent_name": "Test Guardian",
                "parent_phone": "9811045210",
                "monthly_fee": 4500,
                "joining_date": "2026-12-16",
                "status": "active",
            },
        )
        self.assertEqual(stu_res.status_code, 201)

    def test_restricted_teacher_permissions(self) -> None:
        token = _make_token("usr-tch-3", "ananya.d@apexscholars.in", {"role": "teacher"})
        headers = {"Authorization": f"Bearer {token}"}

        self.assertEqual(self.client.get("/api/students", headers=headers).status_code, 200)
        self.assertEqual(
            self.client.post(
                "/api/analyze-screenshot",
                headers=headers,
                files={"file": ("kabir.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
            ).status_code,
            200,
        )

        # Blocked from payments, reports, student writes, and admin endpoints
        self.assertEqual(self.client.get("/api/payments", headers=headers).status_code, 403)
        self.assertEqual(
            self.client.post(
                "/api/payments/confirm",
                headers=headers,
                json={
                    "student_id": "stu-103",
                    "fee_month": "2026-11",
                    "amount": 4500,
                    "transaction_id": "634900011122",
                    "transaction_date": "2026-12-16",
                    "sender_name": "Neha Verma",
                    "payment_method": "UPI",
                    "payment_status": "needs_verification",
                },
            ).status_code,
            403,
        )
        self.assertEqual(self.client.get("/api/reports/monthly", headers=headers).status_code, 403)
        self.assertEqual(self.client.get("/api/admin/teachers", headers=headers).status_code, 403)

    def test_authorized_teacher_can_view_and_record_payments_only(self) -> None:
        token = _make_token("usr-tch-1", "meera.iyer@apexscholars.in", {"role": "teacher"})
        headers = {"Authorization": f"Bearer {token}"}

        self.assertEqual(self.client.get("/api/students", headers=headers).status_code, 200)
        self.assertEqual(self.client.get("/api/payments", headers=headers).status_code, 200)
        confirm_res = self.client.post(
            "/api/payments/confirm",
            headers=headers,
            json={
                "student_id": "stu-103",
                "fee_month": "2026-11",
                "amount": 4500,
                "transaction_id": "634900099988",
                "transaction_date": "2026-12-16",
                "sender_name": "Neha Verma",
                "payment_method": "UPI",
                "payment_status": "needs_verification",
            },
        )
        self.assertEqual(confirm_res.status_code, 201)

        # Still blocked from admin-only endpoints
        self.assertEqual(self.client.get("/api/reports/monthly", headers=headers).status_code, 403)
        self.assertEqual(self.client.get("/api/admin/teachers", headers=headers).status_code, 403)


if __name__ == "__main__":
    unittest.main()
