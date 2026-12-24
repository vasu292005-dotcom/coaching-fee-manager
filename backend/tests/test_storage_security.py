import os
import re
import unittest
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.services.mock_store import MOCK_TEACHER_A_ID, MOCK_TEACHER_B_ID  # noqa: E402

OBJECT_PATH_REGEX = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/"
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/"
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$",
    re.IGNORECASE,
)


def _make_token(sub: str, email: str) -> str:
    return jwt.encode(
        {"sub": sub, "email": email},
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )


class StorageSecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)
        cls.teacher_a_headers = {
            "Authorization": f"Bearer {_make_token(MOCK_TEACHER_A_ID, 'meera.iyer@apexscholars.in')}"
        }
        cls.teacher_b_headers = {
            "Authorization": f"Bearer {_make_token(MOCK_TEACHER_B_ID, 'rajesh.sharma@apexscholars.in')}"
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
                "screenshot_path": f"{MOCK_TEACHER_A_ID}/33333333-3333-4333-8333-333333333333/44444444-4444-4444-8444-444444444444.png"
            },
        )
        self.assertEqual(view.status_code, 401)

    def test_teacher_can_upload_view_and_delete_only_own_screenshots(self) -> None:
        # Teacher A uploads a WEBP screenshot with student PII in filename; generated path contains zero PII
        res_up1 = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_a_headers,
            files={"file": ("Aarav_9811423090_receipt.webp", b"RIFFxxxxWEBPfake", "image/webp")},
        )
        self.assertEqual(res_up1.status_code, 200)
        path_a1 = res_up1.json()["screenshot_path"]
        self.assertRegex(path_a1, OBJECT_PATH_REGEX)
        self.assertTrue(path_a1.startswith(f"{MOCK_TEACHER_A_ID}/"))
        self.assertNotIn("aarav", path_a1.lower())
        self.assertNotIn("9811423090", path_a1)

        # Second upload produces distinct unique path (no overwrite)
        res_up2 = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_a_headers,
            files={"file": ("receipt.jpg", b"\xff\xd8\xff\xe0fakejpeg", "image/jpeg")},
        )
        self.assertEqual(res_up2.status_code, 200)
        path_a2 = res_up2.json()["screenshot_path"]
        self.assertNotEqual(path_a1, path_a2)

        # Teacher A generates signed URL and deletes own object
        res_view = self.client.get(
            "/api/screenshots/signed-url",
            headers=self.teacher_a_headers,
            params={"screenshot_path": path_a1},
        )
        self.assertEqual(res_view.status_code, 200)
        self.assertEqual(res_view.json()["bucket"], "payment-screenshots")

        # Teacher B cannot read or delete Teacher A's screenshot
        self.assertEqual(
            self.client.get(
                "/api/screenshots/signed-url",
                headers=self.teacher_b_headers,
                params={"screenshot_path": path_a1},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(
                "/api/screenshots",
                headers=self.teacher_b_headers,
                params={"screenshot_path": path_a1},
            ).status_code,
            403,
        )

        # Owning Teacher A can delete own screenshot
        res_del = self.client.delete(
            "/api/screenshots",
            headers=self.teacher_a_headers,
            params={"screenshot_path": path_a1},
        )
        self.assertEqual(res_del.status_code, 200)
        self.assertTrue(res_del.json()["deleted"])

    def test_reject_unsupported_file_types_and_oversized_files(self) -> None:
        bad_pdf = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_a_headers,
            files={"file": ("receipt.pdf", b"%PDF-1.4fake", "application/pdf")},
        )
        self.assertEqual(bad_pdf.status_code, 422)

        bad_svg = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_a_headers,
            files={"file": ("receipt.svg", b"<svg></svg>", "image/svg+xml")},
        )
        self.assertEqual(bad_svg.status_code, 422)

        oversized = b"a" * (5 * 1024 * 1024 + 1)
        res_big = self.client.post(
            "/api/analyze-screenshot",
            headers=self.teacher_a_headers,
            files={"file": ("huge.png", oversized, "image/png")},
        )
        self.assertEqual(res_big.status_code, 422)

    def test_reject_public_url_instead_of_object_path(self) -> None:
        res = self.client.get(
            "/api/screenshots/signed-url",
            headers=self.teacher_a_headers,
            params={
                "screenshot_path": "https://example.supabase.co/storage/v1/object/public/payment-screenshots/test.png"
            },
        )
        self.assertEqual(res.status_code, 422)


if __name__ == "__main__":
    unittest.main()
