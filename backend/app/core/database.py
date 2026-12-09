import asyncio
import inspect
import logging
import re
from typing import Any, Dict, Optional
from fastapi import HTTPException, status
from pymongo import ASCENDING

try:
    import certifi
except ImportError:
    certifi = None

try:
    from pymongo import AsyncMongoClient
except ImportError:
    try:
        from motor.motor_asyncio import AsyncIOMotorClient as AsyncMongoClient
    except ImportError:
        AsyncMongoClient = None

from app.core.config import settings
from app.core.local_db import LocalMongoDatabase

logger = logging.getLogger(__name__)


def _mask_mongo_uri(uri: str) -> str:
    """Redact username/password from a MongoDB URI before logging."""
    if not uri:
        return "<empty>"
    return re.sub(r"://([^/@:]+):([^/@]+)@", r"://***:***@", uri)


class MongoDBManager:
    client: Optional[AsyncMongoClient] = None
    db = None
    using_fallback: bool = False
    indexes_initialized: bool = False
    last_error: Optional[str] = None


db_manager = MongoDBManager()


def _is_production() -> bool:
    return settings.ENVIRONMENT.lower() == "production"


def _format_safe_error(exc: Exception) -> str:
    """Return a non-sensitive diagnostic tag without ever leaking URI credentials."""
    msg = str(exc)
    lowered = msg.lower()
    if msg.startswith("MissingMongoURIInProduction"):
        return "MissingMongoURIInProduction"
    if type(exc).__name__ == "InvalidURI":
        if "scheme" in lowered:
            return "InvalidURI:bad_scheme"
        if "escaped" in lowered or "rfc 3986" in lowered:
            return "InvalidURI:unescaped_credentials"
        if "empty host" in lowered:
            return "InvalidURI:empty_host"
        return "InvalidURI:malformed"
    if "tlsv1_alert_internal_error" in lowered or "tlsv1 alert internal error" in lowered:
        return f"{type(exc).__name__}:AtlasTLSBlocked_CheckNetworkAccess"
    if "certificate verify failed" in lowered or "ssl handshake failed" in lowered:
        return f"{type(exc).__name__}:TLSHandshakeFailed"
    if "authentication failed" in lowered or "bad auth" in lowered:
        return f"{type(exc).__name__}:AuthenticationFailed"
    return type(exc).__name__


def _validate_mongo_uri() -> None:
    uri = (settings.MONGODB_URL or "").strip()
    if not uri:
        raise ValueError("MissingMongoURI: MONGODB_URL / MONGO_URI is empty")
    if _is_production() and ("localhost" in uri or "127.0.0.1" in uri):
        raise ValueError("MissingMongoURIInProduction: MONGO_URI / MONGODB_URL points to localhost in production")


def get_client() -> Optional[AsyncMongoClient]:
    """Return the global AsyncMongoClient instance, initializing safely once."""
    if db_manager.client is None and AsyncMongoClient is not None and not db_manager.using_fallback:
        _validate_mongo_uri()
        is_srv = settings.MONGODB_URL.startswith("mongodb+srv://")
        is_atlas_or_prod = is_srv or _is_production()
        kwargs: Dict[str, Any] = {
            "serverSelectionTimeoutMS": 10000 if is_atlas_or_prod else 2500,
            "connectTimeoutMS": 10000 if is_atlas_or_prod else 2500,
            "socketTimeoutMS": 20000,
            "retryWrites": True,
        }
        if is_srv and certifi is not None:
            kwargs["tlsCAFile"] = certifi.where()
        db_manager.client = AsyncMongoClient(
            settings.MONGODB_URL,
            **kwargs,
        )
        db_manager.db = db_manager.client[settings.MONGODB_DB_NAME]
    return db_manager.client


def _activate_local_fallback(reason: Optional[str] = None) -> LocalMongoDatabase:
    if reason:
        db_manager.last_error = reason
    if not isinstance(db_manager.db, LocalMongoDatabase):
        db_manager.client = None
        db_manager.db = LocalMongoDatabase()
        db_manager.using_fallback = True
        logger.warning(
            "MongoDB is unreachable at %s (%s); using persistent local store at %s",
            _mask_mongo_uri(settings.MONGODB_URL),
            reason or "connection_failed",
            db_manager.db.storage_path,
        )
    return db_manager.db


def get_database():
    """Return the active MongoDB database instance (or local fallback in non-production)."""
    if db_manager.db is None:
        try:
            get_client()
        except Exception as e:
            err_name = type(e).__name__
            if str(e).startswith("MissingMongoURIInProduction"):
                err_name = "MissingMongoURIInProduction"
            db_manager.last_error = err_name
            logger.warning(f"MongoDB client creation failed ({err_name})")
            if _is_production():
                return None
            return _activate_local_fallback(reason=err_name)
    if db_manager.db is None and not _is_production():
        return _activate_local_fallback(reason="client_unavailable")
    return db_manager.db


