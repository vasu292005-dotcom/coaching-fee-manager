import logging
from typing import Optional
from google import genai
from google.genai import types
from pydantic import ValidationError
from app.config import Settings, get_settings
from app.exceptions import ExternalServiceError
from app.schemas_extraction import GeminiExtractionPayload

# Logger never logs image bytes, base64 payloads, or GEMINI_API_KEY
logger = logging.getLogger(__name__)

EXTRACTION_SYSTEM_INSTRUCTION = """
You are a strict financial document extraction assistant for a Class 11 & 12 coaching institute.
You will receive ONE image containing a WhatsApp conversation and an attached UPI payment receipt.

Follow EVERY rule strictly:
1. Never invent, guess, or autocomplete missing information.
2. Return null for any field that is missing, cropped, blurred, or unreadable.
3. Preserve the exact original transaction_id (UTR / reference number) character-for-character.
4. Extract the exact numeric payment amount (without currency symbols or commas).
5. Distinguish student_name (the student taking coaching) from sender_name (the parent/guardian paying on UPI).
6. Identify and summarize the WhatsApp message text separately from the UPI receipt card text.
7. Do NOT assume that a "Paid" or "Successful" status shown on the screenshot proves bank settlement; record only what is displayed in payment_status_as_shown.
8. Add clear warning strings in `warnings` for every missing, ambiguous, or low-confidence field.
9. Output valid JSON strictly adhering to the provided schema.
""".strip()


def _append_missing_field_warnings(payload: GeminiExtractionPayload) -> GeminiExtractionPayload:
    """
    Validate extracted output and deterministically append warnings for any missing fields
    plus the mandatory non-settlement reminder.
    """
    warnings = list(payload.warnings or [])

    missing_checks = [
        (payload.student.student_name, "Student name is missing or unreadable in the screenshot."),
        (payload.student.class_level, "Class (11th/12th) was not clearly detected."),
        (payload.student.batch_name, "Batch name was not clearly detected."),
        (payload.student.class_days, "Class days were not clearly detected."),
        (payload.payment.amount, "Payment amount is missing or unreadable."),
        (payload.payment.transaction_id, "Transaction ID / UTR is missing or unreadable."),
        (payload.payment.transaction_date, "Transaction date is missing or unreadable."),
        (payload.payment.sender_name, "Sender name is missing or unreadable."),
    ]

    for value, msg in missing_checks:
        if value is None and msg not in warnings:
            warnings.append(msg)

    settlement_notice = (
        "Screenshot status does not confirm bank settlement; verify transaction ID before reconciling."
    )
    if settlement_notice not in warnings:
        warnings.append(settlement_notice)

    return payload.model_copy(update={"warnings": warnings})


def _create_genai_client(api_key: str) -> genai.Client:
    return genai.Client(api_key=api_key)


def extract_payment_from_screenshot(
    image_bytes: bytes,
    mime_type: str,
    settings: Optional[Settings] = None,
    client: Optional[genai.Client] = None,
) -> GeminiExtractionPayload:
    """
    Invoke the configured Gemini model via google-genai SDK to extract structured
    WhatsApp student details and UPI receipt payment details.
    Does NOT save any payment directly.
    """
    cfg = settings or get_settings()
    if not cfg.gemini_api_key and client is None:
        raise ExternalServiceError(
            "Gemini API key is not configured on the backend server.",
            status_code=503,
        )

    genai_client = client or _create_genai_client(cfg.gemini_api_key)

    candidate_models: list[str] = []
    for m in (cfg.gemini_model, "gemini-flash-latest", "gemini-3.8-flash", "gemini-3.5-flash-lite"):
        clean = (m or "").strip()
        if clean and clean not in candidate_models:
            candidate_models.append(clean)

    config = types.GenerateContentConfig(
        system_instruction=EXTRACTION_SYSTEM_INSTRUCTION,
        temperature=0.0,
        response_mime_type="application/json",
        response_schema=GeminiExtractionPayload,
    )
    contents = [
        types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
        "Extract the WhatsApp student details and UPI receipt payment details into the structured JSON schema.",
    ]

    response = None
    last_exc: Optional[Exception] = None
    for idx, model_name in enumerate(candidate_models):
        logger.info(
            "Dispatching screenshot extraction request (model=%s, mime_type=%s, bytes=%d)",
            model_name,
            mime_type,
            len(image_bytes),
        )
        try:
            response = genai_client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            last_exc = None
            break
        except Exception as exc:
            last_exc = exc
            err_status = getattr(exc, "code", None) or getattr(exc, "status_code", None)
            if str(err_status) == "404" and idx + 1 < len(candidate_models):
                logger.warning("Gemini model '%s' returned 404; trying fallback model.", model_name)
                continue
            break

    if response is None:
        exc = last_exc or RuntimeError("Gemini request returned no response.")
        err_type = type(exc).__name__
        err_status = getattr(exc, "code", None) or getattr(exc, "status_code", None)
        logger.warning("Gemini API call failed: %s (status=%s)", err_type, err_status or "-")
        detail_hint = f" ({err_type}" + (f", status {err_status})" if err_status else ")")
        raise ExternalServiceError(
            f"Failed to analyze payment screenshot with Gemini AI{detail_hint}. Verify GEMINI_API_KEY and GEMINI_MODEL on Vercel.",
            status_code=502,
        ) from exc

    raw_parsed = getattr(response, "parsed", None)
    raw_text = getattr(response, "text", None)

    try:
        if isinstance(raw_parsed, GeminiExtractionPayload):
            validated = raw_parsed
        elif isinstance(raw_parsed, dict):
            validated = GeminiExtractionPayload.model_validate(raw_parsed)
        elif raw_text:
            validated = GeminiExtractionPayload.model_validate_json(raw_text)
        else:
            raise ExternalServiceError("Gemini returned an empty extraction response.", status_code=502)
    except ValidationError as exc:
        logger.warning("Gemini extraction failed Pydantic validation (%d errors)", exc.error_count())
        raise ExternalServiceError(
            "Gemini extraction output failed schema validation.",
            status_code=502,
            details=exc.errors(),
        ) from exc

    return _append_missing_field_warnings(validated)
