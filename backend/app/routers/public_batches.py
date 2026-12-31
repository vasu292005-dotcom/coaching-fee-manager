from collections import defaultdict, deque
import threading
import time
from fastapi import APIRouter, Request, status
from app.exceptions import AppException
from app.schemas import (
    PublicBatchInviteResponse,
    PublicStudentRegisterRequest,
    PublicStudentRegisterResponse,
)
from app.services import batch_service

router = APIRouter(prefix="/api/public/batches", tags=["Public Batch Invite"])

_RATE_LIMIT_LOCK = threading.Lock()
_SUBMISSION_LOG: dict[str, deque[float]] = defaultdict(deque)
_MAX_REGISTRATIONS_PER_MINUTE = 15
_WINDOW_SECONDS = 60.0


def _enforce_rate_limit(request: Request) -> None:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    client_ip = forwarded or (request.client.host if request.client else "unknown")
    now = time.monotonic()
    with _RATE_LIMIT_LOCK:
        bucket = _SUBMISSION_LOG[client_ip]
        while bucket and now - bucket[0] > _WINDOW_SECONDS:
            bucket.popleft()
        if len(bucket) >= _MAX_REGISTRATIONS_PER_MINUTE:
            raise AppException(
                "Too many registration attempts. Please wait a minute and try again.",
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                code="RATE_LIMITED",
            )
        bucket.append(now)


@router.get("/{token}", response_model=PublicBatchInviteResponse)
async def get_public_batch_preview(token: str) -> PublicBatchInviteResponse:
    """
    Public read-only endpoint returning minimal metadata for a shareable batch invite link.
    Students never receive teacher email, student rosters, or access to any other batch.
    """
    return batch_service.get_public_batch_by_token(token)


@router.post(
    "/{token}/register",
    response_model=PublicStudentRegisterResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register_student_from_invite(
    token: str,
    payload: PublicStudentRegisterRequest,
    request: Request,
) -> PublicStudentRegisterResponse:
    """
    Public student self-registration scoped strictly to the single batch owned by `token`.
    Issues no authentication session or access to any teacher route.
    """
    _enforce_rate_limit(request)
    return batch_service.register_student_via_invite(token=token, payload=payload)