async def get_db():
    """FastAPI dependency providing access to the active database per request."""
    db = get_database()
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database service is currently unavailable",
        )
    if _is_production() and not db_manager.indexes_initialized:
        # Ensure indexes if DB came online after initial boot
        await init_db(max_attempts=1)
    yield db


async def _ensure_indexes(db: Any) -> None:
    await db["users"].create_index([("email", ASCENDING)], unique=True)
    await db["users"].create_index([("username", ASCENDING)], unique=True)
    await db["documents"].create_index([("stored_filename", ASCENDING)], unique=True)
    await db["documents"].create_index([("user_id", ASCENDING)])
    await db["documents"].create_index([("created_at", -1)])
    await db["screening_results"].create_index([("document_id", ASCENDING)], unique=True)
    await db["screening_results"].create_index([("user_id", ASCENDING)])
    await db["screening_results"].create_index([("verdict", ASCENDING)])
    await db["screening_results"].create_index([("created_at", -1)])
    db_manager.indexes_initialized = True


async def ping_database(timeout_seconds: float = 10.0) -> Dict[str, Any]:
    """Actively verify database connectivity without exposing credentials."""
    if db_manager.using_fallback:
        return {
            "connected": not _is_production(),
            "database": "mongodb (local-fallback)",
            "database_name": settings.MONGODB_DB_NAME,
            "error_type": db_manager.last_error or ("fallback_in_production" if _is_production() else None),
        }

    try:
        client = get_client()
    except Exception as e:
        err_name = _format_safe_error(e)
        db_manager.last_error = err_name
        return {
            "connected": False,
            "database": "mongodb (misconfigured)",
            "database_name": settings.MONGODB_DB_NAME,
            "error_type": err_name,
        }

    if client is None:
        db_manager.last_error = "client_unavailable"
        return {
            "connected": False,
            "database": "mongodb (unavailable)",
            "database_name": settings.MONGODB_DB_NAME,
            "error_type": "client_unavailable",
        }

    try:
        await asyncio.wait_for(client.admin.command("ping"), timeout=timeout_seconds)
        if not db_manager.indexes_initialized and db_manager.db is not None:
            await _ensure_indexes(db_manager.db)
        db_manager.last_error = None
        return {
            "connected": True,
            "database": "mongodb",
            "database_name": settings.MONGODB_DB_NAME,
            "error_type": None,
        }
    except Exception as e:
        err_name = _format_safe_error(e)
        db_manager.last_error = err_name
        logger.warning(f"MongoDB ping failed ({err_name})")
        return {
            "connected": False,
            "database": "mongodb (unreachable)",
            "database_name": settings.MONGODB_DB_NAME,
            "error_type": err_name,
        }


async def init_db(max_attempts: int = 3):
    """
    Initialize MongoDB connectivity and indexes with bounded retries.
    In non-production environments, falls back to LocalMongoDatabase if unreachable.
    In production, never hides unavailability behind ephemeral fallback storage.
    """
    try:
        client = get_client()
    except Exception as e:
        err_name = _format_safe_error(e)
        db_manager.last_error = err_name
        logger.warning(f"MongoDB client configuration failed ({err_name}) for {_mask_mongo_uri(settings.MONGODB_URL)}")
        if not _is_production():
            _activate_local_fallback(reason=err_name)
        return

    if client is None or db_manager.using_fallback:
        if not _is_production():
            _activate_local_fallback(reason="client_unavailable")
        return

    last_err_name = "unknown"
    for attempt in range(1, max(1, max_attempts) + 1):
        try:
            await asyncio.wait_for(client.admin.command("ping"), timeout=11.0)
            await _ensure_indexes(db_manager.db)
            db_manager.last_error = None
            logger.info(
                "MongoDB connected and indexes initialized (db=%s, attempt=%s).",
                settings.MONGODB_DB_NAME,
                attempt,
            )
            return
        except Exception as e:
            last_err_name = _format_safe_error(e)
            db_manager.last_error = last_err_name
            logger.warning(
                "MongoDB startup check failed on attempt %s/%s (%s) at %s",
                attempt,
                max_attempts,
                last_err_name,
                _mask_mongo_uri(settings.MONGODB_URL),
            )
            if attempt < max_attempts:
                await asyncio.sleep(1.5 * attempt)

    if not _is_production():
        try:
            res = client.close()
            if inspect.isawaitable(res):
                await res
        except Exception:
            pass
        _activate_local_fallback(reason=last_err_name)


async def close_mongo_connection():
    """Close the MongoDB client connection cleanly on application shutdown."""
    if db_manager.client is not None:
        result = db_manager.client.close()
        if inspect.isawaitable(result):
            await result
        db_manager.client = None
        db_manager.db = None
        db_manager.indexes_initialized = False
        logger.info("MongoDB connection closed.")
        db_manager.client = None
        db_manager.db = None
        logger.info("MongoDB connection closed.")
