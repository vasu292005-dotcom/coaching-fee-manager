import base64
import re
import uuid
from typing import Optional
from fastapi import UploadFile
from app.auth import AuthenticatedTeacher
from app.config import get_settings
from app.database import get_supabase_client, get_supabase_user_client
from app.exceptions import ForbiddenError, ValidationException
from app.services import mock_store

AVATAR_BUCKET = "payment-screenshots"
MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB max for profile pictures
AVATAR_SIGNED_URL_TTL = 3600  # 1 hour signed URL
ALLOWED_AVATAR_MIMES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
ALLOWED_AVATAR_EXTS = {".jpg", ".jpeg", ".png", ".webp"}

UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)
AVATAR_PATH_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar/"
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$",
    re.IGNORECASE,
)


def detect_image_format_from_bytes(raw_bytes: bytes) -> Optional[tuple[str, str]]:
    """
    Verify actual file header magic bytes to reject disguised HTML, SVG, PDF, or executables.
    Returns (extension, mime_type) or None when unrecognized.
    """
    if len(raw_bytes) >= 3 and raw_bytes[:3] == b"\xff\xd8\xff":
        return "jpg", "image/jpeg"
    if len(raw_bytes) >= 8 and raw_bytes[:8] == b"\x89PNG\r\n\x1a\n":
        return "png", "image/png"
    if len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return "webp", "image/webp"
    return None


def build_avatar_storage_path(teacher_id: str, extension: str) -> str:
    """Build a unique, PII-free private Storage path: <teacher_uuid>/avatar/<file_uuid>.<ext>."""
    if not teacher_id or not UUID_RE.match(teacher_id):
        raise ForbiddenError("A valid teacher UUID is required for avatar storage.")
    clean_ext = extension.lower().lstrip(".")
    if clean_ext not in {"jpg", "jpeg", "png", "webp"}:
        raise ValidationException("Only JPEG, PNG, and WEBP profile pictures are supported.")
    return f"{teacher_id.lower()}/avatar/{uuid.uuid4()}.{clean_ext}"


def assert_own_avatar_path(avatar_path: str, teacher_id: str) -> None:
    clean = (avatar_path or "").strip()
    if clean.lower().startswith(("http://", "https://")):
        raise ValidationException("Store the private object path, not a public URL.")
    if not AVATAR_PATH_RE.match(clean):
        raise ValidationException("Invalid avatar storage path format.")
    if not teacher_id or clean.split("/", 1)[0].lower() != teacher_id.lower():
        raise ForbiddenError("Cross-teacher access denied: avatar belongs to another teacher.")


def _get_storage_client(access_token: Optional[str]):
    return get_supabase_user_client(access_token) or get_supabase_client()


def create_avatar_signed_url(
    avatar_path: Optional[str],
    teacher_id: str,
    access_token: Optional[str] = None,
    expires_in: int = AVATAR_SIGNED_URL_TTL,
) -> Optional[str]:
    if not avatar_path:
        return None
    settings = get_settings()
    if settings.use_mock_data:
        profile = mock_store.TEACHER_PROFILES.get(teacher_id) or {}
        if profile.get("avatar_path") == avatar_path:
            return profile.get("avatar_url")
        return None

    assert_own_avatar_path(avatar_path, teacher_id)
    client = _get_storage_client(access_token)
    if client is None:
        return None
    ttl = max(60, min(expires_in, 7200))
    try:
        res = client.storage.from_(AVATAR_BUCKET).create_signed_url(avatar_path, ttl)
        return res.get("signedURL") or res.get("signedUrl")
    except Exception:
        return None


def get_teacher_avatar_info(
    teacher_id: str,
    access_token: Optional[str] = None,
) -> tuple[Optional[str], Optional[str]]:
    """Return (avatar_path, avatar_url) safely; returns (None, None) if column not yet migrated."""
    settings = get_settings()
    if settings.use_mock_data:
        profile = mock_store.TEACHER_PROFILES.get(teacher_id) or {}
        return profile.get("avatar_path"), profile.get("avatar_url")

    client = _get_storage_client(access_token)
    if client is None:
        return None, None
    try:
        res = (
            client.table("profiles")
            .select("avatar_path")
            .eq("id", teacher_id)
            .maybe_single()
            .execute()
        )
        row = getattr(res, "data", None) or {}
        path = row.get("avatar_path")
        if not path:
            return None, None
        signed = create_avatar_signed_url(path, teacher_id, access_token=access_token)
        return path, signed
    except Exception:
        return None, None


