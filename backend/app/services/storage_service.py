import asyncio
import logging
import os
import uuid
import aiofiles
from pathlib import Path
from typing import Any, Dict, Optional
from bson import Binary

from app.core.config import settings
from app.core.local_db import LocalMongoDatabase

logger = logging.getLogger(__name__)


class StorageService:
    """
    Handles document file storage across local disk cache and persistent MongoDB blobs / optional S3.
    Restores files transparently if ephemeral container storage (e.g. Render) is recycled.
    """

    def __init__(self, base_dir: str = None):
        self.base_dir = Path(base_dir or settings.UPLOAD_DIR)
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def get_user_dir(self, user_id: str) -> Path:
        """Get (and create) the per-user upload directory."""
        user_dir = self.base_dir / user_id
        user_dir.mkdir(parents=True, exist_ok=True)
        return user_dir

    async def save(self, content: bytes, user_id: str, extension: str) -> tuple[str, str]:
        """
        Save raw bytes to disk with a UUID filename.

        Returns:
            (stored_filename, local_file_path)
        """
        filename = f"{uuid.uuid4()}.{extension}"
        file_path = self.get_user_dir(user_id) / filename

        async with aiofiles.open(file_path, "wb") as f:
            await f.write(content)

        return filename, str(file_path)

    async def persist_blob(
        self,
        content: bytes,
        doc_id: str,
        user_id: str,
        stored_filename: str,
        mime_type: str,
        db: Any = None,
    ) -> None:
        """Persist document bytes to S3 (when configured) or MongoDB document_blobs collection."""
        if settings.S3_BUCKET:
            try:
                import boto3

                s3 = boto3.client("s3", region_name=settings.S3_REGION)
                key = f"documents/{user_id}/{stored_filename}"
                await asyncio.to_thread(
                    s3.put_object,
                    Bucket=settings.S3_BUCKET,
                    Key=key,
                    Body=content,
                    ContentType=mime_type,
                )
                return
            except Exception as exc:
                logger.warning(f"S3 upload failed, falling back to MongoDB blob storage: {exc}")

        if db is not None and not isinstance(db, LocalMongoDatabase) and settings.STORAGE_BACKEND != "local":
            await db["document_blobs"].update_one(
                {"_id": doc_id},
                {
                    "$set": {
                        "_id": doc_id,
                        "user_id": user_id,
                        "stored_filename": stored_filename,
                        "mime_type": mime_type,
                        "data": Binary(content),
                    }
                },
                upsert=True,
            )

    def _safe_local_path(self, user_id: str, stored_filename: str) -> Path:
        """Resolve a safe path constrained within self.base_dir."""
        base_resolved = self.base_dir.resolve()
        safe_user = Path(str(user_id).replace("\\", "/")).name or "shared"
        safe_name = Path(str(stored_filename).replace("\\", "/")).name or "document.bin"
        candidate = (self.get_user_dir(safe_user) / safe_name).resolve()
        if not candidate.is_relative_to(base_resolved):
            raise ValueError("Resolved storage path escapes base upload directory")
        return candidate

    async def ensure_local_file(self, doc_record: Dict[str, Any], db: Any = None) -> Optional[Path]:
        """Return existing local path or restore file from persistent S3/MongoDB storage."""
        base_resolved = self.base_dir.resolve()
        raw_path = doc_record.get("file_path")
        if raw_path:
            path = Path(raw_path).resolve()
            if path.is_relative_to(base_resolved) and path.exists():
                return path

        doc_id = str(doc_record.get("_id") or doc_record.get("id") or "")
        user_id = str(doc_record.get("user_id") or "")
        stored_filename = doc_record.get("stored_filename") or f"{doc_id}.bin"
        target_path = self._safe_local_path(user_id or "shared", stored_filename)
        target_path.parent.mkdir(parents=True, exist_ok=True)

        content: Optional[bytes] = None
        if settings.S3_BUCKET:
            try:
                import boto3

                s3 = boto3.client("s3", region_name=settings.S3_REGION)
                key = f"documents/{user_id}/{Path(str(stored_filename)).name}"
                obj = await asyncio.to_thread(s3.get_object, Bucket=settings.S3_BUCKET, Key=key)
                content = obj["Body"].read()
            except Exception as exc:
                logger.warning(f"S3 restore failed for {doc_id}: {exc}")

        if content is None and db is not None and not isinstance(db, LocalMongoDatabase) and doc_id:
            query = {"_id": doc_id, "user_id": user_id} if user_id else {"_id": doc_id}
            blob_doc = await db["document_blobs"].find_one(query)
            if blob_doc and blob_doc.get("data") is not None:
                content = bytes(blob_doc["data"])

        if content is None:
            return None

        async with aiofiles.open(target_path, "wb") as f:
            await f.write(content)
        return target_path

    def delete(self, file_path: str) -> bool:
        """Delete a file from local disk if within base_dir."""
        path = Path(file_path).resolve()
        if path.is_relative_to(self.base_dir.resolve()) and path.exists():
            path.unlink()
            return True
        return False

    async def delete_for_document(self, doc_record: Dict[str, Any], db: Any = None) -> None:
        """Delete local file and any persistent S3 / MongoDB blob copy."""
        if doc_record.get("file_path"):
            self.delete(doc_record["file_path"])

        doc_id = str(doc_record.get("_id") or doc_record.get("id") or "")
        user_id = str(doc_record.get("user_id") or "")
        stored_filename = doc_record.get("stored_filename")

        if settings.S3_BUCKET and stored_filename:
            try:
                import boto3

                s3 = boto3.client("s3", region_name=settings.S3_REGION)
                await asyncio.to_thread(
                    s3.delete_object,
                    Bucket=settings.S3_BUCKET,
                    Key=f"documents/{user_id}/{Path(str(stored_filename)).name}",
                )
            except Exception as exc:
                logger.warning(f"S3 delete failed for {doc_id}: {exc}")

        if db is not None and not isinstance(db, LocalMongoDatabase) and doc_id:
            query = {"_id": doc_id, "user_id": user_id} if user_id else {"_id": doc_id}
            await db["document_blobs"].delete_one(query)

    def get_file_url(self, user_id: str, filename: str) -> str:
        return f"/uploads/{user_id}/{filename}"

    def file_exists(self, file_path: str) -> bool:
        return Path(file_path).exists()


# Singleton
storage_service = StorageService()
