"""Tests for production-readiness settings (CORS parsing, persistent blob restore)."""

import sys
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings
from app.services.storage_service import StorageService


def test_settings_parses_comma_and_json_cors_origins():
    s1 = Settings(
        CORS_ORIGINS="https://verifai.vercel.app, http://localhost:3000/",
        FRONTEND_URL="https://verifai-prod.vercel.app/",
    )
    assert s1.get_cors_origins() == [
        "https://verifai.vercel.app",
        "http://localhost:3000",
        "https://verifai-prod.vercel.app",
    ]

    s2 = Settings(CORS_ORIGINS='["https://one.example", "https://two.example"]')
    assert s2.get_cors_origins() == ["https://one.example", "https://two.example"]


@pytest.mark.asyncio
async def test_storage_service_restores_missing_ephemeral_file_from_mongodb_blob(tmp_path):
    storage = StorageService(base_dir=str(tmp_path))
    sample_bytes = b"%PDF-1.4\n%verifai-test-blob"
    stored_filename, file_path = await storage.save(sample_bytes, "user-1", "pdf")

    mock_blobs = MagicMock()
    mock_blobs.update_one = AsyncMock()
    mock_blobs.find_one = AsyncMock(return_value={"_id": "doc-1", "data": sample_bytes})
    mock_blobs.delete_one = AsyncMock()
    mock_db = {"document_blobs": mock_blobs}

    await storage.persist_blob(
        content=sample_bytes,
        doc_id="doc-1",
        user_id="user-1",
        stored_filename=stored_filename,
        mime_type="application/pdf",
        db=mock_db,
    )
    mock_blobs.update_one.assert_awaited_once()

    # Simulate ephemeral container recycle deleting local disk file
    assert storage.delete(file_path) is True
    assert not Path(file_path).exists()

    restored = await storage.ensure_local_file(
        {"_id": "doc-1", "user_id": "user-1", "stored_filename": stored_filename, "file_path": "/outside/unsafe/path.pdf"},
        db=mock_db,
    )
    assert restored is not None
    assert restored.exists()
    assert restored.resolve().is_relative_to(tmp_path.resolve())
    assert restored.read_bytes() == sample_bytes
    mock_blobs.find_one.assert_awaited_once_with({"_id": "doc-1", "user_id": "user-1"})

    await storage.delete_for_document({"_id": "doc-1", "user_id": "user-1", "file_path": str(restored)}, db=mock_db)
    assert not restored.exists()
    mock_blobs.delete_one.assert_awaited_once_with({"_id": "doc-1", "user_id": "user-1"})
