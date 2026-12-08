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


def test_settings_supports_mongo_uri_and_jwt_secret_aliases(monkeypatch):
    monkeypatch.setenv("MONGO_URI", "mongodb+srv://user:pass@cluster.example.net/?retryWrites=true")
    monkeypatch.setenv("JWT_SECRET", "unit-test-secret-key-not-real")
    monkeypatch.setenv("MONGO_DB_NAME", "verifai")

    s = Settings()
    assert s.MONGODB_URL.startswith("mongodb+srv://")
    assert s.SECRET_KEY == "unit-test-secret-key-not-real"
    assert s.MONGODB_DB_NAME == "verifai"

    origins = s.get_cors_origins()
    assert "https://verifai-puce.vercel.app" in origins
    assert "https://verifai-dw530f2sb-abhilashjha2004-5226s-projects.vercel.app" in origins
    assert "*" not in origins

    # Empty MONGO_URI must not shadow populated MONGODB_URL
    monkeypatch.setenv("MONGO_URI", "")
    monkeypatch.setenv("MONGODB_URL", "mongodb+srv://user:pass@fallback.example.net/")
    s_empty_primary = Settings()
    assert s_empty_primary.MONGODB_URL == "mongodb+srv://user:pass@fallback.example.net/"


@pytest.mark.asyncio
async def test_health_endpoint_checks_live_mongodb_ping(monkeypatch):
    from fastapi.responses import JSONResponse
    from app import main as main_mod

    monkeypatch.setattr(main_mod.db_manager, "using_fallback", False)

    # Healthy ping -> 200 dict
    healthy_client = MagicMock()
    healthy_client.admin.command = AsyncMock(return_value={"ok": 1})
    monkeypatch.setattr(main_mod, "get_client", lambda: healthy_client)
    res_ok = await main_mod.health()
    assert res_ok["status"] == "healthy"
    assert res_ok["connected"] is True

    # Failed ping -> 503 JSONResponse
    broken_client = MagicMock()
    broken_client.admin.command = AsyncMock(side_effect=RuntimeError("atlas unreachable"))
    monkeypatch.setattr(main_mod, "get_client", lambda: broken_client)
    res_fail = await main_mod.health()
    assert isinstance(res_fail, JSONResponse)
    assert res_fail.status_code == 503

    # Fallback mode in development -> 200 healthy; in production -> 503 unhealthy
    monkeypatch.setattr(main_mod.db_manager, "using_fallback", True)
    monkeypatch.setattr(main_mod.settings, "ENVIRONMENT", "development")
    res_dev_fb = await main_mod.health()
    assert res_dev_fb["status"] == "healthy"
    assert res_dev_fb["connected"] is True

    monkeypatch.setattr(main_mod.settings, "ENVIRONMENT", "production")
    res_prod_fb = await main_mod.health()
    assert isinstance(res_prod_fb, JSONResponse)
    assert res_prod_fb.status_code == 503


def test_mask_mongo_uri_redacts_credentials():
    from app.core.database import _mask_mongo_uri

    masked = _mask_mongo_uri("mongodb+srv://alice:s3cr3tPass@cluster0.mongodb.net/verifai")
    assert "alice" not in masked
    assert "s3cr3tPass" not in masked
    assert "cluster0.mongodb.net" in masked

