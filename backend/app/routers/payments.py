from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from app.auth import (
    AuthenticatedUser,
    get_current_user,
    require_admin,
    require_payment_recorder,
    require_payment_viewer,
)
from app.schemas import (
    ClassLevel,
    PaymentConfirmRequest,
    PaymentConfirmResponse,
    PaymentListResponse,
    PaymentResponse,
    PaymentReverseRequest,
    PaymentStatus,
    ScreenshotAnalysisResponse,
    SignedUrlResponse,
    StudentObligationsResponse,
    SuggestAllocationRequest,
    SuggestAllocationResponse,
)
from app.services import fee_allocation_service, payment_service, screenshot_service

router = APIRouter(prefix="/api", tags=["Payments"])


@router.get("/payments", response_model=PaymentListResponse)
async def get_payments(
    student_id: Optional[str] = Query(default=None),
    class_level: Optional[ClassLevel] = Query(default=None),
    batch_id: Optional[str] = Query(default=None),
    fee_month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    payment_status: Optional[PaymentStatus] = Query(default=None, alias="status"),
    transaction_id: Optional[str] = Query(default=None, max_length=64),
    _current_user: AuthenticatedUser = Depends(require_payment_viewer),
) -> PaymentListResponse:
    return payment_service.list_payments(
        student_id=student_id,
        class_level=class_level,
        batch_id=batch_id,
        fee_month=fee_month,
        status=payment_status,
        transaction_id=transaction_id,
    )


@router.get("/students/{student_id}/fee-obligations", response_model=StudentObligationsResponse)
async def get_student_fee_obligations(
    student_id: str,
    up_to_month: str = Query(default="2026-12", pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    payment_date: Optional[date] = Query(default=None),
    _current_user: AuthenticatedUser = Depends(require_payment_viewer),
) -> StudentObligationsResponse:
    return fee_allocation_service.get_student_obligations(
        student_id=student_id,
        up_to_month=up_to_month,
        reference_payment_date=payment_date,
    )


@router.post("/payments/suggest-allocation", response_model=SuggestAllocationResponse)
async def suggest_payment_allocation(
    payload: SuggestAllocationRequest,
    _current_user: AuthenticatedUser = Depends(require_payment_recorder),
) -> SuggestAllocationResponse:
    return fee_allocation_service.suggest_payment_allocation(payload)


@router.post("/analyze-screenshot", response_model=ScreenshotAnalysisResponse)
async def analyze_screenshot(
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ScreenshotAnalysisResponse:
    return await screenshot_service.analyze_screenshot(file, current_user)


@router.get("/screenshots/signed-url", response_model=SignedUrlResponse)
async def get_screenshot_signed_url(
    screenshot_path: str = Query(..., min_length=10, max_length=300),
    expires_in: int = Query(default=300, ge=60, le=900),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> SignedUrlResponse:
    return screenshot_service.create_signed_screenshot_url(
        screenshot_path=screenshot_path,
        current_user=current_user,
        expires_in=expires_in,
    )


@router.delete("/screenshots")
async def delete_screenshot(
    screenshot_path: str = Query(..., min_length=10, max_length=300),
    admin_user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    return screenshot_service.delete_screenshot_object(
        screenshot_path=screenshot_path,
        admin_user=admin_user,
    )


@router.post(
    "/payments/confirm",
    response_model=PaymentConfirmResponse,
    status_code=status.HTTP_201_CREATED,
)
async def confirm_payment(
    payload: PaymentConfirmRequest,
    current_user: AuthenticatedUser = Depends(require_payment_recorder),
) -> PaymentConfirmResponse:
    return payment_service.confirm_payment(
        payload,
        recorded_by=current_user.name,
        recorded_by_id=current_user.id,
    )


@router.post("/payments/{payment_id}/reverse", response_model=PaymentResponse)
async def reverse_payment(
    payment_id: str,
    payload: PaymentReverseRequest,
    admin_user: AuthenticatedUser = Depends(require_admin),
) -> PaymentResponse:
    return fee_allocation_service.reverse_payment(
        payment_id=payment_id,
        reason=payload.reason,
        actor_name=admin_user.name,
    )
