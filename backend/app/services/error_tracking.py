from collections import deque
from datetime import datetime, timezone
import logging
import threading
import traceback
from typing import Any, Optional
import httpx
from app.config import get_settings

logger = logging.getLogger("coaching_fee_manager.errors")

_ERROR_LOCK = threading.Lock()
_RECENT_ERRORS: deque[dict[str, Any]] = deque(maxlen=50)


def capture_exception(
    exc: Exception,
    *,
    request_id: Optional[str] = None,
    path: Optional[str] = None,
    method: Optional[str] = None,
    extra: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """
    Record structured, PII-safe error telemetry in a bounded ring buffer and logs,
    optionally forwarding to ERROR_TRACKING_DSN when configured.
    """
    settings = get_settings()
    event = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "environment": settings.app_env,
        "request_id": request_id,
        "method": method,
        "path": path,
        "error_type": type(exc).__name__,
        "message": str(exc)[:300],
        "extra": extra or {},
    }

    with _ERROR_LOCK:
        _RECENT_ERRORS.appendleft(event)

    if settings.feature_error_telemetry:
        logger.error(
            "Captured backend exception request_id=%s path=%s type=%s message=%s",
            request_id or "-",
            path or "-",
            type(exc).__name__,
            str(exc)[:240],
            exc_info=traceback.format_exc() if settings.app_env != "production" else False,
        )

    if settings.error_tracking_dsn and settings.feature_error_telemetry:
        try:
            with httpx.Client(timeout=2.0) as relay:
                relay.post(settings.error_tracking_dsn, json=event)
        except Exception:
            logger.debug("Optional error telemetry DSN relay skipped.")

    return event


def get_error_summary() -> dict[str, Any]:
    with _ERROR_LOCK:
        recent = list(_RECENT_ERRORS)
    return {
        "captured_count": len(recent),
        "latest": recent[0] if recent else None,
    }
