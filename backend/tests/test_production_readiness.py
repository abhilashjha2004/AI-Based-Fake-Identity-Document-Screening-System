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

    # Surrounding quotes, KEY= prefix, and unescaped password characters are normalized safely
    monkeypatch.setenv("MONGO_URI", '"MONGO_URI=mongodb+srv://alice:p@ss#1@cluster.example.net/verifai"')
    s_norm = Settings()
    assert s_norm.MONGODB_URL == "mongodb+srv://alice:p%40ss%231@cluster.example.net/verifai"

    # Placeholder/invalid value in one alias does not shadow valid URI in the other
    monkeypatch.setenv("MONGO_URI", "your-mongo-uri-here")
    monkeypatch.setenv("MONGODB_URL", "mongodb+srv://alice:pass@cluster.example.net/verifai")
    s_skip_bad = Settings()
    assert s_skip_bad.MONGODB_URL == "mongodb+srv://alice:pass@cluster.example.net/verifai"


@pytest.mark.asyncio
async def test_health_endpoint_checks_live_mongodb_ping(monkeypatch):
    from fastapi.responses import JSONResponse
    from app import main as main_mod
    from app.core import database as db_mod

    monkeypatch.setattr(main_mod.ml_service, "_models_loaded", True)
    monkeypatch.setattr(db_mod.db_manager, "using_fallback", False)
    monkeypatch.setattr(db_mod.db_manager, "indexes_initialized", True)

    # Healthy ping -> /health and /health/ready return 200 healthy/ready
    healthy_client = MagicMock()
    healthy_client.admin.command = AsyncMock(return_value={"ok": 1})
    monkeypatch.setattr(db_mod, "get_client", lambda: healthy_client)
    res_ok = await main_mod.health()
    assert res_ok["status"] == "healthy"
    assert res_ok["connected"] is True
    ready_ok = await main_mod.health_ready()
    assert ready_ok["status"] == "ready"
    assert ready_ok["connected"] is True

    # Failed ping -> /health reports degraded (connected=False) and /health/ready returns 503
    broken_client = MagicMock()
    broken_client.admin.command = AsyncMock(side_effect=RuntimeError("atlas unreachable"))
    monkeypatch.setattr(db_mod, "get_client", lambda: broken_client)
    res_deg = await main_mod.health()
    assert res_deg["status"] == "degraded"
    assert res_deg["connected"] is False
    assert res_deg["error_type"] == "RuntimeError"
    ready_fail = await main_mod.health_ready()
    assert isinstance(ready_fail, JSONResponse)
    assert ready_fail.status_code == 503

    # Fallback mode in development -> /health & /health/ready return 200; in production -> degraded & 503
    monkeypatch.setattr(db_mod.db_manager, "using_fallback", True)
    monkeypatch.setattr(db_mod.settings, "ENVIRONMENT", "development")
    res_dev_fb = await main_mod.health()
    assert res_dev_fb["status"] == "healthy"
    assert res_dev_fb["connected"] is True
    ready_dev_fb = await main_mod.health_ready()
    assert ready_dev_fb["status"] == "ready"

    monkeypatch.setattr(db_mod.settings, "ENVIRONMENT", "production")
    res_prod_fb = await main_mod.health()
    assert res_prod_fb["status"] == "degraded"
    assert res_prod_fb["connected"] is False
    ready_prod_fb = await main_mod.health_ready()
    assert isinstance(ready_prod_fb, JSONResponse)
    assert ready_prod_fb.status_code == 503

    # /health stays bounded below Render's 5s probe timeout even when Atlas ping stalls
    observed_timeouts = []

    async def slow_ping(timeout_seconds: float = 10.0):
        observed_timeouts.append(timeout_seconds)
        return {
            "connected": False,
            "database": "mongodb (unreachable)",
            "database_name": "verifai",
            "error_type": "TimeoutError",
        }

    monkeypatch.setattr(main_mod, "ping_database", slow_ping)
    res_fast = await main_mod.health()
    assert res_fast["status"] == "degraded"
    assert observed_timeouts == [2.5]

    # Atlas TLS Network Access block produces a safe, non-credential diagnostic tag
    from pymongo.errors import ServerSelectionTimeoutError

    tls_err = ServerSelectionTimeoutError(
        "SSL handshake failed: shard-00-00.mongodb.net:27017: [SSL: TLSV1_ALERT_INTERNAL_ERROR] tlsv1 alert internal error"
    )
    tag = db_mod._format_safe_error(tls_err)
    assert "AtlasTLSBlocked_CheckNetworkAccess" in tag
    assert "mongodb+srv" not in tag


