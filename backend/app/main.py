# Backend — FastAPI
# Owner: Sumit Kumar Barnwal (core/auth/storage) + Ansh (screening/tasks/tests)

from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import init_db, close_mongo_connection, get_database, db_manager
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
        await init_db()
        await seed_demo_users(get_database())
        if settings.ENVIRONMENT.lower() == "production" and db_manager.using_fallback:
            logger.warning("MongoDB connection unavailable in production; running on ephemeral local fallback.")
    except Exception as e:
        logger.warning(f"Database initialization at startup deferred: {e}")

    try:
        ml_service.load_models()
    except Exception as e:
        logger.warning(f"ML model initialization deferred: {e}")

    yield

    try:
        await close_mongo_connection()
    except Exception as e:
        logger.warning(f"Error closing MongoDB connection: {e}")


app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered identity document forgery detection system",
    version=settings.APP_VERSION,
    lifespan=lifespan,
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
    db_label = "mongodb (local-fallback)" if db_manager.using_fallback else "mongodb"
    return {"status": "healthy", "database": db_label}
