from contextlib import asynccontextmanager
import uuid
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.database import close_connection_pools
from app.exceptions import register_exception_handlers
from app.routers import auth, batches, health, payments, public_batches, reports, students


ALLOWED_CORS_METHODS: list[str] = ["GET", "POST", "PATCH", "DELETE", "OPTIONS"]
ALLOWED_CORS_HEADERS: list[str] = ["Authorization", "Content-Type"]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        yield
    finally:
        close_connection_pools()


def create_app() -> FastAPI:
    settings = get_settings()

    application = FastAPI(
        title=settings.app_name,
        version="0.2.0",
        description="Backend API for Coaching Fee Manager.",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=ALLOWED_CORS_METHODS,
        allow_headers=ALLOWED_CORS_HEADERS,
    )

    @application.middleware("http")
    async def request_context_middleware(request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())[:12]
        request.state.request_id = request_id
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-App-Environment"] = settings.app_env
        return response

    register_exception_handlers(application)

    application.include_router(health.router)
    application.include_router(auth.router)
    application.include_router(batches.router)
    application.include_router(public_batches.router)
    application.include_router(students.router)
    application.include_router(payments.router)
    application.include_router(reports.router)

    return application


app = create_app()
