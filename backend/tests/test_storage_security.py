import os
import re
import unittest
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.services.mock_store import DEFAULT_COACHING_CENTRE_ID  # noqa: E402

OTHER_CENTRE_ID = "22222222-2222-4222-8222-222222222222"
OBJECT_PATH_REGEX = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/"
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/"
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$",
    re.IGNORECASE,
)


def _make_token(
    sub: str,
    email: str,
    role: str = "teacher",
    coaching_centre_id: str | None = DEFAULT_COACHING_CENTRE_ID,
) -> str:
    app_meta: dict = {"role": role, "is_active": True}
    if coaching_centre_id:
        app_meta["coaching_centre_id"] = coaching_centre_id
    return jwt.encode(
        {"sub": sub, "email": email, "app_metadata": app_meta},
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )


class StorageSecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)
        cls.admin_headers = {
            "Authorization": f"Bearer {_make_token('usr-admin-1', 'owner@apexscholars.in', 'admin')}"
        }
        cls.teacher_headers = {
            "Authorization": f"Bearer {_make_token('usr-tch-1', 'meera.iyer@apexscholars.in', 'teacher')}"
        }
        cls.outside_centre_headers = {
            "Authorization": f"Bearer {_make_token('usr-ext-99', 'other@othercentre.in', 'admin', OTHER_CENTRE_ID)}"
        }
        cls.no_centre_headers = {
            "Authorization": f"Bearer {_make_token('usr-ext-00', 'orphan@example.com', 'teacher', None)}"
        }

    def test_unauthenticated_visitor_cannot_upload_or_view_screenshots(self) -> None:
        up = self.client.post(
            "/api/analyze-screenshot",
            files={"file": ("receipt.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
        )
        self.assertEqual(up.status_code, 401)

        view = self.client.get(
            "/api/screenshots/signed-url",
            params={
                "screenshot_path": f"{DEFAULT_COACHING_CENTRE_ID}/33333333-3333-4333-8333-333333333333/44444444-4444-4444-8444-444444444444.png"
            },
        )
        self.assertEqual(view.status_code, 401)

    def test_admin_and_teacher_can_upload_and_share_view_access(self) -> None:
        # 1. Teacher uploads a WEBP screenshot with student name in original filename
        res_teacher_up = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_headers,
            files={"file": ("Aarav_9811423090_receipt.webp", b"RIFFxxxxWEBPfake", "image/webp")},
        )
        self.assertEqual(res_teacher_up.status_code, 200)
        teacher_path = res_teacher_up.json()["screenshot_path"]
        self.assertRegex(teacher_path, OBJECT_PATH_REGEX)
        # Ensure zero PII (student name or phone) appears in generated object path
        self.assertNotIn("aarav", teacher_path.lower())
        self.assertNotIn("9811423090", teacher_path)

        # 2. Admin can upload JPEG and also generate a signed URL for the teacher's upload
        res_admin_up = self.client.post(
            "/api/analyze-screenshot",
            headers=self.admin_headers,
            files={"file": ("receipt.jpg", b"\xff\xd8\xff\xe0fakejpeg", "image/jpeg")},
        )
        self.assertEqual(res_admin_up.status_code, 200)
        admin_path = res_admin_up.json()["screenshot_path"]

        # Distinct uploads never overwrite each other
        self.assertNotEqual(teacher_path, admin_path)

        # Admin views teacher's screenshot via short-lived signed URL
        res_admin_view = self.client.get(
            "/api/screenshots/signed-url",
            headers=self.admin_headers,
            params={"screenshot_path": teacher_path},
        )
        self.assertEqual(res_admin_view.status_code, 200)
        self.assertEqual(res_admin_view.json()["bucket"], "payment-screenshots")
        self.assertIn("expires_in_seconds", res_admin_view.json())

        # Teacher views admin's screenshot via short-lived signed URL (shared centre access)
        res_teacher_view = self.client.get(
            "/api/screenshots/signed-url",
            headers=self.teacher_headers,
            params={"screenshot_path": admin_path},
        )
        self.assertEqual(res_teacher_view.status_code, 200)

    def test_outside_centre_user_cannot_access_screenshots(self) -> None:
        sample_path = (
            f"{DEFAULT_COACHING_CENTRE_ID}/"
            "33333333-3333-4333-8333-333333333333/"
            "44444444-4444-4444-8444-444444444444.png"
        )
        res_other = self.client.get(
            "/api/screenshots/signed-url",
            headers=self.outside_centre_headers,
            params={"screenshot_path": sample_path},
        )
        self.assertEqual(res_other.status_code, 403)

        res_orphan = self.client.post(
            "/api/analyze-screenshot",
            headers=self.no_centre_headers,
            files={"file": ("receipt.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
        )
        self.assertEqual(res_orphan.status_code, 403)

    def test_reject_unsupported_file_types_and_oversized_files(self) -> None:
        bad_pdf = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_headers,
            files={"file": ("receipt.pdf", b"%PDF-1.4fake", "application/pdf")},
        )
        self.assertEqual(bad_pdf.status_code, 422)

        bad_svg = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_headers,
            files={"file": ("receipt.svg", b"<svg></svg>", "image/svg+xml")},
        )
        self.assertEqual(bad_svg.status_code, 422)

        # > 5 MB file (5 * 1024 * 1024 + 1 bytes)
        oversized = b"a" * (5 * 1024 * 1024 + 1)
        res_big = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_headers,
            files={"file": ("huge.png", oversized, "image/png")},
        )
        self.assertEqual(res_big.status_code, 422)

    def test_teacher_cannot_delete_screenshots_but_admin_can(self) -> None:
        sample_path = (
            f"{DEFAULT_COACHING_CENTRE_ID}/"
            "33333333-3333-4333-8333-333333333333/"
            "44444444-4444-4444-8444-444444444444.png"
        )
        res_teacher_del = self.client.delete(
            "/api/screenshots",
            headers=self.teacher_headers,
            params={"screenshot_path": sample_path},
        )
        self.assertEqual(res_teacher_del.status_code, 403)

        res_admin_del = self.client.delete(
            "/api/screenshots",
            headers=self.admin_headers,
            params={"screenshot_path": sample_path},
        )
        self.assertEqual(res_admin_del.status_code, 200)
        self.assertTrue(res_admin_del.json()["deleted"])

    def test_reject_public_url_instead_of_object_path(self) -> None:
        res = self.client.get(
            "/api/screenshots/signed-url",
            headers=self.admin_headers,
            params={
                "screenshot_path": "https://example.supabase.co/storage/v1/object/public/payment-screenshots/test.png"
            },
        )
        self.assertEqual(res.status_code, 422)


if __name__ == "__main__":
    unittest.main()
