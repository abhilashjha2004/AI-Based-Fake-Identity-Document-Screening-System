import inspect
import logging
from typing import Optional
from pymongo import ASCENDING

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


class MongoDBManager:
    client: Optional[AsyncMongoClient] = None
    db = None
    using_fallback: bool = False


db_manager = MongoDBManager()


def get_client() -> Optional[AsyncMongoClient]:
    """Return the global AsyncMongoClient instance, initializing if necessary."""
    if db_manager.client is None and AsyncMongoClient is not None and not db_manager.using_fallback:
        is_atlas_or_prod = (
            settings.MONGODB_URL.startswith("mongodb+srv://")
            or settings.ENVIRONMENT.lower() == "production"
        )
        timeout_ms = 10000 if is_atlas_or_prod else 2500
        db_manager.client = AsyncMongoClient(
            settings.MONGODB_URL,
            serverSelectionTimeoutMS=timeout_ms,
        )
        db_manager.db = db_manager.client[settings.MONGODB_DB_NAME]
    return db_manager.client


def _activate_local_fallback() -> LocalMongoDatabase:
    if not isinstance(db_manager.db, LocalMongoDatabase):
        db_manager.client = None
        db_manager.db = LocalMongoDatabase()
        db_manager.using_fallback = True
        logger.warning(
            "MongoDB is unreachable at %s; using persistent local store at %s",
            settings.MONGODB_URL,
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
        logger.warning(f"MongoDB client configuration failed ({e}); switching to fallback.")
        _activate_local_fallback()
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
            logger.info("MongoDB collections and indexes initialized successfully.")
            return
        except Exception as e:
            logger.warning(f"MongoDB startup check failed ({e}); switching to local persistent fallback.")
            try:
                res = client.close()
                if inspect.isawaitable(res):
                    await res
            except Exception:
                pass

    _activate_local_fallback()


async def close_mongo_connection():
    """Close the MongoDB client connection cleanly on application shutdown."""
    if db_manager.client is not None:
        result = db_manager.client.close()
        if inspect.isawaitable(result):
            await result
        db_manager.client = None
        db_manager.db = None
        logger.info("MongoDB connection closed.")
