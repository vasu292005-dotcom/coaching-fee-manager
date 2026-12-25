from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from app.auth import AuthenticatedTeacher, get_current_teacher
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
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> StudentListResponse:
    return student_service.list_students(
        owner_id=current_teacher.id,
        class_level=class_level,
        batch_id=batch_id,
        status=student_status,
        search=search,
        access_token=current_teacher.access_token,
    )


@router.post("", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
async def create_student(
    payload: StudentCreate,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> StudentResponse:
    return student_service.create_student(
        owner_id=current_teacher.id,
        payload=payload,
        access_token=current_teacher.access_token,
    )


@router.patch("/{student_id}", response_model=StudentResponse)
async def update_student(
    student_id: str,
    payload: StudentUpdate,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> StudentResponse:
    return student_service.update_student(
        owner_id=current_teacher.id,
        student_id=student_id,
        payload=payload,
        access_token=current_teacher.access_token,
    )


@router.delete("/{student_id}")
async def delete_student(
    student_id: str,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> dict:
    return student_service.delete_student(
        owner_id=current_teacher.id,
        student_id=student_id,
        access_token=current_teacher.access_token,
    )
