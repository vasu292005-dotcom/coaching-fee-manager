from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from app.auth import AuthenticatedTeacher, get_current_teacher
from app.schemas import (
    ClassLevel,
    PaymentConfirmRequest,
    PaymentConfirmResponse,
    PaymentListResponse,
    PaymentResponse,
    PaymentReverseRequest,
    PaymentStatus,
    PaymentStatusUpdateRequest,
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
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> PaymentListResponse:
    return payment_service.list_payments(
        owner_id=current_teacher.id,
        student_id=student_id,
        class_level=class_level,
        batch_id=batch_id,
        fee_month=fee_month,
        status=payment_status,
        transaction_id=transaction_id,
        access_token=current_teacher.access_token,
    )


@router.get("/students/{student_id}/fee-obligations", response_model=StudentObligationsResponse)
async def get_student_fee_obligations(
    student_id: str,
    up_to_month: str = Query(default="2026-12", pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    payment_date: Optional[date] = Query(default=None),
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> StudentObligationsResponse:
    return fee_allocation_service.get_student_obligations(
        student_id=student_id,
        up_to_month=up_to_month,
        reference_payment_date=payment_date,
        owner_id=current_teacher.id,
        access_token=current_teacher.access_token,
    )


@router.post("/payments/suggest-allocation", response_model=SuggestAllocationResponse)
async def suggest_payment_allocation(
    payload: SuggestAllocationRequest,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> SuggestAllocationResponse:
    return fee_allocation_service.suggest_payment_allocation(
        payload,
        owner_id=current_teacher.id,
        access_token=current_teacher.access_token,
    )


@router.post("/analyze-screenshot", response_model=ScreenshotAnalysisResponse)
async def analyze_screenshot(
    file: UploadFile = File(...),
    image_fingerprint: Optional[str] = Form(default=None),
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> ScreenshotAnalysisResponse:
    return await screenshot_service.analyze_screenshot(
        file,
        current_teacher,
        raw_fingerprint_json=image_fingerprint,
    )


@router.get("/screenshots/signed-url", response_model=SignedUrlResponse)
async def get_screenshot_signed_url(
    screenshot_path: str = Query(..., min_length=10, max_length=300),
    expires_in: int = Query(default=300, ge=60, le=900),
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> SignedUrlResponse:
    return screenshot_service.create_signed_screenshot_url(
        screenshot_path=screenshot_path,
        current_user=current_teacher,
        expires_in=expires_in,
    )


@router.delete("/screenshots")
async def delete_screenshot(
    screenshot_path: str = Query(..., min_length=10, max_length=300),
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> dict:
    return screenshot_service.delete_screenshot_object(
        screenshot_path=screenshot_path,
        current_user=current_teacher,
    )


@router.post(
    "/payments/confirm",
    response_model=PaymentConfirmResponse,
    status_code=status.HTTP_201_CREATED,
)
async def confirm_payment(
    payload: PaymentConfirmRequest,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> PaymentConfirmResponse:
    return payment_service.confirm_payment(
        payload,
        recorded_by=current_teacher.name,
        recorded_by_id=current_teacher.id,
        access_token=current_teacher.access_token,
    )


@router.patch("/payments/{payment_id}/status", response_model=PaymentResponse)
async def update_payment_status(
    payment_id: str,
    payload: PaymentStatusUpdateRequest,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> PaymentResponse:
    return fee_allocation_service.update_payment_status(
        payment_id=payment_id,
        next_status=payload.status,
        note=payload.note,
        actor_name=current_teacher.name,
        owner_id=current_teacher.id,
        access_token=current_teacher.access_token,
    )


@router.post("/payments/{payment_id}/reverse", response_model=PaymentResponse)
async def reverse_payment(
    payment_id: str,
    payload: PaymentReverseRequest,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> PaymentResponse:
    return fee_allocation_service.reverse_payment(
        payment_id=payment_id,
        reason=payload.reason,
        actor_name=current_teacher.name,
        owner_id=current_teacher.id,
        access_token=current_teacher.access_token,
    )
