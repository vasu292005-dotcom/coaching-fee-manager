import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient

from app.config import get_settings, parse_cors_origins
from app.main import ALLOWED_CORS_HEADERS, ALLOWED_CORS_METHODS, create_app


class CorsConfigurationTests(unittest.TestCase):
    def tearDown(self) -> None:
        get_settings.cache_clear()

    def test_allows_local_vite_origins_required_methods_and_headers(self) -> None:
        with patch.dict(os.environ, {"APP_ENV": "development"}, clear=False):
            os.environ.pop("CORS_ORIGINS", None)
            get_settings.cache_clear()
            client = TestClient(create_app())

            for origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
                preflight = client.options(
                    "/api/students",
                    headers={
                        "Origin": origin,
                        "Access-Control-Request-Method": "POST",
                        "Access-Control-Request-Headers": "Authorization, Content-Type",
                    },
                )
                self.assertEqual(preflight.status_code, 200)
                self.assertEqual(preflight.headers.get("access-control-allow-origin"), origin)
                self.assertEqual(preflight.headers.get("access-control-allow-credentials"), "true")

                allowed_methods = {
                    m.strip().upper()
                    for m in preflight.headers.get("access-control-allow-methods", "").split(",")
                    if m.strip()
                }
                self.assertEqual(allowed_methods, set(ALLOWED_CORS_METHODS))

                allowed_headers = {
                    h.strip().lower()
                    for h in preflight.headers.get("access-control-allow-headers", "").split(",")
                    if h.strip()
                }
                self.assertTrue({"authorization", "content-type"}.issubset(allowed_headers))

    def test_blocks_unlisted_origins_methods_and_headers(self) -> None:
        with patch.dict(os.environ, {"APP_ENV": "development"}, clear=False):
            os.environ.pop("CORS_ORIGINS", None)
            get_settings.cache_clear()
            client = TestClient(create_app())

            evil_preflight = client.options(
                "/api/health",
                headers={
                    "Origin": "https://untrusted.example.com",
                    "Access-Control-Request-Method": "GET",
                },
            )
            self.assertNotIn("access-control-allow-origin", evil_preflight.headers)

            bad_method = client.options(
                "/api/students",
                headers={
                    "Origin": "http://localhost:5173",
                    "Access-Control-Request-Method": "PUT",
                },
            )
            self.assertEqual(bad_method.status_code, 400)

            bad_header = client.options(
                "/api/students",
                headers={
                    "Origin": "http://localhost:5173",
                    "Access-Control-Request-Method": "GET",
                    "Access-Control-Request-Headers": "X-Unexpected-Header",
                },
            )
            self.assertEqual(bad_header.status_code, 400)

    def test_reads_env_origins_and_rejects_wildcard_in_production(self) -> None:
        self.assertEqual(
            parse_cors_origins("https://app.apexscholars.in/, https://admin.apexscholars.in", "production"),
            ("https://app.apexscholars.in", "https://admin.apexscholars.in"),
        )
        # Production without CORS_ORIGINS does not leak local dev origins
        self.assertEqual(parse_cors_origins(None, "production"), ())

        # Wildcard '*' is strictly disallowed
        with self.assertRaises(ValueError):
            parse_cors_origins("*", "production")
        with self.assertRaises(ValueError):
            parse_cors_origins("https://app.apexscholars.in, *", "production")

        self.assertEqual(ALLOWED_CORS_HEADERS, ["Authorization", "Content-Type"])


if __name__ == "__main__":
    unittest.main()
