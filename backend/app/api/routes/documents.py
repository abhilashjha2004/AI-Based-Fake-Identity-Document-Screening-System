from pathlib import Path
from typing import List
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel
from datetime import datetime

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user_id
from app.models.document import Document, DocumentStatus, DocumentType
from app.services.ml_service import _trim_process_memory
from app.services.storage_service import storage_service

router = APIRouter()

ALLOWED_MIME_TYPES = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/pjpeg": "jpg",
    "image/png": "png",
    "image/x-png": "png",
    "application/pdf": "pdf",
    "application/x-pdf": "pdf",
}

EXTENSION_MIME_FALLBACK = {
    ".jpg": ("image/jpeg", "jpg"),
    ".jpeg": ("image/jpeg", "jpg"),
    ".png": ("image/png", "png"),
    ".pdf": ("application/pdf", "pdf"),
}


def _resolve_upload_mime_and_ext(content_type: str | None, filename: str | None) -> tuple[str, str]:
    normalized_ct = (content_type or "").split(";")[0].strip().lower()
    if normalized_ct in ALLOWED_MIME_TYPES:
        ext = ALLOWED_MIME_TYPES[normalized_ct]
        canonical_ct = "image/jpeg" if ext == "jpg" else ("image/png" if ext == "png" else "application/pdf")
        return canonical_ct, ext

    if normalized_ct in ("", "application/octet-stream", "binary/octet-stream") and filename:
        suffix = Path(filename).suffix.lower()
        if suffix in EXTENSION_MIME_FALLBACK:
            return EXTENSION_MIME_FALLBACK[suffix]

    raise HTTPException(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        detail=f"Unsupported file type: {content_type}. Allowed: JPEG, PNG, PDF",
    )


async def _read_bounded_upload(file: UploadFile, max_bytes: int) -> bytes:
    """Read UploadFile in chunks so oversized files fail fast without exhausting worker RAM."""
    chunks: list[bytes] = []
    total = 0
    chunk_size = 1024 * 1024
    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=getattr(status, "HTTP_413_CONTENT_TOO_LARGE", 413),
                detail=f"File exceeds the maximum allowed size of {settings.MAX_FILE_SIZE_MB}MB",
            )
        chunks.append(chunk)
    joined = b"".join(chunks)
    chunks.clear()
    return joined


# ──────────────────────────────────────────────────────
# Pydantic Schemas
# ──────────────────────────────────────────────────────

class DocumentResponse(BaseModel):
    id: str
    original_filename: str
    file_size: int
    mime_type: str
    document_type: DocumentType
    status: DocumentStatus
    created_at: datetime

    class Config:
        from_attributes = True


class DocumentListResponse(BaseModel):
    items: List[DocumentResponse]
    total: int
    page: int
    limit: int


# ──────────────────────────────────────────────────────
# Routes
# ──────────────────────────────────────────────────────

@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    document_type: DocumentType = Form(DocumentType.UNKNOWN),
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    """
    Upload an identity document image/PDF.
    - Validates file type and size
    - Saves file via StorageService with a UUID filename
    - Creates Document record in DB with status=PENDING
    """
    canonical_mime, ext = _resolve_upload_mime_and_ext(file.content_type, file.filename)
    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024

    try:
        contents = await _read_bounded_upload(file, max_bytes)
    finally:
        await file.close()

    if not contents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    stored_filename, file_path = await storage_service.save(contents, current_user_id, ext)

    document = Document(
        user_id=current_user_id,
        original_filename=file.filename or stored_filename,
        stored_filename=stored_filename,
        file_path=file_path,
        file_size=len(contents),
        mime_type=canonical_mime,
        document_type=document_type,
        status=DocumentStatus.PENDING,
    )
    try:
        await storage_service.persist_blob(
            content=contents,
            doc_id=document.id,
            user_id=current_user_id,
            stored_filename=stored_filename,
            mime_type=canonical_mime,
            db=db,
        )
        await db["documents"].insert_one(document.to_mongo())
    except Exception:
        await storage_service.delete_for_document(document.to_mongo(), db=db)
        raise
    finally:
        del contents
        if document.file_size >= 1_000_000:
            _trim_process_memory()

    return document


@router.get("/", response_model=DocumentListResponse)
async def list_documents(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    """List all documents uploaded by the current user (paginated)."""
    offset = (page - 1) * limit
    total = await db["documents"].count_documents({"user_id": current_user_id})

    cursor = (
        db["documents"]
        .find({"user_id": current_user_id})
        .sort("created_at", -1)
        .skip(offset)
        .limit(limit)
    )
    docs = await cursor.to_list(length=limit)
    documents = [Document.from_mongo(d) for d in docs]

    return DocumentListResponse(items=documents, total=total, page=page, limit=limit)


@router.get("/{doc_id}", response_model=DocumentResponse)
async def get_document(
    doc_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    """Retrieve a specific document by ID (must belong to current user)."""
    doc = await db["documents"].find_one({"_id": doc_id, "user_id": current_user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return Document.from_mongo(doc)


@router.get("/{doc_id}/file")
async def get_document_file(
    doc_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    """Stream the stored document file for an authenticated owner."""
    doc = await db["documents"].find_one({"_id": doc_id, "user_id": current_user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    file_path = await storage_service.ensure_local_file(doc, db=db)
    if not file_path or not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document file not found in storage")

    return FileResponse(
        path=str(file_path),
        media_type=doc.get("mime_type", "application/octet-stream"),
        filename=doc.get("original_filename", file_path.name),
    )


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    doc_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    """
    Delete a document.
    - Removes local and cloud/MongoDB blob copies
    - Deletes the DB record (cascades to screening_results)
    """
    doc = await db["documents"].find_one({"_id": doc_id, "user_id": current_user_id})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    await storage_service.delete_for_document(doc, db=db)
    await db["documents"].delete_one({"_id": doc_id})
    await db["screening_results"].delete_many({"document_id": doc_id})
