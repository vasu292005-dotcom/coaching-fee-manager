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


def _make_headers(sub: str, email: str) -> dict[str, str]:
    token = jwt.encode(
        {"sub": sub, "email": email},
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
        self._orig_dues = copy.deepcopy(mock_store.FEE_DUES)
        self._orig_payments = copy.deepcopy(mock_store.PAYMENTS)
        self._orig_allocs = copy.deepcopy(mock_store.PAYMENT_ALLOCATIONS)
        self.teacher_a_headers = _make_headers(
            mock_store.MOCK_TEACHER_A_ID, "meera.iyer@apexscholars.in"
        )
        self.teacher_b_headers = _make_headers(
            mock_store.MOCK_TEACHER_B_ID, "rajesh.sharma@apexscholars.in"
        )

    def tearDown(self) -> None:
        mock_store.BATCHES.clear()
        mock_store.BATCHES.update(self._orig_batches)
        mock_store.STUDENTS[:] = self._orig_students
        mock_store.FEE_DUES[:] = self._orig_dues
        mock_store.PAYMENTS[:] = self._orig_payments
        mock_store.PAYMENT_ALLOCATIONS[:] = self._orig_allocs

    def test_batch_crud_and_assigned_student_delete_protection(self) -> None:
        # Unauthenticated blocked (401)
        self.assertEqual(self.client.get("/api/batches").status_code, 401)

        # Authenticated teacher A can list own batches
        list_res = self.client.get("/api/batches", headers=self.teacher_a_headers)
        self.assertEqual(list_res.status_code, 200)
        self.assertGreaterEqual(list_res.json()["total"], 4)

        # Cannot delete batch that has assigned students
        del_busy = self.client.delete("/api/batches/batch-11a", headers=self.teacher_a_headers)
        self.assertEqual(del_busy.status_code, 409)

        # Teacher B creates own batch, updates it, then deletes it cleanly (isolated from Teacher A)
        create_res = self.client.post(
            "/api/batches",
            headers=self.teacher_b_headers,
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

        # Teacher A cannot modify or delete Teacher B's batch
        self.assertEqual(
            self.client.patch(
                f"/api/batches/{batch_id}",
                headers=self.teacher_a_headers,
                json={"monthly_fee": 5400},
            ).status_code,
            403,
        )

        patch_res = self.client.patch(
            f"/api/batches/{batch_id}",
            headers=self.teacher_b_headers,
            json={"monthly_fee": 5400, "room": "Room C (301)"},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["monthly_fee"], 5400)

        del_ok = self.client.delete(f"/api/batches/{batch_id}", headers=self.teacher_b_headers)
        self.assertEqual(del_ok.status_code, 200)
        self.assertTrue(del_ok.json()["deleted"])

    def test_student_patch_endpoint_updates_fields_and_batch(self) -> None:
        patch_res = self.client.patch(
            "/api/students/stu-103",
            headers=self.teacher_a_headers,
            json={"batch_id": "batch-11b", "class_days": "Tuesday, Thursday, Saturday"},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["batch_id"], "batch-11b")
        self.assertEqual(patch_res.json()["batch_name"], "Batch 11B")

    def test_multiple_fee_patterns_generate_cycle_specific_obligations(self) -> None:
        batch_res = self.client.post(
            "/api/batches",
            headers=self.teacher_b_headers,
            json={
                "code": "BATCH-QTR",
                "name": "Quarterly Foundation",
                "class_level": "11th",
                "days_of_classes": ["Monday", "Wednesday", "Friday"],
                "start_time": "16:00",
                "end_time": "18:00",
                "monthly_fee": 12000,
                "fee_pattern": "quarterly",
            },
        )
        self.assertEqual(batch_res.status_code, 201)
        self.assertEqual(batch_res.json()["fee_pattern"], "quarterly")
        batch_id = batch_res.json()["id"]

        cases = [
            ("STU-QTR-1", "quarterly", 12000, ["2026-04", "2026-07", "2026-10"]),
            ("STU-HY-1", "half_yearly", 22000, ["2026-04", "2026-10"]),
            ("STU-ANN-1", "annual", 40000, ["2026-04"]),
        ]
        for code, pattern, fee_amt, expected_months in cases:
            stu_res = self.client.post(
                "/api/students",
                headers=self.teacher_b_headers,
                json={
                    "student_id": code,
                    "full_name": f"Student {pattern}",
                    "class_level": "11th",
                    "batch_id": batch_id,
                    "class_days": "Mon, Wed, Fri",
                    "parent_name": "Parent Test",
                    "parent_phone": "9811045210",
                    "monthly_fee": fee_amt,
                    "fee_pattern": pattern,
                    "joining_date": date(2026, 4, 1).isoformat(),
                },
            )
            self.assertEqual(stu_res.status_code, 201)
            stu_data = stu_res.json()
            self.assertEqual(stu_data["fee_pattern"], pattern)
            self.assertEqual(stu_data["pending_fees"], fee_amt * len(expected_months))

            ob_res = self.client.get(
                f"/api/students/{stu_data['id']}/fee-obligations",
                params={"up_to_month": "2026-12"},
                headers=self.teacher_b_headers,
            )
            self.assertEqual(ob_res.status_code, 200)
            self.assertEqual(ob_res.json()["fee_pattern"], pattern)
            self.assertEqual(
                [m["fee_month"] for m in ob_res.json()["all_obligations"]],
                expected_months,
            )


if __name__ == "__main__":
    unittest.main()
