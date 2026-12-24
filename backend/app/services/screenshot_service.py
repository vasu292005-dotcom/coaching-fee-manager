import re
import uuid
from datetime import date
from typing import Optional
from fastapi import UploadFile
from app.auth import AuthenticatedTeacher
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.exceptions import ForbiddenError, ValidationException
from app.schemas import (
    ExtractedPaymentDetails,
    ExtractedStudentDetails,
    ScreenshotAnalysisResponse,
    SignedUrlResponse,
)
from app.services import (
    fee_allocation_service,
    gemini_service,
    mock_store,
    student_matching_service,
)
from app.services.payment_service import has_duplicate_transaction_id

SCREENSHOT_BUCKET = "payment-screenshots"
ALLOWED_CONTENT_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp"}
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB exact limit
SIGNED_URL_TTL_SECONDS = 300

UUID_PATTERN = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)
OBJECT_PATH_PATTERN = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/"
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/"
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$",
    re.IGNORECASE,
)


def _resolve_extension_and_mime(filename: str, content_type: Optional[str]) -> tuple[str, str]:
    lower_name = filename.lower()
    mime = (content_type or "").lower()

    if mime in {"image/jpeg", "image/jpg"} or lower_name.endswith(".jpg") or lower_name.endswith(".jpeg"):
        ext = "jpeg" if lower_name.endswith(".jpeg") else "jpg"
        return ext, "image/jpeg"
    if mime == "image/png" or lower_name.endswith(".png"):
        return "png", "image/png"
    if mime == "image/webp" or lower_name.endswith(".webp"):
        return "webp", "image/webp"
    raise ValidationException("Only JPEG, PNG, and WEBP screenshot images are supported.")


def _normalize_teacher_uuid(teacher_id: str) -> str:
    if UUID_PATTERN.match(teacher_id or ""):
        return teacher_id.lower()
    return str(uuid.uuid5(uuid.NAMESPACE_OID, teacher_id or "teacher"))


def build_screenshot_storage_path(
    teacher_id: str,
    upload_id: Optional[str] = None,
    extension: str = "png",
) -> tuple[str, str]:
    """
    Generate a unique, collision-free, PII-free object path owned by the teacher:
    <teacher_uuid>/<upload_uuid>/<file_uuid>.<ext>
    """
    if not teacher_id:
        raise ForbiddenError("Authenticated teacher ID is required.")
    if not UUID_PATTERN.match(teacher_id):
        raise ForbiddenError("Teacher identifier must be a valid UUID.")

    resolved_upload_id = (
        upload_id if upload_id and UUID_PATTERN.match(upload_id) else str(uuid.uuid4())
    )
    file_uuid = str(uuid.uuid4())
    clean_ext = extension.lower().lstrip(".")
    if clean_ext not in {"jpg", "jpeg", "png", "webp"}:
        raise ValidationException("Unsupported image extension.")

    object_path = f"{teacher_id}/{resolved_upload_id}/{file_uuid}.{clean_ext}"
    return resolved_upload_id, object_path


def _assert_teacher_path_access(screenshot_path: str, current_user: AuthenticatedTeacher) -> None:
    clean_path = screenshot_path.strip()
    if clean_path.lower().startswith(("http://", "https://")):
        raise ValidationException("Store the private object path, not a public URL.")
    if not OBJECT_PATH_PATTERN.match(clean_path):
        raise ValidationException("Invalid screenshot object path format.")

    path_teacher_id = clean_path.split("/", 1)[0]
    if not current_user.id or path_teacher_id.lower() != current_user.id.lower():
        raise ForbiddenError("Cross-teacher access denied: screenshot belongs to another teacher.")


