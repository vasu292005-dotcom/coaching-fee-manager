from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from app.auth import AuthenticatedTeacher, get_current_teacher
from app.schemas import BatchCreate, BatchListResponse, BatchResponse, BatchUpdate, ClassLevel
from app.services import batch_service

router = APIRouter(prefix="/api/batches", tags=["Batches"])


@router.get("", response_model=BatchListResponse)
async def get_batches(
    class_level: Optional[ClassLevel] = Query(default=None),
    search: Optional[str] = Query(default=None, max_length=120),
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> BatchListResponse:
    return batch_service.list_batches(
        owner_id=current_teacher.id,
        class_level=class_level,
        search=search,
        access_token=current_teacher.access_token,
    )


@router.post("", response_model=BatchResponse, status_code=status.HTTP_201_CREATED)
async def create_batch(
    payload: BatchCreate,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> BatchResponse:
    return batch_service.create_batch(
        owner_id=current_teacher.id,
        payload=payload,
        access_token=current_teacher.access_token,
    )


@router.patch("/{batch_id}", response_model=BatchResponse)
async def update_batch(
    batch_id: str,
    payload: BatchUpdate,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> BatchResponse:
    return batch_service.update_batch(
        owner_id=current_teacher.id,
        batch_id=batch_id,
        payload=payload,
        access_token=current_teacher.access_token,
    )


@router.delete("/{batch_id}")
async def delete_batch(
    batch_id: str,
    current_teacher: AuthenticatedTeacher = Depends(get_current_teacher),
) -> dict:
    return batch_service.delete_batch(
        owner_id=current_teacher.id,
        batch_id=batch_id,
        access_token=current_teacher.access_token,
    )
