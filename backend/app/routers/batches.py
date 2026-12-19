from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from app.auth import AuthenticatedUser, get_current_user, require_admin
from app.schemas import BatchCreate, BatchListResponse, BatchResponse, BatchUpdate, ClassLevel
from app.services import batch_service

router = APIRouter(prefix="/api/batches", tags=["Batches"])


@router.get("", response_model=BatchListResponse)
async def get_batches(
    class_level: Optional[ClassLevel] = Query(default=None),
    search: Optional[str] = Query(default=None, max_length=120),
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> BatchListResponse:
    return batch_service.list_batches(class_level=class_level, search=search)


@router.post("", response_model=BatchResponse, status_code=status.HTTP_201_CREATED)
async def create_batch(
    payload: BatchCreate,
    _admin: AuthenticatedUser = Depends(require_admin),
) -> BatchResponse:
    return batch_service.create_batch(payload)


@router.patch("/{batch_id}", response_model=BatchResponse)
async def update_batch(
    batch_id: str,
    payload: BatchUpdate,
    _admin: AuthenticatedUser = Depends(require_admin),
) -> BatchResponse:
    return batch_service.update_batch(batch_id, payload)


@router.delete("/{batch_id}")
async def delete_batch(
    batch_id: str,
    _admin: AuthenticatedUser = Depends(require_admin),
) -> dict:
    return batch_service.delete_batch(batch_id)
