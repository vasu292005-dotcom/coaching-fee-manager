import base64
import logging
import os
import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import patch
import jwt
from fastapi.testclient import TestClient

os.environ["SUPABASE_JWT_SECRET"] = "test-rbac-secret-key-minimum-32-bytes"

from app.config import Settings, get_settings  # noqa: E402
from app.exceptions import ExternalServiceError  # noqa: E402
from app.main import app  # noqa: E402
from app.schemas_extraction import (  # noqa: E402
    GeminiExtractedPayment,
    GeminiExtractedStudent,
    GeminiExtractionPayload,
)
from app.services import gemini_service, mock_store  # noqa: E402

# Valid synthetic 1x1 transparent PNG image (base64-decoded for test uploads)
SYNTHETIC_PNG_BYTES = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


def _make_admin_headers() -> dict[str, str]:
    token = jwt.encode(
        {
            "sub": "usr-admin-1",
            "email": "owner@apexscholars.in",
            "app_metadata": {
                "role": "admin",
                "is_active": True,
                "coaching_centre_id": mock_store.DEFAULT_COACHING_CENTRE_ID,
            },
        },
        os.environ["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {token}"}


class _FakeModelsApi:
    def __init__(self, parsed=None, text=None, exc: Exception | None = None) -> None:
        self.parsed = parsed
        self.text = text
        self.exc = exc
        self.last_call: dict | None = None

    def generate_content(self, **kwargs):
        self.last_call = kwargs
        if self.exc:
            raise self.exc
        return SimpleNamespace(parsed=self.parsed, text=self.text)


class _FakeGenaiClient:
    def __init__(self, models_api: _FakeModelsApi) -> None:
        self.models = models_api


class GeminiExtractionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        get_settings.cache_clear()
        cls.client = TestClient(app)
        cls.admin_headers = _make_admin_headers()

    def test_gemini_service_extracts_structured_data_without_inventing_missing_fields(self) -> None:
        fake_payload = GeminiExtractionPayload(
            whatsapp_text_summary="Kabir Verma, Class 11th, Batch 11A (Mon, Wed, Fri)",
            receipt_summary="Google Pay Paid ₹4,500 by Neha Verma",
            student=GeminiExtractedStudent(
                student_name="Kabir Verma",
                class_level="11th",
                batch_name="Batch 11A",
                class_days=None,  # Missing/cropped in screenshot -> must remain None + warning
            ),
            payment=GeminiExtractedPayment(
                amount=4500.0,
                transaction_id="634912340987",
                transaction_date=date(2026, 12, 16),
                payment_status_as_shown="Paid",
                sender_name="Neha Verma",
                payment_method="UPI",
            ),
            confidence=0.95,
            warnings=[],
        )
        fake_models = _FakeModelsApi(parsed=fake_payload)
        fake_client = _FakeGenaiClient(fake_models)

        test_settings = Settings(
            app_name="Coaching Fee Manager API",
            app_env="test",
            cors_origins=("http://localhost:5173",),
            use_mock_data=True,
            supabase_url="",
            supabase_anon_key="",
            supabase_service_role_key="",
            supabase_jwt_secret=os.environ["SUPABASE_JWT_SECRET"],
            gemini_api_key="test-fake-gemini-key-never-logged",
            gemini_model="gemini-2.5-flash",
        )

        with self.assertLogs(gemini_service.logger, level=logging.INFO) as captured_logs:
            result = gemini_service.extract_payment_from_screenshot(
                image_bytes=SYNTHETIC_PNG_BYTES,
                mime_type="image/png",
                settings=test_settings,
                client=fake_client,
            )

        # 1. Uses configured model from settings
        self.assertEqual(fake_models.last_call["model"], "gemini-2.5-flash")
        self.assertEqual(fake_models.last_call["config"].response_mime_type, "application/json")
        self.assertEqual(fake_models.last_call["config"].response_schema, GeminiExtractionPayload)

        # 2. Preserves exact values, null for missing, distinguishes student vs sender
        self.assertEqual(result.student.student_name, "Kabir Verma")
        self.assertIsNone(result.student.class_days)
        self.assertEqual(result.payment.sender_name, "Neha Verma")
        self.assertEqual(result.payment.transaction_id, "634912340987")
        self.assertEqual(result.payment.amount, 4500.0)
        self.assertEqual(result.payment.payment_status_as_shown, "Paid")

        # 3. Warnings include missing field + non-settlement warning
        self.assertTrue(any("Class days" in w for w in result.warnings))
        self.assertTrue(any("bank settlement" in w for w in result.warnings))

        # 4. Security: never log API key or image bytes
        joined_logs = "\n".join(captured_logs.output)
        self.assertNotIn("test-fake-gemini-key", joined_logs)
        self.assertNotIn("iVBORw0KGgo", joined_logs)

    def test_gemini_service_rejects_invalid_json_output(self) -> None:
        fake_models = _FakeModelsApi(parsed=None, text='{"student": {"student_name": "Bad"}}')
        fake_client = _FakeGenaiClient(fake_models)
        test_settings = Settings(
            app_name="Coaching Fee Manager API",
            app_env="test",
            cors_origins=("http://localhost:5173",),
            use_mock_data=True,
            supabase_url="",
            supabase_anon_key="",
            supabase_service_role_key="",
            supabase_jwt_secret=os.environ["SUPABASE_JWT_SECRET"],
            gemini_api_key="test-fake-gemini-key",
            gemini_model="gemini-2.5-flash",
        )

        with self.assertRaises(ExternalServiceError):
            gemini_service.extract_payment_from_screenshot(
                image_bytes=SYNTHETIC_PNG_BYTES,
                mime_type="image/png",
                settings=test_settings,
                client=fake_client,
            )

    def test_endpoint_analyzes_synthetic_image_without_saving_payment(self) -> None:
        payments_before = len(mock_store.PAYMENTS)

        gemini_payload = GeminiExtractionPayload(
            whatsapp_text_summary="Kabir Verma · Class 11th · Batch 11A · Mon, Wed, Fri",
            receipt_summary="UPI Paid ₹4,500 by Neha Verma (UTR 634988776655)",
            student=GeminiExtractedStudent(
                student_name="Kabir Verma",
                class_level="11th",
                batch_name="Batch 11A",
                class_days="Monday, Wednesday, Friday",
            ),
            payment=GeminiExtractedPayment(
                amount=4500,
                transaction_id="634988776655",
                transaction_date=date(2026, 12, 16),
                payment_status_as_shown="Paid",
                sender_name="Neha Verma",
                payment_method="UPI",
            ),
            confidence=0.97,
            warnings=[],
        )

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "test-fake-gemini-key", "GEMINI_MODEL": "gemini-2.5-flash"}),
            patch("app.services.gemini_service.extract_payment_from_screenshot", return_value=gemini_payload),
        ):
            get_settings.cache_clear()
            res = self.client.post(
                "/api/analyze-screenshot",
                headers=self.admin_headers,
                files={"file": ("synthetic_whatsapp.png", SYNTHETIC_PNG_BYTES, "image/png")},
            )

        get_settings.cache_clear()
        self.assertEqual(res.status_code, 200, res.text)
        body = res.json()

        self.assertEqual(body["analysis_mode"], "gemini")
        self.assertEqual(body["student_details"]["student_name"], "Kabir Verma")
        self.assertEqual(body["student_details"]["class"], "11th")
        self.assertEqual(body["payment_details"]["amount"], 4500.0)
        self.assertEqual(body["payment_details"]["transaction_id"], "634988776655")
        self.assertEqual(body["payment_details"]["payment_status_as_shown"], "Paid")
        self.assertEqual(body["payment_details"]["payment_status"], "needs_verification")
        self.assertEqual(body["payment_details"]["sender_name"], "Neha Verma")
        self.assertEqual(body["matching_students"][0]["full_name"], "Kabir Verma")

        # Never saves a payment directly from Gemini output
        self.assertEqual(len(mock_store.PAYMENTS), payments_before)


if __name__ == "__main__":
    unittest.main()
