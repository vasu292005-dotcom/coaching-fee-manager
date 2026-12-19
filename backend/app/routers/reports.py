from typing import Optional
from fastapi import APIRouter, Depends, Query
from app.auth import AuthenticatedUser, require_admin
from app.schemas import ClassLevel, MonthlyReportResponse, PendingReportResponse
from app.services import report_service

router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.get("/monthly", response_model=MonthlyReportResponse)
async def get_monthly_report(
    start_month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    end_month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    class_level: Optional[ClassLevel] = Query(default=None),
    _admin: AuthenticatedUser = Depends(require_admin),
) -> MonthlyReportResponse:
    return report_service.get_monthly_report(
        start_month=start_month,
        end_month=end_month,
        class_level=class_level,
    )


@router.get("/pending", response_model=PendingReportResponse)
async def get_pending_report(
    class_level: Optional[ClassLevel] = Query(default=None),
    batch_id: Optional[str] = Query(default=None),
    month_key: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    _admin: AuthenticatedUser = Depends(require_admin),
) -> PendingReportResponse:
    return report_service.get_pending_report(
        class_level=class_level,
        batch_id=batch_id,
        month_key=month_key,
    )
