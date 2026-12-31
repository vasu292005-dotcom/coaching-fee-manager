import copy
import os
import unittest
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"
os.environ["USE_MOCK_DATA"] = "true"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.services import mock_store  # noqa: E402


def _make_jwt(user_id: str, email: str) -> str:
    return jwt.encode(
        {
            "sub": user_id,
            "email": email,
            "aud": "authenticated",
            "role": "authenticated",
        },
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )


class BatchInvitesTests(unittest.TestCase):
    def setUp(self) -> None:
        get_settings.cache_clear()
        self._orig_batches = copy.deepcopy(mock_store.BATCHES)
        self._orig_students = copy.deepcopy(mock_store.STUDENTS)
        self._orig_audits = copy.deepcopy(mock_store.AUDIT_LOGS)
        self.client = TestClient(app)
        self.teacher_a_headers = {
            "Authorization": f"Bearer {_make_jwt(mock_store.MOCK_TEACHER_A_ID, 'meera@example.com')}"
        }
        self.teacher_b_headers = {
            "Authorization": f"Bearer {_make_jwt(mock_store.MOCK_TEACHER_B_ID, 'rajesh@example.com')}"
        }

    def tearDown(self) -> None:
        mock_store.BATCHES.clear()
        mock_store.BATCHES.update(self._orig_batches)
        mock_store.STUDENTS[:] = self._orig_students
        mock_store.AUDIT_LOGS[:] = self._orig_audits
        get_settings.cache_clear()

    def test_batch_invite_lifecycle_and_student_only_registration(self) -> None:
        create_res = self.client.post(
            "/api/batches",
            headers=self.teacher_a_headers,
            json={
                "name": "Morning Physics",
                "class_level": "10th",
                "stream": "Science",
                "days_of_classes": ["Monday", "Wednesday"],
                "start_time": "08:00",
                "end_time": "09:30",
                "monthly_fee": 2500,
                "fee_pattern": "monthly",
                "capacity": 1,
                "room": "Room 1",
            },
        )
        self.assertEqual(create_res.status_code, 201, create_res.text)
        batch = create_res.json()
        batch_id = batch["id"]
        token = batch["invite_token"]
        self.assertTrue(token)
        self.assertTrue(batch["invite_enabled"])

        # Teacher B cannot inspect, pause, or regenerate Teacher A's invite
        self.assertEqual(
            self.client.get(f"/api/batches/{batch_id}/invite", headers=self.teacher_b_headers).status_code,
            403,
        )
        self.assertEqual(
            self.client.patch(
                f"/api/batches/{batch_id}/invite",
                headers=self.teacher_b_headers,
                json={"invite_enabled": False},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                f"/api/batches/{batch_id}/invite/regenerate",
                headers=self.teacher_b_headers,
            ).status_code,
            403,
        )

        # Public preview works without auth and leaks NO teacher email, owner_id, or student list
        preview_res = self.client.get(f"/api/public/batches/{token}")
        self.assertEqual(preview_res.status_code, 200, preview_res.text)
        preview = preview_res.json()
        self.assertEqual(preview["batch_name"], "Morning Physics")
        self.assertTrue(preview["batch_code"])
        self.assertEqual(preview["monthly_fee"], 2500)
        self.assertEqual(preview["seats_remaining"], 1)
        self.assertNotIn("owner_id", preview)
        self.assertNotIn("email", preview)
        self.assertNotIn("students", preview)

        # Invite link uses root query param (/?join=...) to guarantee HTTP 200 on Vercel
        inv_res = self.client.get(f"/api/batches/{batch_id}/invite", headers=self.teacher_a_headers)
        self.assertEqual(inv_res.status_code, 200)
        self.assertEqual(inv_res.json()["invite_path"], f"/?join={token}")
        self.assertTrue(inv_res.json()["batch_code"])

        # Invite banner SVG includes invitation text and batch code
        svg_res = self.client.get(f"/api/public/batches/{token}/invite-card.svg")
        self.assertEqual(svg_res.status_code, 200)
        self.assertIn("image/svg+xml", svg_res.headers.get("content-type", ""))
        self.assertIn(preview["batch_code"], svg_res.text)
        self.assertIn("is inviting you to join", svg_res.text)

        # Missing guardian consent is rejected cleanly (422)
        bad_consent = self.client.post(
            f"/api/public/batches/{token}/register",
            json={
                "full_name": "Kiran Verma",
                "parent_name": "Anil Verma",
                "parent_phone": "9876543210",
                "guardian_consent": False,
            },
        )
        self.assertEqual(bad_consent.status_code, 422)

        # Valid student registration with custom fee_pattern adds student strictly to Teacher A's batch
        reg_res = self.client.post(
            f"/api/public/batches/{token}/register",
            json={
                "full_name": "Kiran Verma",
                "class_level": "10th",
                "parent_name": "Anil Verma",
                "parent_phone": "9876543210",
                "fee_pattern": "quarterly",
                "guardian_consent": True,
                "owner_id": mock_store.MOCK_TEACHER_B_ID,  # Must be ignored server-side
                "monthly_fee": 1,  # Must be ignored server-side
            },
        )
        self.assertEqual(reg_res.status_code, 201, reg_res.text)
        created = reg_res.json()
        self.assertEqual(created["batch_name"], "Morning Physics")
        self.assertEqual(created["monthly_fee"], 2500)
        self.assertEqual(created["fee_pattern"], "quarterly")
        self.assertTrue(created["student_code"].startswith("JOIN-10-"))

        # Verify ownership and isolation: Teacher A sees Kiran, Teacher B does NOT
        a_students = self.client.get("/api/students", headers=self.teacher_a_headers).json()["items"]
        b_students = self.client.get("/api/students", headers=self.teacher_b_headers).json()["items"]
        self.assertTrue(any(s["full_name"] == "Kiran Verma" and s["batch_id"] == batch_id for s in a_students))
        self.assertFalse(any(s["full_name"] == "Kiran Verma" for s in b_students))

        # Batch is now full (capacity 1), second registration is blocked (409)
        full_res = self.client.post(
            f"/api/public/batches/{token}/register",
            json={
                "full_name": "Another Student",
                "parent_name": "Guardian Two",
                "parent_phone": "9876543211",
                "guardian_consent": True,
            },
        )
        self.assertEqual(full_res.status_code, 409)

        # Regenerating token immediately invalidates the old link
        regen_res = self.client.post(
            f"/api/batches/{batch_id}/invite/regenerate",
            headers=self.teacher_a_headers,
        )
        self.assertEqual(regen_res.status_code, 200)
        new_token = regen_res.json()["invite_token"]
        self.assertNotEqual(new_token, token)
        self.assertEqual(self.client.get(f"/api/public/batches/{token}").status_code, 404)
        self.assertEqual(self.client.get(f"/api/public/batches/{new_token}").status_code, 200)

        # Pausing the invite disables the public link immediately
        pause_res = self.client.patch(
            f"/api/batches/{batch_id}/invite",
            headers=self.teacher_a_headers,
            json={"invite_enabled": False},
        )
        self.assertEqual(pause_res.status_code, 200)
        self.assertEqual(self.client.get(f"/api/public/batches/{new_token}").status_code, 404)