def test_mask_mongo_uri_redacts_credentials():
    from app.core.database import _mask_mongo_uri

    masked = _mask_mongo_uri("mongodb+srv://alice:s3cr3tPass@cluster0.mongodb.net/verifai")
    assert "alice" not in masked
    assert "s3cr3tPass" not in masked
    assert "cluster0.mongodb.net" in masked


@pytest.mark.asyncio
async def test_init_db_retries_and_production_never_hides_outage(monkeypatch):
    from app.core import database as db_mod

    monkeypatch.setattr(db_mod.db_manager, "client", None)
    monkeypatch.setattr(db_mod.db_manager, "db", None)
    monkeypatch.setattr(db_mod.db_manager, "using_fallback", False)
    monkeypatch.setattr(db_mod.db_manager, "indexes_initialized", False)
    monkeypatch.setattr(db_mod.db_manager, "last_error", None)
    monkeypatch.setattr(db_mod.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(db_mod.settings, "MONGODB_URL", "mongodb+srv://u:p@cluster.example.net/verifai")

    ping_calls = {"count": 0}

    async def failing_ping(*args, **kwargs):
        ping_calls["count"] += 1
        raise RuntimeError("transient network failure")

    fake_client = MagicMock()
    fake_client.admin.command = failing_ping
    fake_client.__getitem__ = MagicMock(return_value=MagicMock())
    fake_client.close = AsyncMock()
    monkeypatch.setattr(db_mod, "AsyncMongoClient", MagicMock(return_value=fake_client))
    monkeypatch.setattr(db_mod.asyncio, "sleep", AsyncMock())

    await db_mod.init_db(max_attempts=2)
    assert ping_calls["count"] == 2
    assert db_mod.db_manager.using_fallback is False
    assert db_mod.db_manager.last_error == "RuntimeError"


def test_cors_authz_and_invalid_upload_rejection(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    import app.main as main_module
    from app.core.database import db_manager, get_db
    from app.core.local_db import LocalMongoDatabase
    from app.services.storage_service import storage_service

    fake_db = LocalMongoDatabase(storage_path=tmp_path / "cors_db.json")
    orig_base = storage_service.base_dir
    storage_service.base_dir = tmp_path / "uploads"
    storage_service.base_dir.mkdir(parents=True, exist_ok=True)

    async def noop(*args, **kwargs):
        return None

    monkeypatch.setattr(main_module, "init_db", noop)
    monkeypatch.setattr(main_module, "close_mongo_connection", noop)
    monkeypatch.setattr(main_module, "get_database", lambda: fake_db)
    monkeypatch.setattr(db_manager, "using_fallback", True)
    monkeypatch.setattr(db_manager, "db", fake_db)

    async def override_get_db():
        yield fake_db

    main_module.app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(main_module.app) as client:
            # CORS preflight passes for both configured Vercel origins
            for origin in (
                "https://verifai-puce.vercel.app",
                "https://verifai-dw530f2sb-abhilashjha2004-5226s-projects.vercel.app",
            ):
                opt = client.options(
                    "/api/v1/auth/login",
                    headers={"Origin": origin, "Access-Control-Request-Method": "POST"},
                )
                assert opt.status_code == 200
                assert opt.headers.get("access-control-allow-origin") == origin

            # Untrusted third-party origin must NOT receive allow-origin
            evil_opt = client.options(
                "/api/v1/auth/login",
                headers={"Origin": "https://evil-origin.example.com", "Access-Control-Request-Method": "POST"},
            )
            assert evil_opt.headers.get("access-control-allow-origin") is None

            # Unauthorized protected route must return 401
            assert client.get("/api/v1/documents/").status_code == 401

            # Invalid file upload MIME type returns 415
            tok = client.post("/api/v1/auth/demo", json={"role": "user"}).json()["access_token"]
            bad_up = client.post(
                "/api/v1/documents/upload",
                headers={"Authorization": f"Bearer {tok}"},
                files={"file": ("bad.txt", b"plain text not an ID", "text/plain")},
            )
            assert bad_up.status_code == 415
    finally:
        main_module.app.dependency_overrides.clear()
        storage_service.base_dir = orig_base


def test_real_local_mongodb_end_to_end(tmp_path, monkeypatch):
    """Run real end-to-end integration against local MongoDB on 27017 if available."""
    import io
    from PIL import Image, ImageDraw, ImageFont
    from pymongo import MongoClient
    from fastapi.testclient import TestClient
    import app.main as main_module
    from app.core.database import db_manager, settings
    from app.services.storage_service import storage_service
    from ml.models.ocr_pipeline.validator import compute_verhoeff_check_digit

    try:
        sync_probe = MongoClient("mongodb://localhost:27017", serverSelectionTimeoutMS=1500)
        sync_probe.admin.command("ping")
    except Exception:
        pytest.skip("Local MongoDB server not reachable on localhost:27017")

    test_db_name = "verifai_pytest_integration"
    sync_probe.drop_database(test_db_name)

    orig_base = storage_service.base_dir
    orig_url = settings.MONGODB_URL
    orig_name = settings.MONGODB_DB_NAME
    orig_env = settings.ENVIRONMENT
    storage_service.base_dir = tmp_path / "mongo_uploads"
    storage_service.base_dir.mkdir(parents=True, exist_ok=True)

    monkeypatch.setattr(settings, "MONGODB_URL", "mongodb://localhost:27017")
    monkeypatch.setattr(settings, "MONGODB_DB_NAME", test_db_name)
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    db_manager.client = None
    db_manager.db = None
    db_manager.using_fallback = False
    db_manager.indexes_initialized = False

    try:
        with TestClient(main_module.app) as client:
            h = client.get("/health")
            assert h.status_code == 200
            assert h.json()["database"] == "mongodb"
            assert h.json()["connected"] is True

            r = client.get("/health/ready")
            assert r.status_code == 200
            assert r.json()["status"] == "ready"

            reg = client.post(
                "/api/v1/auth/register",
                json={
                    "email": "mongo_e2e@example.com",
                    "username": "mongo_e2e_op",
                    "full_name": "Mongo E2E Tester",
                    "password": "StrongPassword123!",
                },
            )
            assert reg.status_code == 201
            login = client.post(
                "/api/v1/auth/login",
                data={"username": "mongo_e2e@example.com", "password": "StrongPassword123!"},
            )
            assert login.status_code == 200
            headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

            base_11 = "49911866524"
            aadhaar_num = f"{base_11}{compute_verhoeff_check_digit(base_11)}"
            spaced = f"{aadhaar_num[:4]} {aadhaar_num[4:8]} {aadhaar_num[8:]}"
            card = Image.new("RGB", (800, 460), (248, 250, 252))
            draw = ImageDraw.Draw(card)
            font = ImageFont.load_default(size=26)
            draw.text((40, 40), f"GOVERNMENT OF INDIA\nUNIQUE IDENTIFICATION AUTHORITY\nTest User\nDOB: 01/01/1995\nMale\n{spaced}", fill=(15, 23, 42), font=font, spacing=12)
            buf = io.BytesIO()
            card.save(buf, format="JPEG", quality=92)
            buf.seek(0)

            up = client.post(
                "/api/v1/documents/upload",
                headers=headers,
                data={"document_type": "aadhaar"},
                files={"file": ("mongo_aadhaar.jpg", buf, "image/jpeg")},
            )
            assert up.status_code == 201
            doc_id = up.json()["id"]

            scr = client.post(f"/api/v1/screening/analyze?doc_id={doc_id}", headers=headers)
            assert scr.status_code == 200
            assert scr.json()["ocr_fields"].get("aadhaar_number") == spaced

            hist = client.get("/api/v1/screening/history", headers=headers)
            assert hist.status_code == 200
            assert hist.json()["total"] == 1

            stats = client.get("/api/v1/screening/stats", headers=headers)
            assert stats.status_code == 200
            assert stats.json()["total"] == 1

            assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers).status_code == 204
            assert client.get("/api/v1/screening/history", headers=headers).json()["total"] == 0
    finally:
        sync_probe.drop_database(test_db_name)
        sync_probe.close()
        storage_service.base_dir = orig_base
        monkeypatch.setattr(settings, "MONGODB_URL", orig_url)
        monkeypatch.setattr(settings, "MONGODB_DB_NAME", orig_name)
        monkeypatch.setattr(settings, "ENVIRONMENT", orig_env)
        db_manager.client = None
        db_manager.db = None
        db_manager.using_fallback = False
        db_manager.indexes_initialized = False


def test_upload_mime_aliases_empty_oversized_and_cors_on_server_errors(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    import app.main as main_module
    from app.core.database import db_manager, get_db, settings
    from app.core.local_db import LocalMongoDatabase
    from app.services.storage_service import storage_service

    fake_db = LocalMongoDatabase(storage_path=tmp_path / "upload_err_db.json")
    orig_base = storage_service.base_dir
    storage_service.base_dir = tmp_path / "uploads"
    storage_service.base_dir.mkdir(parents=True, exist_ok=True)

    async def noop(*args, **kwargs):
        return None

    monkeypatch.setattr(main_module, "init_db", noop)
    monkeypatch.setattr(main_module, "close_mongo_connection", noop)
    monkeypatch.setattr(main_module, "get_database", lambda: fake_db)
    monkeypatch.setattr(db_manager, "using_fallback", True)
    monkeypatch.setattr(db_manager, "db", fake_db)
    monkeypatch.setattr(settings, "MAX_FILE_SIZE_MB", 1)

    async def override_get_db():
        yield fake_db

    main_module.app.dependency_overrides[get_db] = override_get_db
    origin = "https://verifai-puce.vercel.app"
    try:
        with TestClient(main_module.app, raise_server_exceptions=False) as client:
            tok = client.post("/api/v1/auth/demo", json={"role": "user"}).json()["access_token"]
            headers = {"Authorization": f"Bearer {tok}", "Origin": origin}

            # Alias MIME image/jpg succeeds cleanly with CORS header
            res_jpg = client.post(
                "/api/v1/documents/upload",
                headers=headers,
                data={"document_type": "aadhaar"},
                files={"file": ("card.jpg", b"\xff\xd8\xff\xe0" + b"0" * 64, "image/jpg")},
            )
            assert res_jpg.status_code == 201
            assert res_jpg.headers.get("access-control-allow-origin") == origin

            # application/octet-stream with .png extension succeeds cleanly
            res_oct = client.post(
                "/api/v1/documents/upload",
                headers=headers,
                data={"document_type": "pan"},
                files={"file": ("pan.png", b"\x89PNG\r\n\x1a\n" + b"0" * 64, "application/octet-stream")},
            )
            assert res_oct.status_code == 201

            # Empty upload returns 400 with CORS header
            res_empty = client.post(
                "/api/v1/documents/upload",
                headers=headers,
                files={"file": ("empty.png", b"", "image/png")},
            )
            assert res_empty.status_code == 400
            assert res_empty.headers.get("access-control-allow-origin") == origin

            # Oversized upload returns 413 with CORS header
            res_big = client.post(
                "/api/v1/documents/upload",
                headers=headers,
                files={"file": ("huge.jpg", b"\xff\xd8\xff\xe0" + b"x" * (1024 * 1024 + 32), "image/jpeg")},
            )
            assert res_big.status_code == 413
            assert res_big.headers.get("access-control-allow-origin") == origin

            # Unexpected internal RuntimeError in persist_blob still includes CORS header & cleans disk
            async def boom(*args, **kwargs):
                raise RuntimeError("simulated unexpected storage failure")

            before_files = set(storage_service.base_dir.rglob("*"))
            monkeypatch.setattr(storage_service, "persist_blob", boom)
            res_err = client.post(
                "/api/v1/documents/upload",
                headers=headers,
                files={"file": ("card2.jpg", b"\xff\xd8\xff\xe0" + b"0" * 64, "image/jpeg")},
            )
            assert res_err.status_code == 500
            assert res_err.headers.get("access-control-allow-origin") == origin
            after_files = {p for p in storage_service.base_dir.rglob("*") if p.is_file()}
            before_file_only = {p for p in before_files if p.is_file()}
            assert after_files == before_file_only
    finally:
        main_module.app.dependency_overrides.clear()
        storage_service.base_dir = orig_base


@pytest.mark.asyncio
async def test_single_flight_ml_semaphore_and_large_4000x3000_screening(tmp_path):
    from PIL import Image, ImageDraw, ImageFont
    from app.services.ml_service import ml_service
    from ml.models.ocr_pipeline.validator import compute_verhoeff_check_digit

    base11 = "49911866524"
    num = f"{base11}{compute_verhoeff_check_digit(base11)}"
    spaced = f"{num[:4]} {num[4:8]} {num[8:]}"
    card_path = tmp_path / "large_aadhaar_4000x3000.jpg"
    img = Image.new("RGB", (4000, 3000), (248, 250, 252))
    draw = ImageDraw.Draw(img)
    draw.text(
        (200, 200),
        f"GOVERNMENT OF INDIA\nUNIQUE IDENTIFICATION AUTHORITY\nTest Operator\nDOB: 01/01/1995\nMale\n{spaced}",
        fill=(15, 23, 42),
        font=ImageFont.load_default(size=90),
        spacing=20,
    )
    img.save(card_path, format="JPEG", quality=92)

    ml_service.load_models()
    out = await ml_service.analyze_document(str(card_path), document_type_hint="aadhaar")
    assert out["document_type"] == "aadhaar"
    assert out["verdict"] == "authentic"
    assert out["ocr_fields"].get("aadhaar_number") == spaced

