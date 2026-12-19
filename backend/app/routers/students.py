from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from app.auth import AuthenticatedUser, get_current_user, require_admin
from app.schemas import (
    ClassLevel,
    StudentCreate,
    StudentListResponse,
    StudentResponse,
    StudentStatus,
    StudentUpdate,
)
from app.services import student_service

router = APIRouter(prefix="/api/students", tags=["Students"])


@router.get("", response_model=StudentListResponse)
async def get_students(
    class_level: Optional[ClassLevel] = Query(default=None),
    batch_id: Optional[str] = Query(default=None),
    student_status: Optional[StudentStatus] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None, max_length=120),
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> StudentListResponse:
    return student_service.list_students(
        class_level=class_level,
        batch_id=batch_id,
        status=student_status,
        search=search,
    )


@router.post("", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
async def create_student(
    payload: StudentCreate,
    _admin: AuthenticatedUser = Depends(require_admin),
) -> StudentResponse:
    return student_service.create_student(payload)


@router.patch("/{student_id}", response_model=StudentResponse)
async def update_student(
    student_id: str,
    payload: StudentUpdate,
    _admin: AuthenticatedUser = Depends(require_admin),
) -> StudentResponse:
    return student_service.update_student(student_id, payload)
