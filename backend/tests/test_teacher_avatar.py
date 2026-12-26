import copy
import os
import unittest
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"
os.environ["USE_MOCK_DATA"] = "true"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.services import avatar_service, mock_store  # noqa: E402

TEACHER_A_ID = mock_store.MOCK_TEACHER_A_ID
TEACHER_B_ID = mock_store.MOCK_TEACHER_B_ID

# Minimal valid 1x1 PNG binary
TINY_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\x0bIDATx\x9cc`\x00\x02"
    b"\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _headers(sub: str, email: str) -> dict:
    token = jwt.encode(
        {"sub": sub, "email": email},
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


class TeacherAvatarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)

    def setUp(self) -> None:
        self._orig_profiles = copy.deepcopy(mock_store.TEACHER_PROFILES)
        self.headers_a = _headers(TEACHER_A_ID, "meera.iyer@apexscholars.in")
        self.headers_b = _headers(TEACHER_B_ID, "rajesh.sharma@apexscholars.in")

    def tearDown(self) -> None:
        mock_store.TEACHER_PROFILES.clear()
        mock_store.TEACHER_PROFILES.update(self._orig_profiles)

    def test_unauthenticated_avatar_endpoints_blocked(self) -> None:
        self.assertEqual(
            self.client.post("/api/auth/me/avatar", files={"file": ("a.png", TINY_PNG, "image/png")}).status_code,
            401,
        )
        self.assertEqual(self.client.delete("/api/auth/me/avatar").status_code, 401)
        self.assertEqual(self.client.get("/api/auth/me/avatar/signed-url").status_code, 401)

    def test_upload_replace_and_delete_own_avatar_isolated_per_teacher(self) -> None:
        # Teacher A uploads avatar
        up_a = self.client.post(
            "/api/auth/me/avatar",
            headers=self.headers_a,
            files={"file": ("portrait.png", TINY_PNG, "image/png")},
        )
        self.assertEqual(up_a.status_code, 200)
        body_a = up_a.json()
        self.assertTrue(body_a["avatar_path"].startswith(f"{TEACHER_A_ID}/avatar/"))
        self.assertTrue(body_a["avatar_url"].startswith("data:image/png;base64,"))
        first_path = body_a["avatar_path"]

        # Teacher B does NOT see Teacher A's avatar
        me_b = self.client.get("/api/auth/me", headers=self.headers_b).json()
        self.assertIsNone(me_b["avatar_path"])
        self.assertIsNone(me_b["avatar_url"])

        # Teacher A replaces avatar with a new unique path
        up_a2 = self.client.post(
            "/api/auth/me/avatar",
            headers=self.headers_a,
            files={"file": ("new.png", TINY_PNG, "image/png")},
        )
        self.assertEqual(up_a2.status_code, 200)
        self.assertNotEqual(up_a2.json()["avatar_path"], first_path)

        # Signed URL endpoint returns Teacher A's avatar
        signed = self.client.get("/api/auth/me/avatar/signed-url", headers=self.headers_a)
        self.assertEqual(signed.status_code, 200)
        self.assertEqual(signed.json()["avatar_path"], up_a2.json()["avatar_path"])

        # Teacher A removes avatar and returns to default
        removed = self.client.delete("/api/auth/me/avatar", headers=self.headers_a)
        self.assertEqual(removed.status_code, 200)
        self.assertIsNone(removed.json()["avatar_path"])
        self.assertIsNone(removed.json()["avatar_url"])

    def test_rejects_disguised_svg_and_oversized_avatar(self) -> None:
        # Disguised SVG/script renamed to .png fails magic-byte check
        fake_svg = self.client.post(
            "/api/auth/me/avatar",
            headers=self.headers_a,
            files={"file": ("evil.png", b"<svg onload=alert(1)></svg>", "image/png")},
        )
        self.assertEqual(fake_svg.status_code, 422)

        # Unsupported extension/mime
        bad_mime = self.client.post(
            "/api/auth/me/avatar",
            headers=self.headers_a,
            files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
        )
        self.assertEqual(bad_mime.status_code, 422)

        # Oversized (> 2 MB) rejected
        too_big = TINY_PNG + b"0" * (avatar_service.MAX_AVATAR_BYTES + 1)
        big_res = self.client.post(
            "/api/auth/me/avatar",
            headers=self.headers_a,
            files={"file": ("big.png", too_big, "image/png")},
        )
        self.assertEqual(big_res.status_code, 422)

    def test_cross_teacher_avatar_path_validation_blocked(self) -> None:
        path_a = avatar_service.build_avatar_storage_path(TEACHER_A_ID, "png")
        with self.assertRaises(Exception):
            avatar_service.assert_own_avatar_path(path_a, TEACHER_B_ID)
        with self.assertRaises(Exception):
            avatar_service.assert_own_avatar_path("https://evil.example/a.png", TEACHER_A_ID)


if __name__ == "__main__":
    unittest.main()
