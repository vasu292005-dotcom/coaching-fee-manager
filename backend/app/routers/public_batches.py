from collections import defaultdict, deque
import html
import threading
import time
from fastapi import APIRouter, Request, status
from fastapi.responses import Response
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


@router.get("/{token}/invite-card.svg")
async def get_public_batch_invite_card_svg(token: str) -> Response:
    """
    Serve a crisp 1200x630 invite banner SVG displaying who is inviting the student
    and the prominent batch code for the group.
    """
    info = batch_service.get_public_batch_by_token(token)
    centre = html.escape(info.centre_name or "Your Teacher")
    batch_name = html.escape(info.batch_name or "Coaching Batch")
    batch_code = html.escape(info.batch_code or "BATCH")
    class_level = html.escape(info.class_level or "")
    days = html.escape(", ".join(info.days_of_classes or []) or "Schedule TBD")
    time_text = html.escape(f"{info.start_time} - {info.end_time}")
    fee_suffix = {
        "monthly": "/mo",
        "quarterly": "/qtr",
        "half_yearly": "/6 mo",
        "annual": "/yr",
    }.get(info.fee_pattern, "/mo")
    fee_text = html.escape(f"Rs {info.monthly_fee:,}{fee_suffix}")

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="55%" stop-color="#111214"/>
      <stop offset="100%" stop-color="#064e3b"/>
    </linearGradient>
    <linearGradient id="badge" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#059669"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1080" cy="110" r="220" fill="#10b981" opacity="0.08"/>
  <circle cx="140" cy="540" r="260" fill="#34d399" opacity="0.06"/>
  <rect x="64" y="60" width="1072" height="510" rx="32" fill="#ffffff" fill-opacity="0.04" stroke="#ffffff" stroke-opacity="0.14" stroke-width="2"/>
  <rect x="108" y="106" width="380" height="44" rx="22" fill="#10b981" fill-opacity="0.18" stroke="#34d399" stroke-opacity="0.5"/>
  <text x="134" y="135" fill="#6ee7b7" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600">OFFICIAL BATCH INVITATION</text>
  <text x="108" y="206" fill="#d6d3d1" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="28" font-weight="500">{centre} is inviting you to join</text>
  <text x="108" y="282" fill="#ffffff" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="58" font-weight="800">{batch_name}</text>
  <rect x="108" y="324" width="430" height="106" rx="20" fill="#ffffff"/>
  <text x="136" y="362" fill="#57534e" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="16" font-weight="700" letter-spacing="2">BATCH CODE</text>
  <text x="136" y="410" fill="#111214" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="40" font-weight="800">{batch_code}</text>
  <rect x="568" y="324" width="524" height="106" rx="20" fill="#ffffff" fill-opacity="0.08" stroke="#ffffff" stroke-opacity="0.18"/>
  <text x="598" y="364" fill="#a8a29e" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18" font-weight="600">Class {class_level}  &#183;  {fee_text}</text>
  <text x="598" y="404" fill="#f5f5f4" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22" font-weight="600">{days}  &#183;  {time_text}</text>
  <rect x="108" y="476" width="500" height="52" rx="14" fill="url(#badge)"/>
  <text x="138" y="510" fill="#ffffff" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22" font-weight="700">Tap link to fill your details &#8212; no login required</text>
</svg>"""
    return Response(
        content=svg,
        media_type="image/svg+xml",
        headers={"Cache-Control": "public, max-age=300"},
    )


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
