import os
import unittest
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import get_settings  # noqa: E402
from app.database import close_connection_pools, get_pool_stats  # noqa: E402
from app.main import app  # noqa: E402
from app.services.error_tracking import capture_exception, get_error_summary  # noqa: E402


class HealthPoolAndOpsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)

    def tearDown(self) -> None:
        close_connection_pools()
        get_settings.cache_clear()

    def test_health_live_ready_and_feature_flags_endpoints(self) -> None:
        res_health = self.client.get("/api/health")
        self.assertEqual(res_health.status_code, 200)
        body = res_health.json()
        self.assertEqual(body["status"], "ok")
        self.assertIn("pool", body)
        self.assertIn("feature_flags", body)
        self.assertIn("X-Request-ID", res_health.headers)

        res_live = self.client.get("/api/health/live")
        self.assertEqual(res_live.status_code, 200)
        self.assertEqual(res_live.json()["status"], "alive")

        res_ready = self.client.get("/api/health/ready")
        self.assertEqual(res_ready.status_code, 200)
        ready = res_ready.json()
        self.assertEqual(ready["status"], "ready")
        self.assertIn("pool", ready)
        self.assertIn("error_tracking", ready)

        res_flags = self.client.get("/api/feature-flags")
        self.assertEqual(res_flags.status_code, 200)
        flags = res_flags.json()["flags"]
        self.assertIn("ai_extraction", flags)
        self.assertIn("duplicate_screenshot_guard", flags)
        self.assertIn("error_telemetry", flags)

    def test_pool_stats_and_error_telemetry_capture(self) -> None:
        pool_stats = get_pool_stats()
        self.assertGreaterEqual(pool_stats["max_connections"], 5)
        self.assertGreaterEqual(pool_stats["max_keepalive_connections"], 1)

        event = capture_exception(
            RuntimeError("Synthetic health probe warning"),
            request_id="req-test-01",
            path="/api/test",
            method="GET",
        )
        self.assertEqual(event["error_type"], "RuntimeError")
        summary = get_error_summary()
        self.assertGreaterEqual(summary["captured_count"], 1)

    def test_postgrest_error_mapping_returns_actionable_code(self) -> None:
        from postgrest.exceptions import APIError as PostgrestAPIError
        from app.exceptions import _map_postgrest_error

        http_status, code, message = _map_postgrest_error(
            PostgrestAPIError(
                {"code": "PGRST204", "message": "Could not find the 'fee_pattern' column of 'batches'"}
            )
        )
        self.assertEqual(http_status, 500)
        self.assertEqual(code, "DATABASE_SCHEMA_OUTDATED")
        self.assertIn("fee_pattern", message)

        dup_status, dup_code, _ = _map_postgrest_error(
            PostgrestAPIError({"code": "23505", "message": "duplicate key value"})
        )
        self.assertEqual(dup_status, 409)
        self.assertEqual(dup_code, "CONFLICT")

        rls_status, rls_code, _ = _map_postgrest_error(
            PostgrestAPIError({"code": "42501", "message": "permission denied"})
        )
        self.assertEqual(rls_status, 403)
        self.assertEqual(rls_code, "FORBIDDEN")


if __name__ == "__main__":
    unittest.main()
