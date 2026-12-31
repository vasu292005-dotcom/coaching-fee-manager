from typing import Any
import httpx
from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError as PostgrestAPIError
from storage3.exceptions import StorageApiError
from app.services.error_tracking import capture_exception


class AppException(Exception):
    """Base domain exception with structured HTTP response metadata."""

    def __init__(
        self,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        code: str = "BAD_REQUEST",
        details: Any = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details


class AuthenticationError(AppException):
    def __init__(self, message: str = "Authentication required.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
        )


class ForbiddenError(AppException):
    def __init__(self, message: str = "Insufficient permissions.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
        )


class NotFoundError(AppException):
    def __init__(self, message: str = "Requested resource was not found.") -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_404_NOT_FOUND,
            code="NOT_FOUND",
        )


class ConflictError(AppException):
    def __init__(self, message: str, details: Any = None) -> None:
        super().__init__(
            message=message,
            status_code=status.HTTP_409_CONFLICT,
            code="CONFLICT",
            details=details,
        )


class ValidationException(AppException):
    def __init__(self, message: str, details: Any = None) -> None:
        super().__init__(
            message=message,
            status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
            code="VALIDATION_ERROR",
            details=details,
        )


class ExternalServiceError(AppException):
    def __init__(
        self,
        message: str = "Upstream AI extraction service error.",
        status_code: int = status.HTTP_502_BAD_GATEWAY,
        details: Any = None,
    ) -> None:
        super().__init__(
            message=message,
            status_code=status_code,
            code="AI_EXTRACTION_ERROR",
            details=details,
        )


def _map_postgrest_error(exc: PostgrestAPIError) -> tuple[int, str, str]:
    """Translate Supabase/PostgREST APIError into a safe, actionable HTTP status and message."""
    code = str(exc.code or "").strip()
    raw_msg = str(exc.message or "").strip()

    if code in {"PGRST204", "42703"}:
        return (
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "DATABASE_SCHEMA_OUTDATED",
            f"Database column missing ({code}): {raw_msg or 'schema cache mismatch'}. Run pending Supabase migrations (005-007) in SQL Editor.",
        )
    if code in {"PGRST205", "42P01"}:
        return (
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "DATABASE_TABLE_MISSING",
            f"Database table or view missing ({code}): {raw_msg or 'relation not found'}. Run pending Supabase migrations (001-007) in SQL Editor.",
        )
    if code in {"PGRST200", "PGRST201"}:
        return (
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "DATABASE_RELATION_ERROR",
            f"Database relationship error ({code}): {raw_msg or 'foreign key lookup failed'}.",
        )
    if code == "23505":
        return (
            status.HTTP_409_CONFLICT,
            "CONFLICT",
            raw_msg or "A record with the same unique identifier already exists.",
        )
    if code == "23503":
        return (
            status.HTTP_400_BAD_REQUEST,
            "FOREIGN_KEY_VIOLATION",
            f"Related record missing ({code}): {raw_msg or 'referenced profile or batch was not found'}.",
        )
    if code == "23514":
        return (
            getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
            "CONSTRAINT_VIOLATION",
            f"Value rejected by database rule ({code}): {raw_msg or 'check class level, fee pattern, or times'}.",
        )
    if code == "42501":
        detail_suffix = f": {raw_msg}" if raw_msg else ""
        return (
            status.HTTP_403_FORBIDDEN,
            "FORBIDDEN",
            f"Database security policy denied this action ({code}){detail_suffix}. Run migration 008_fix_rls_grants_and_triggers.sql in Supabase SQL Editor and sign in again.",
        )
    if code == "PGRST301" or code == "PGRST302":
        return (
            status.HTTP_401_UNAUTHORIZED,
            "UNAUTHORIZED",
            "Supabase rejected the session token. Please sign in again.",
        )
    if code == "22P02":
        return (
            status.HTTP_400_BAD_REQUEST,
            "INVALID_INPUT",
            f"Invalid identifier or field format ({code}): {raw_msg or 'invalid syntax'}.",
        )
    return (
        status.HTTP_502_BAD_GATEWAY,
        "DATABASE_ERROR",
        f"Database error ({code or 'DB'}): {raw_msg or 'request failed'}.",
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppException)
    async def app_exception_handler(_request: Request, exc: AppException) -> JSONResponse:
        headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
        return JSONResponse(
            status_code=exc.status_code,
            headers=headers,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                }
            },
        )

    @app.exception_handler(PostgrestAPIError)
    async def postgrest_exception_handler(request: Request, exc: PostgrestAPIError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        capture_exception(
            exc,
            request_id=request_id,
            path=request.url.path,
            method=request.method,
            extra={"db_code": str(exc.code or "")},
        )
        http_status, err_code, message = _map_postgrest_error(exc)
        return JSONResponse(
            status_code=http_status,
            headers={"WWW-Authenticate": "Bearer"} if http_status == 401 else None,
            content={
                "error": {
                    "code": err_code,
                    "message": message,
                    "details": {"request_id": request_id, "db_code": str(exc.code or "")},
                }
            },
        )

    @app.exception_handler(StorageApiError)
    async def storage_exception_handler(request: Request, exc: StorageApiError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        capture_exception(
            exc,
            request_id=request_id,
            path=request.url.path,
            method=request.method,
            extra={"storage_code": str(exc.code or ""), "storage_status": str(exc.status or "")},
        )
        try:
            raw_status = int(exc.status)
        except (TypeError, ValueError):
            raw_status = status.HTTP_502_BAD_GATEWAY
        http_status = raw_status if 400 <= raw_status < 600 else status.HTTP_502_BAD_GATEWAY
        msg = str(exc.message or "Supabase Storage request failed.").strip()
        return JSONResponse(
            status_code=http_status,
            content={
                "error": {
                    "code": "STORAGE_ERROR",
                    "message": f"Private screenshot storage error ({http_status}): {msg}",
                    "details": {"request_id": request_id, "storage_code": str(exc.code or "")},
                }
            },
        )

    @app.exception_handler(httpx.HTTPError)
    async def httpx_exception_handler(request: Request, exc: httpx.HTTPError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        capture_exception(
            exc,
            request_id=request_id,
            path=request.url.path,
            method=request.method,
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "error": {
                    "code": "DATABASE_UNAVAILABLE",
                    "message": "Unable to reach the Supabase database right now. Please retry in a moment.",
                    "details": {"request_id": request_id} if request_id else None,
                }
            },
        )

    @app.exception_handler(RequestValidationError)
    async def request_validation_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
                content={
                "error": {
                    "code": "REQUEST_VALIDATION_ERROR",
                    "message": "Invalid request payload or query parameters.",
                    "details": jsonable_encoder(exc.errors()),
                }
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        request_id = getattr(request.state, "request_id", None)
        capture_exception(
            exc,
            request_id=request_id,
            path=request.url.path,
            method=request.method,
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": {
                    "code": "INTERNAL_SERVER_ERROR",
                    "message": "An unexpected internal error occurred.",
                    "details": {"request_id": request_id} if request_id else None,
                }
            },
        )
