import io
from pathlib import Path
import sys
import uuid

from fastapi.testclient import TestClient
from PIL import Image

_BACKEND_DIR = Path(__file__).resolve().parents[1]
_REPO_ROOT = _BACKEND_DIR.parent
for p in (str(_BACKEND_DIR), str(_REPO_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from app.core.database import get_db
from app.core.local_db import LocalMongoDatabase
from app.main import app
from app.models.user import UserRole
from app.services.storage_service import storage_service
from ml.models.document_classifier.classifier import DocumentClassifier
from ml.models.forgery_detector.model import ForgeryDetectionPipeline
from ml.models.ocr_pipeline.validator import FieldValidator, compute_icao_check_digit, verhoeff_checksum_valid


def _make_verhoeff_aadhaar(prefix_11: str) -> str:
    for d in "0123456789":
        candidate = prefix_11 + d
        if verhoeff_checksum_valid(candidate):
            return f"{candidate[:4]} {candidate[4:8]} {candidate[8:12]}"
    raise AssertionError("Failed to construct valid Verhoeff Aadhaar")


def test_aadhaar_verhoeff_validation():
    validator = FieldValidator()
    valid_aadhaar = _make_verhoeff_aadhaar("48291049892")
    assert validator.validate_aadhaar(valid_aadhaar) is True

    bad_last = str((int(valid_aadhaar[-1]) + 1) % 10)
    assert validator.validate_aadhaar(valid_aadhaar[:-1] + bad_last) is False
    assert validator.validate_aadhaar(_make_verhoeff_aadhaar("01234567890")) is False
    assert validator.validate_aadhaar(_make_verhoeff_aadhaar("11234567890")) is False


def test_pan_and_cross_field_validation():
    validator = FieldValidator()
    assert validator.validate_pan("ABCPS1234F") is True
    assert validator.validate_pan("INVALID123") is False

    res = validator.validate({"pan_number": "ABCPK1234F", "name": "Rahul Sharma", "dob": "14/08/1992"}, "pan")
    assert res["is_valid"] is False
    assert any(err["field"] == "pan_number" for err in res["validation_errors"])

    res_ok = validator.validate({"pan_number": "ABCPS1234F", "name": "Rahul Sharma", "dob": "14/08/1992"}, "pan")
    assert res_ok["is_valid"] is True


def test_passport_mrz_and_other_validators():
    validator = FieldValidator()
    doc_num = "A1234567"
    mrz_doc_field = f"{doc_num}<"
    chk = compute_icao_check_digit(mrz_doc_field)
    line1 = "P<INDSHARMA<<RAHUL<<<<<<<<<<<<<<<<<<<<<<<<<<"
    line2 = f"{mrz_doc_field}{chk}IND9208145M3001012<<<<<<<<<<<<<<<0"

    res = validator.validate({"passport_number": doc_num, "mrz": f"{line1}\n{line2}"}, "passport")
    assert res["is_valid"] is True
    assert res["checksum_passed"] is True

    bad_line2 = f"{mrz_doc_field}{(chk + 1) % 10}IND9208145M3001012<<<<<<<<<<<<<<<0"
    res_bad = validator.validate({"passport_number": doc_num, "mrz": f"{line1}\n{bad_line2}"}, "passport")
    assert res_bad["is_valid"] is False
    assert res_bad["checksum_passed"] is False

    assert validator.validate_voter_id("ABC1234567") is True
    assert validator.validate_dl("DL01 20190012345") is True


def test_classifier_and_forgery_pipeline(tmp_path):
    clean_img = tmp_path / "clean_aadhaar.jpg"
    Image.new("RGB", (600, 380), color=(240, 244, 248)).save(clean_img, format="JPEG", quality=92)

    clf = DocumentClassifier()
    cls_res = clf.classify(str(clean_img), ocr_text="Government of India UIDAI Aadhaar 4829 1049 8921")
    assert cls_res["document_type"] == "aadhaar"
    assert 0.0 < cls_res["confidence"] <= 1.0

    pipeline = ForgeryDetectionPipeline()
    clean_pred = pipeline.predict(str(clean_img))
    assert clean_pred["forgery_score"] < 0.35

    tampered_png = tmp_path / "edited.png"
    from PIL.PngImagePlugin import PngInfo
    meta = PngInfo()
    meta.add_text("Software", "Adobe Photoshop CC 2024")
    Image.new("RGB", (600, 380), color=(240, 244, 248)).save(tampered_png, format="PNG", pnginfo=meta)

    tampered_pred = pipeline.predict(str(tampered_png))
    assert any(ind["type"] == "metadata_software_anomaly" and ind["detected"] for ind in tampered_pred["fraud_indicators"])
    assert tampered_pred["forgery_score"] > clean_pred["forgery_score"]


def test_ansh_ml_module_integration():
    pipeline = ForgeryDetectionPipeline()
    mod = pipeline._classical_module
    assert mod is not None
    import numpy as np
    rng = np.random.default_rng(0)
    card = mod.synth_card(rng, fake=True)
    assert card.size == (320, 200)
    resized = card.convert("RGB").resize(mod.SIZE)
    assert mod.ela_features(resized).shape == (12,)
    assert mod.fft_features(resized).shape == (8,)
    assert mod.colour_features(resized).shape == (6,)


def test_full_auth_upload_screen_rescreen_delete_flow(tmp_path, monkeypatch):
    import app.main as main_module

    fake_db = LocalMongoDatabase(storage_path=tmp_path / "local_db.json")
    orig_base_dir = storage_service.base_dir
    storage_service.base_dir = tmp_path / "uploads"
    storage_service.base_dir.mkdir(parents=True, exist_ok=True)

    async def noop():
        return None

    from app.core.database import db_manager

    monkeypatch.setattr(main_module, "init_db", noop)
    monkeypatch.setattr(main_module, "close_mongo_connection", noop)
    monkeypatch.setattr(main_module, "get_database", lambda: fake_db)
    monkeypatch.setattr(db_manager, "using_fallback", True)
    monkeypatch.setattr(db_manager, "db", fake_db)

    async def override_get_db():
        yield fake_db

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            health_res = client.get("/health")
            assert health_res.status_code == 200
            assert health_res.json()["status"] == "healthy"

            # Demo login (Operator + Admin)
            demo_res = client.post("/api/v1/auth/demo", json={"role": "user"})
            assert demo_res.status_code == 200
            demo_headers = {"Authorization": f"Bearer {demo_res.json()['access_token']}"}
            assert client.get("/api/v1/auth/me", headers=demo_headers).json()["email"] == "demo@example.com"

            demo_admin_res = client.post("/api/v1/auth/demo", json={"role": "admin"})
            assert demo_admin_res.status_code == 200
            demo_admin_headers = {"Authorization": f"Bearer {demo_admin_res.json()['access_token']}"}
            assert client.get("/api/v1/admin/stats", headers=demo_admin_headers).status_code == 200

            reg_res = client.post(
                "/api/v1/auth/register",
                json={
                    "email": "operator@example.com",
                    "username": "operator_01",
                    "full_name": "Test Operator",
                    "password": "StrongPassword123!",
                },
            )
            assert reg_res.status_code == 201
            user_id = reg_res.json()["id"]

            login_res = client.post(
                "/api/v1/auth/login",
                data={"username": "operator@example.com", "password": "StrongPassword123!"},
            )
            assert login_res.status_code == 200
            headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

            img_bytes = io.BytesIO()
            from PIL import ImageDraw, ImageFont
            card = Image.new("RGB", (700, 420), color=(248, 250, 252))
            draw = ImageDraw.Draw(card)
            try:
                font = ImageFont.truetype("arial.ttf", 24)
            except Exception:
                font = ImageFont.load_default()
            valid_aadhaar = _make_verhoeff_aadhaar("48291049892")
            draw.text((40, 35), "GOVERNMENT OF INDIA", fill=(15, 23, 42), font=font)
            draw.text((40, 85), "Rahul Kumar", fill=(15, 23, 42), font=font)
            draw.text((40, 135), "DOB: 14/08/1992", fill=(15, 23, 42), font=font)
            draw.text((40, 185), "Gender: Male", fill=(15, 23, 42), font=font)
            draw.text((40, 245), valid_aadhaar, fill=(15, 23, 42), font=font)
            card.save(img_bytes, format="JPEG", quality=92)
            img_bytes.seek(0)

            up_res = client.post(
                "/api/v1/documents/upload",
                headers=headers,
                data={"document_type": "aadhaar"},
                files={"file": ("sample_aadhaar.jpg", img_bytes, "image/jpeg")},
            )
            assert up_res.status_code == 201
            doc_id = up_res.json()["id"]

            scr_res = client.post(f"/api/v1/screening/analyze?doc_id={doc_id}", headers=headers)
            assert scr_res.status_code == 200
            scr_data = scr_res.json()
            first_result_id = scr_data["id"]
            assert scr_data["ocr_fields"].get("aadhaar_number") == valid_aadhaar
            assert scr_data["ocr_validation_score"] == 1.0
            assert any(
                ind["type"] == "algorithmic_checksum" and ind["detected"] is False
                for ind in scr_data["fraud_indicators"]
            )

            rescr_res = client.post(
                "/api/v1/screening/analyze",
                headers=headers,
                json={"document_id": doc_id},
            )
            assert rescr_res.status_code == 200
            assert rescr_res.json()["id"] == first_result_id

            assert client.get(f"/api/v1/screening/result/{first_result_id}", headers=headers).status_code == 200
            assert client.get(f"/api/v1/screening/result/{doc_id}", headers=headers).status_code == 200
            assert client.get("/api/v1/screening/history", headers=headers).json()["total"] == 1
            assert client.get("/api/v1/screening/stats", headers=headers).status_code == 200
            assert client.get(f"/api/v1/documents/{doc_id}/file", headers=headers).status_code == 200

            assert client.get("/api/v1/admin/stats", headers=headers).status_code == 403
            await_col = fake_db["users"]
            await_col._db.collections["users"][user_id]["role"] = UserRole.ADMIN.value
            admin_stats = client.get("/api/v1/admin/stats", headers=headers)
            assert admin_stats.status_code == 200
            assert admin_stats.json()["total_documents"] == 1

            assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers).status_code == 204
            assert client.get(f"/api/v1/screening/result/{first_result_id}", headers=headers).status_code == 404
    finally:
        app.dependency_overrides.clear()
        storage_service.base_dir = orig_base_dir
