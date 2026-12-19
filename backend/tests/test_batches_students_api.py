import copy
import os
import unittest
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.services import mock_store  # noqa: E402


def _make_headers(sub: str, email: str, role: str) -> dict[str, str]:
    token = jwt.encode(
        {"sub": sub, "email": email, "app_metadata": {"role": role}, "user_metadata": {}},
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


class BatchesAndStudentUpdateApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)

    def setUp(self) -> None:
        self._orig_batches = copy.deepcopy(mock_store.BATCHES)
        self._orig_students = copy.deepcopy(mock_store.STUDENTS)
        self.admin_headers = _make_headers("usr-admin-1", "owner@apexscholars.in", "admin")
        self.teacher_headers = _make_headers("usr-tch-1", "meera.iyer@apexscholars.in", "teacher")

    def tearDown(self) -> None:
        mock_store.BATCHES.clear()
        mock_store.BATCHES.update(self._orig_batches)
        mock_store.STUDENTS[:] = self._orig_students

    def test_batch_crud_and_assigned_student_delete_protection(self) -> None:
        # Unauthenticated blocked (401)
        self.assertEqual(self.client.get("/api/batches").status_code, 401)

        # Authenticated teacher can list batches, cannot create/delete (403)
        list_res = self.client.get("/api/batches", headers=self.teacher_headers)
        self.assertEqual(list_res.status_code, 200)
        self.assertGreaterEqual(list_res.json()["total"], 4)

        forbidden_res = self.client.post(
            "/api/batches",
            headers=self.teacher_headers,
            json={
                "name": "Batch 11C",
                "class_level": "11th",
                "monthly_fee": 4500,
                "days_of_classes": ["Monday", "Wednesday"],
            },
        )
        self.assertEqual(forbidden_res.status_code, 403)

        # Cannot delete batch that has assigned students
        del_busy = self.client.delete("/api/batches/batch-11a", headers=self.admin_headers)
        self.assertEqual(del_busy.status_code, 409)

        # Admin creates empty batch, updates it, then deletes it cleanly
        create_res = self.client.post(
            "/api/batches",
            headers=self.admin_headers,
            json={
                "code": "BATCH-12C",
                "name": "Batch 12C",
                "class_level": "12th",
                "days_of_classes": ["Monday", "Friday"],
                "start_time": "17:00",
                "end_time": "19:00",
                "monthly_fee": 5200,
            },
        )
        self.assertEqual(create_res.status_code, 201)
        batch_id = create_res.json()["id"]

        patch_res = self.client.patch(
            f"/api/batches/{batch_id}",
            headers=self.admin_headers,
            json={"monthly_fee": 5400, "room": "Room C (301)"},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["monthly_fee"], 5400)

        del_ok = self.client.delete(f"/api/batches/{batch_id}", headers=self.admin_headers)
        self.assertEqual(del_ok.status_code, 200)
        self.assertTrue(del_ok.json()["deleted"])

    def test_student_patch_endpoint_updates_fields_and_batch(self) -> None:
        patch_res = self.client.patch(
            "/api/students/stu-103",
            headers=self.admin_headers,
            json={"batch_id": "batch-11b", "class_days": "Tuesday, Thursday, Saturday"},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["batch_id"], "batch-11b")
        self.assertEqual(patch_res.json()["batch_name"], "Batch 11B")


if __name__ == "__main__":
    unittest.main()
