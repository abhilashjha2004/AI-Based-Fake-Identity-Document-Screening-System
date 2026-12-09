# Backend — FastAPI
# Owner: Sumit Kumar Barnwal (core/auth/storage) + Ansh (screening/tasks/tests)

import asyncio
from contextlib import asynccontextmanager
import logging
import re
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.core.config import settings
from app.core.database import (
    init_db,
    close_mongo_connection,
    get_database,
    db_manager,
    ping_database,
)
from app.api.routes.auth import router as auth_router, seed_demo_users
from app.api.routes.documents import router as documents_router
from app.api.routes.screening import router as screening_router
from app.api.routes.admin import router as admin_router
from app.services.ml_service import ml_service

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.ENVIRONMENT.lower() == "production" and settings.SECRET_KEY == "change-this-in-production-use-openssl-rand-hex-32":
        logger.warning("SECURITY WARNING: Default SECRET_KEY detected in production environment.")

    try:
        await init_db(max_attempts=3)
        db = get_database()
        if db is not None and not db_manager.last_error:
            await seed_demo_users(db)
        elif settings.ENVIRONMENT.lower() == "production":
            logger.error(
                "MongoDB unavailable at startup (error_type=%s); readiness endpoint /health/ready will report 503 until connected.",
                db_manager.last_error,
            )
    except Exception as e:
        logger.warning(f"Database initialization at startup deferred ({type(e).__name__})")

    try:
        ml_service.load_models()
    except Exception as e:
        logger.warning(f"ML model initialization deferred: {type(e).__name__}")

    yield

    try:
        await close_mongo_connection()
    except Exception as e:
        logger.warning(f"Error closing MongoDB connection: {type(e).__name__}")


app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered identity document forgery detection system",
    version=settings.APP_VERSION,
    lifespan=lifespan,
)


@app.exception_handler(PyMongoError)
async def pymongo_exception_handler(request: Request, exc: PyMongoError):
    logger.warning(f"Database operation failed on {request.url.path} ({type(exc).__name__})")
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": "Database service is temporarily unavailable. Please try again."},
    )


def _cors_headers_for_request(request: Request) -> dict[str, str]:
    """Attach validated CORS headers on outermost 500 responses without using wildcard origins."""
    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    if not origin:
        return {}
    allowed_origins = settings.get_cors_origins()
    regex = settings.CORS_ORIGIN_REGEX
    is_allowed = origin in allowed_origins or (bool(regex) and bool(re.fullmatch(regex, origin)))
    if not is_allowed:
        return {}
    return {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Vary": "Origin",
    }


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Ensure unexpected server errors preserve validated CORS headers and return safe JSON."""
    logger.exception(f"Unhandled error on {request.method} {request.url.path}: {type(exc).__name__}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred while processing the request."},
        headers=_cors_headers_for_request(request),
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_origins(),
    allow_origin_regex=settings.CORS_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(documents_router, prefix="/api/v1/documents", tags=["Documents"])
app.include_router(screening_router, prefix="/api/v1/screening", tags=["Screening"])
app.include_router(admin_router, prefix="/api/v1/admin", tags=["Admin"])


@app.get("/")
async def root():
    return {"message": "AI Document Screening API is running", "version": settings.APP_VERSION}


@app.get("/health")
async def health():
    """Application liveness + fast dependency summary (stays under Render's 5s probe timeout)."""
    db_status = await ping_database(timeout_seconds=2.5)
    ml_ready = bool(getattr(ml_service, "_models_loaded", False))
    all_healthy = bool(db_status["connected"] and ml_ready)
    return {
        "status": "healthy" if all_healthy else "degraded",
        "app": "alive",
        "database": db_status["database"],
        "database_name": db_status["database_name"],
        "connected": db_status["connected"],
        "ml_ready": ml_ready,
        "error_type": db_status["error_type"],
    }


@app.get("/health/ready")
async def health_ready():
    """Strict service & database readiness endpoint (HTTP 503 when MongoDB or ML is not ready)."""
    db_status = await ping_database(timeout_seconds=12.0)
    ml_ready = bool(getattr(ml_service, "_models_loaded", False))
    if db_status["connected"] and ml_ready:
        return {
            "status": "ready",
            "database": db_status["database"],
            "database_name": db_status["database_name"],
            "connected": True,
            "ml_ready": True,
        }

    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "status": "not_ready",
            "database": db_status["database"],
            "database_name": db_status["database_name"],
            "connected": db_status["connected"],
            "ml_ready": ml_ready,
            "error_type": db_status["error_type"],
        },
    )