async def upload_teacher_avatar(
    file: UploadFile,
    current_teacher: AuthenticatedTeacher,
) -> tuple[str, Optional[str]]:
    """
    Validate image type, magic bytes, and <= 2 MB size; store under
    `<teacher_uuid>/avatar/<file_uuid>.<ext>`; update `profiles.avatar_path`;
    and clean up any previous avatar object to avoid orphaned files.
    """
    teacher_id = current_teacher.id
    if not teacher_id:
        raise ForbiddenError("Authenticated teacher session required.")

    filename = (file.filename or "").strip().lower()
    content_type = (file.content_type or "").lower()
    has_valid_ext = any(filename.endswith(ext) for ext in ALLOWED_AVATAR_EXTS)
    if content_type not in ALLOWED_AVATAR_MIMES and not has_valid_ext:
        raise ValidationException("Only JPEG, PNG, and WEBP profile pictures are supported.")

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise ValidationException("Uploaded profile picture file is empty.")
    if len(raw_bytes) > MAX_AVATAR_BYTES:
        raise ValidationException("Profile picture must be 2 MB or smaller.")

    detected = detect_image_format_from_bytes(raw_bytes)
    if detected is None:
        raise ValidationException(
            "Invalid image file content. Upload a genuine JPEG, PNG, or WEBP image."
        )
    ext, mime_type = detected
    new_path = build_avatar_storage_path(teacher_id, ext)

    settings = get_settings()
    if settings.use_mock_data:
        encoded = base64.b64encode(raw_bytes).decode("ascii")
        data_url = f"data:{mime_type};base64,{encoded}"
        profile = mock_store.TEACHER_PROFILES.setdefault(
            teacher_id,
            {
                "id": teacher_id,
                "email": current_teacher.email or f"{teacher_id}@teacher.local",
                "full_name": current_teacher.name,
                "role": "teacher",
                "is_active": True,
            },
        )
        profile["avatar_path"] = new_path
        profile["avatar_url"] = data_url
        return new_path, data_url

    client = _get_storage_client(current_teacher.access_token)
    if client is None:
        raise ValidationException("Storage service is not configured.")

    old_path, _ = get_teacher_avatar_info(teacher_id, access_token=current_teacher.access_token)

    client.storage.from_(AVATAR_BUCKET).upload(
        path=new_path,
        file=raw_bytes,
        file_options={"content-type": mime_type, "upsert": "false"},
    )

    try:
        client.table("profiles").update({"avatar_path": new_path}).eq("id", teacher_id).execute()
    except Exception:
        try:
            client.storage.from_(AVATAR_BUCKET).remove([new_path])
        except Exception:
            pass
        raise

    if old_path and old_path != new_path and AVATAR_PATH_RE.match(old_path):
        try:
            client.storage.from_(AVATAR_BUCKET).remove([old_path])
        except Exception:
            pass

    signed_url = create_avatar_signed_url(
        new_path,
        teacher_id,
        access_token=current_teacher.access_token,
    )
    return new_path, signed_url


def delete_teacher_avatar(current_teacher: AuthenticatedTeacher) -> None:
    """Remove the authenticated teacher's avatar object and clear `profiles.avatar_path`."""
    teacher_id = current_teacher.id
    if not teacher_id:
        raise ForbiddenError("Authenticated teacher session required.")

    settings = get_settings()
    if settings.use_mock_data:
        profile = mock_store.TEACHER_PROFILES.get(teacher_id)
        if profile:
            profile["avatar_path"] = None
            profile["avatar_url"] = None
        return

    client = _get_storage_client(current_teacher.access_token)
    if client is None:
        return

    old_path, _ = get_teacher_avatar_info(teacher_id, access_token=current_teacher.access_token)
    client.table("profiles").update({"avatar_path": None}).eq("id", teacher_id).execute()
    if old_path and AVATAR_PATH_RE.match(old_path):
        try:
            client.storage.from_(AVATAR_BUCKET).remove([old_path])
        except Exception:
            pass
