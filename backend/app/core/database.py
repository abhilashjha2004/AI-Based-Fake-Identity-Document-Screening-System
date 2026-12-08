import inspect
import logging
import re
from typing import Optional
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
    last_error: Optional[str] = None


db_manager = MongoDBManager()


def get_client() -> Optional[AsyncMongoClient]:
    """Return the global AsyncMongoClient instance, initializing if necessary."""
    if db_manager.client is None and AsyncMongoClient is not None and not db_manager.using_fallback:
        is_srv = settings.MONGODB_URL.startswith("mongodb+srv://")
        is_atlas_or_prod = is_srv or settings.ENVIRONMENT.lower() == "production"
        timeout_ms = 10000 if is_atlas_or_prod else 2500
        kwargs = {"serverSelectionTimeoutMS": timeout_ms}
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
    """Return the active MongoDB database instance (or local fallback if active)."""
    if db_manager.db is None:
        try:
            get_client()
        except Exception as e:
            logger.warning(f"MongoDB client creation failed ({e}); using fallback store.")
            return _activate_local_fallback()
    if db_manager.db is None:
        return _activate_local_fallback()
    return db_manager.db


async def get_db():
    """FastAPI dependency providing access to the active database per request."""
    db = get_database()
    yield db


async def init_db():
    """
    Ensure MongoDB connectivity and indexes, falling back to LocalMongoDatabase
    when MongoDB is unavailable in local development.
    """
    try:
        client = get_client()
    except Exception as e:
        err_name = type(e).__name__
        logger.warning(f"MongoDB client configuration failed ({err_name}); switching to fallback.")
        _activate_local_fallback(reason=err_name)
        return

    if client is not None and not db_manager.using_fallback:
        try:
            await client.admin.command("ping")
            db = db_manager.db
            await db["users"].create_index([("email", ASCENDING)], unique=True)
            await db["users"].create_index([("username", ASCENDING)], unique=True)
            await db["documents"].create_index([("stored_filename", ASCENDING)], unique=True)
            await db["documents"].create_index([("user_id", ASCENDING)])
            await db["documents"].create_index([("created_at", -1)])
            await db["screening_results"].create_index([("document_id", ASCENDING)], unique=True)
            await db["screening_results"].create_index([("user_id", ASCENDING)])
            await db["screening_results"].create_index([("verdict", ASCENDING)])
            await db["screening_results"].create_index([("created_at", -1)])
            db_manager.last_error = None
            logger.info("MongoDB collections and indexes initialized successfully.")
            return
        except Exception as e:
            err_name = type(e).__name__
            logger.warning(f"MongoDB startup check failed ({err_name}); switching to local persistent fallback.")
            try:
                res = client.close()
                if inspect.isawaitable(res):
                    await res
            except Exception:
                pass
            _activate_local_fallback(reason=err_name)
            return

    _activate_local_fallback(reason="client_unavailable")


async def close_mongo_connection():
    """Close the MongoDB client connection cleanly on application shutdown."""
    if db_manager.client is not None:
        result = db_manager.client.close()
        if inspect.isawaitable(result):
            await result
        db_manager.client = None
        db_manager.db = None
        logger.info("MongoDB connection closed.")