async def analyze_screenshot(
    file: UploadFile,
    current_user: AuthenticatedTeacher,
) -> ScreenshotAnalysisResponse:
    """
    Validate image MIME type & <= 5 MB size, store/track screenshot safely under the
    authenticated teacher's private path, and run Gemini extraction (or deterministic mock).
    Matches extracted student ONLY against `current_user.id`'s own student list.
    """
    if not current_user.id:
        raise ForbiddenError("Authenticated teacher session required.")

    filename = (file.filename or "").strip()
    lower_name = filename.lower()
    has_valid_ext = any(lower_name.endswith(ext) for ext in ALLOWED_EXTENSIONS)
    if file.content_type not in ALLOWED_CONTENT_TYPES and not has_valid_ext:
        raise ValidationException("Only JPEG, PNG, and WEBP screenshot images are supported.")

    ext, mime_type = _resolve_extension_and_mime(filename, file.content_type)
    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise ValidationException("Uploaded screenshot file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise ValidationException("Screenshot exceeds the maximum allowed size of 5 MB.")

    teacher_uuid = _normalize_teacher_uuid(current_user.id)
    upload_id, object_path = build_screenshot_storage_path(
        teacher_id=teacher_uuid,
        extension=ext,
    )

    settings = get_settings()
    supa_client = get_supabase_user_client(current_user.access_token) or get_supabase_client()
    if supa_client is not None and not settings.use_mock_data:
        supa_client.storage.from_(SCREENSHOT_BUCKET).upload(
            path=object_path,
            file=raw_bytes,
            file_options={"content-type": mime_type, "upsert": "false"},
        )
        supa_client.table("uploads").insert(
            {
                "id": upload_id,
                "owner_id": current_user.id,
                "screenshot_path": object_path,
                "processing_status": "pending",
                "uploaded_by": current_user.id,
            }
        ).execute()

    if settings.gemini_configured:
        ai_result = gemini_service.extract_payment_from_screenshot(
            image_bytes=raw_bytes,
            mime_type=mime_type,
            settings=settings,
        )
        txn_id = ai_result.payment.transaction_id
        duplicate = (
            has_duplicate_transaction_id(
                txn_id, owner_id=current_user.id, access_token=current_user.access_token
            )
            if txn_id
            else False
        )

        match_result = student_matching_service.match_student_records(
            student_name=ai_result.student.student_name,
            class_level=ai_result.student.class_level,
            batch_name=ai_result.student.batch_name,
            class_days=ai_result.student.class_days,
            owner_id=current_user.id,
            access_token=current_user.access_token,
        )

        warnings = list(ai_result.warnings) + [
            w for w in match_result.warnings if w not in ai_result.warnings
        ]
        if duplicate:
            warnings.append(f"Duplicate Transaction ID detected: {txn_id}")

        if supa_client is not None and not settings.use_mock_data:
            auto_student_id = (
                match_result.candidates[0].student_id
                if match_result.match_status == "high_confidence" and len(match_result.candidates) == 1
                else None
            )
            supa_client.table("uploads").update(
                {
                    "extracted_data": ai_result.model_dump(mode="json", by_alias=True),
                    "matched_student_id": auto_student_id,
                    "processing_status": "analyzed",
                }
            ).eq("id", upload_id).eq("owner_id", current_user.id).execute()

        suggested_month = (ai_result.payment.transaction_date or date(2026, 12, 16)).strftime("%Y-%m")
        if match_result.candidates:
            pay_dt = ai_result.payment.transaction_date or date(2026, 12, 16)
            obligations = fee_allocation_service.get_student_obligations(
                match_result.candidates[0].student_id,
                up_to_month=max("2026-12", pay_dt.strftime("%Y-%m")),
                reference_payment_date=pay_dt,
                owner_id=current_user.id,
                access_token=current_user.access_token,
            )
            suggested_month = obligations.suggested_fee_month

        return ScreenshotAnalysisResponse(
            upload_id=upload_id,
            screenshot_path=object_path,
            file_name=filename or f"upload.{ext}",
            analysis_mode="gemini",
            confidence=ai_result.confidence,
            match_status=match_result.match_status,
            requires_manual_selection=match_result.requires_manual_selection,
            warnings=warnings,
            duplicate_transaction_id=duplicate,
            whatsapp_text_summary=ai_result.whatsapp_text_summary,
            receipt_summary=ai_result.receipt_summary,
            student_details=ExtractedStudentDetails(
                student_name=ai_result.student.student_name,
                class_level=ai_result.student.class_level,
                batch_name=ai_result.student.batch_name,
                class_days=ai_result.student.class_days,
            ),
            payment_details=ExtractedPaymentDetails(
                amount=ai_result.payment.amount,
                transaction_id=txn_id,
                transaction_date=ai_result.payment.transaction_date,
                payment_status_as_shown=ai_result.payment.payment_status_as_shown,
                payment_status="needs_verification",
                sender_name=ai_result.payment.sender_name,
                payment_method=ai_result.payment.payment_method,
            ),
            matching_students=match_result.candidates,
            suggested_fee_month=suggested_month,
        )

    # Mock fallback when GEMINI_API_KEY is not configured: NEVER look up another teacher's students
    own_students = [
        s
        for s in mock_store.STUDENTS
        if s.get("owner_id") == current_user.id and s.get("status") == "active"
    ]
    matched_stu = next(
        (s for s in own_students if s["full_name"].split()[0].lower() in lower_name),
        own_students[0] if own_students else None,
    )

    mock_utr = "634912340987"
    duplicate = has_duplicate_transaction_id(mock_utr, owner_id=current_user.id)

    if matched_stu:
        batch = mock_store.BATCHES.get(matched_stu["batch_id"], {})
        match_result = student_matching_service.match_student_records(
            student_name=matched_stu["full_name"],
            class_level=matched_stu["class_level"],
            batch_name=batch.get("name", "Batch 11A"),
            class_days=matched_stu["class_days"],
            owner_id=current_user.id,
        )
        obligations = fee_allocation_service.get_student_obligations(
            matched_stu["id"],
            up_to_month="2026-12",
            reference_payment_date=date(2026, 12, 16),
            owner_id=current_user.id,
        )
        suggested_month = obligations.suggested_fee_month
        student_details = ExtractedStudentDetails(
            student_name=matched_stu["full_name"],
            class_level=matched_stu["class_level"],
            batch_name=batch.get("name", "Batch 11A"),
            class_days=matched_stu["class_days"],
        )
        payment_details = ExtractedPaymentDetails(
            amount=matched_stu["monthly_fee"],
            transaction_id=mock_utr,
            transaction_date=date(2026, 12, 16),
            payment_status_as_shown="Paid",
            payment_status="needs_verification",
            sender_name=matched_stu["parent_name"],
            payment_method="UPI",
        )
        wa_summary = f"{matched_stu['full_name']} · Class {matched_stu['class_level']} · {batch.get('name', 'Batch 11A')}"
        rcpt_summary = f"UPI Payment ₹{matched_stu['monthly_fee']} · UTR {mock_utr}"
    else:
        match_result = student_matching_service.match_student_records(
            student_name=None,
            class_level=None,
            batch_name=None,
            class_days=None,
            owner_id=current_user.id,
        )
        suggested_month = "2026-12"
        student_details = ExtractedStudentDetails()
        payment_details = ExtractedPaymentDetails(
            amount=4500,
            transaction_id=mock_utr,
            transaction_date=date(2026, 12, 16),
            payment_status_as_shown="Paid",
            payment_status="needs_verification",
            sender_name=None,
            payment_method="UPI",
        )
        wa_summary = "No registered student found in your account yet"
        rcpt_summary = f"UPI Payment ₹4500 · UTR {mock_utr}"

    warnings = [
        "Mock extraction mode active (GEMINI_API_KEY not configured on backend).",
        "Screenshot status does not confirm bank settlement; verify transaction ID before reconciling.",
        *match_result.warnings,
    ]
    if duplicate:
        warnings.append(f"Duplicate Transaction ID detected: {mock_utr}")

    return ScreenshotAnalysisResponse(
        upload_id=upload_id,
        screenshot_path=object_path,
        file_name=filename or f"upload.{ext}",
        analysis_mode="mock",
        confidence=0.94,
        match_status=match_result.match_status,
        requires_manual_selection=match_result.requires_manual_selection,
        warnings=warnings,
        duplicate_transaction_id=duplicate,
        whatsapp_text_summary=wa_summary,
        receipt_summary=rcpt_summary,
        student_details=student_details,
        payment_details=payment_details,
        matching_students=match_result.candidates,
        suggested_fee_month=suggested_month,
    )


def create_signed_screenshot_url(
    screenshot_path: str,
    current_user: AuthenticatedTeacher,
    expires_in: int = SIGNED_URL_TTL_SECONDS,
) -> SignedUrlResponse:
    """
    Issue a short-lived signed URL strictly for the teacher who owns `screenshot_path`.
    Never exposes public URLs and blocks cross-teacher access.
    """
    _assert_teacher_path_access(screenshot_path, current_user)
    ttl = max(60, min(expires_in, 900))

    settings = get_settings()
    supa_client = get_supabase_user_client(current_user.access_token) or get_supabase_client()
    if supa_client is not None and not settings.use_mock_data:
        res = supa_client.storage.from_(SCREENSHOT_BUCKET).create_signed_url(
            screenshot_path,
            ttl,
        )
        signed = res.get("signedURL") or res.get("signedUrl")
        if not signed:
            raise ValidationException("Could not generate signed URL for screenshot.")
        return SignedUrlResponse(
            bucket=SCREENSHOT_BUCKET,
            screenshot_path=screenshot_path,
            signed_url=signed,
            expires_in_seconds=ttl,
        )

    return SignedUrlResponse(
        bucket=SCREENSHOT_BUCKET,
        screenshot_path=screenshot_path,
        signed_url=f"https://mock-private-storage.local/storage/v1/object/sign/{SCREENSHOT_BUCKET}/{screenshot_path}?token=mock-signed&expires_in={ttl}",
        expires_in_seconds=ttl,
    )


def delete_screenshot_object(
    screenshot_path: str,
    current_user: AuthenticatedTeacher,
) -> dict:
    """Teacher-only deletion of their own private screenshot object."""
    _assert_teacher_path_access(screenshot_path, current_user)

    settings = get_settings()
    supa_client = get_supabase_user_client(current_user.access_token) or get_supabase_client()
    if supa_client is not None and not settings.use_mock_data:
        supa_client.storage.from_(SCREENSHOT_BUCKET).remove([screenshot_path])

    return {"deleted": True, "screenshot_path": screenshot_path}
