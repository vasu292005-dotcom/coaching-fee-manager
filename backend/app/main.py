from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.exceptions import register_exception_handlers
from app.routers import admin, batches, health, payments, reports, students


ALLOWED_CORS_METHODS: list[str] = ["GET", "POST", "PATCH", "DELETE", "OPTIONS"]
ALLOWED_CORS_HEADERS: list[str] = ["Authorization", "Content-Type"]


def create_app() -> FastAPI:
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description="Backend API for Coaching Fee Manager (Class 11th & 12th).",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=ALLOWED_CORS_METHODS,
        allow_headers=ALLOWED_CORS_HEADERS,
    )

    register_exception_handlers(application)

    application.include_router(health.router)
    application.include_router(admin.router)
    application.include_router(batches.router)
    application.include_router(students.router)
    application.include_router(payments.router)
    application.include_router(reports.router)

    return application


app = create_app()
