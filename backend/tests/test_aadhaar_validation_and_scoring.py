"""Automated tests for Verhoeff checksum verification, Aadhaar OCR parsing,
format/checksum separation, and explainable risk scoring in VerifAI.

All ID numbers used in these tests are synthetic test vectors and computed
Verhoeff examples (no real personal Aadhaar numbers are used).
"""

import os
import sys
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

# Ensure repo root and backend/ are importable
REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from ml.models.ocr_pipeline.extractor import OCRExtractor
from ml.models.ocr_pipeline.validator import (
    _VERHOEFF_D,
    _VERHOEFF_INV,
    _VERHOEFF_P,
    FieldValidator,
    compute_verhoeff_check_digit,
    verhoeff_checksum_valid,
)
from app.services.ml_service import MLService


# ---------------------------------------------------------------------------
# TASK 2: Verhoeff algorithm tables, check-digit computation, and edge cases
# ---------------------------------------------------------------------------

def test_verhoeff_tables_and_known_vectors():
    """Verify Verhoeff dihedral D5 tables against independent standard vectors."""
    assert len(_VERHOEFF_D) == 10
    assert len(_VERHOEFF_P) == 8
    assert len(_VERHOEFF_INV) == 10

    # Standard published Verhoeff test vectors (Wikipedia / Verhoeff 1969)
    assert compute_verhoeff_check_digit("236") == "3"
    assert verhoeff_checksum_valid("2363") is True
    assert verhoeff_checksum_valid("2364") is False

    assert compute_verhoeff_check_digit("142857") == "0"
    assert verhoeff_checksum_valid("1428570") is True
    assert verhoeff_checksum_valid("1428571") is False

    assert compute_verhoeff_check_digit("12345") == "1"
    assert verhoeff_checksum_valid("123451") is True
    assert verhoeff_checksum_valid("123452") is False


def test_verhoeff_12_digit_aadhaar_variants_and_errors():
    """Verify 12-digit validation on synthetic bases, transpositions, spaces, and invalid inputs."""
    base_11 = "49911866524"
    check = int(compute_verhoeff_check_digit(base_11))
    valid_12 = f"{base_11}{check}"

    assert len(valid_12) == 12
    assert verhoeff_checksum_valid(valid_12) is True

    # Spaced formatting (official XXXX XXXX XXXX style) should normalize cleanly
    spaced = f"{valid_12[:4]} {valid_12[4:8]} {valid_12[8:]}"
    padded = f"  {valid_12[:4]}  {valid_12[4:8]}  {valid_12[8:]}  "
    assert verhoeff_checksum_valid(spaced) is True
    assert verhoeff_checksum_valid(padded) is True

    # Single check-digit corruption must fail
    bad_check = (check + 1) % 10
    assert verhoeff_checksum_valid(f"{base_11}{bad_check}") is False

    # Adjacent digit transposition must fail (Verhoeff catches all adjacent transpositions)
    transposed = valid_12[:4] + valid_12[5] + valid_12[4] + valid_12[6:]
    if transposed != valid_12:
        assert verhoeff_checksum_valid(transposed) is False

    # Empty, whitespace, incomplete, non-numeric inputs
    assert verhoeff_checksum_valid("") is False
    assert verhoeff_checksum_valid("   ") is False
    assert verhoeff_checksum_valid("1234567890A2") is False
    assert verhoeff_checksum_valid("ABCD EFGH IJKL") is False
    assert verhoeff_checksum_valid(f"{valid_12[:4]}-{valid_12[4:8]}-{valid_12[8:]}") is False


def test_aadhaar_validator_separates_format_from_checksum():
    """Syntactically valid 12-digit Aadhaar failing Verhoeff must pass Format Validation
    and fail ONLY Algorithmic Checksum (no double counting)."""
    validator = FieldValidator()

    base_11 = "54851234567"
    valid_check = int(compute_verhoeff_check_digit(base_11))
    valid_aadhaar = f"{base_11}{valid_check}"
    invalid_check_aadhaar = f"{base_11}{(valid_check + 3) % 10}"

    valid_res = validator.validate({"aadhaar_number": f"{valid_aadhaar[:4]} {valid_aadhaar[4:8]} {valid_aadhaar[8:]}"}, "aadhaar")
    assert valid_res["format_valid"] is True
    assert valid_res["checksum_passed"] is True
    assert valid_res["validation_errors"] == []

    bad_cs_res = validator.validate({"aadhaar_number": f"{invalid_check_aadhaar[:4]} {invalid_check_aadhaar[4:8]} {invalid_check_aadhaar[8:]}"}, "aadhaar")
    assert bad_cs_res["format_valid"] is True
    assert bad_cs_res["format_errors"] == []
    assert bad_cs_res["checksum_passed"] is False
    assert len(bad_cs_res["validation_errors"]) == 1
    assert bad_cs_res["validation_errors"][0]["category"] == "checksum"

    # Bad length (< 12 digits) SHOULD fail format validation
    short_res = validator.validate({"aadhaar_number": "2345 6789"}, "aadhaar")
    assert short_res["format_valid"] is False
    assert len(short_res["format_errors"]) == 1
    assert short_res["format_errors"][0]["category"] == "format"


# ---------------------------------------------------------------------------
# TASK 1: OCR field parsing (12-digit, VID-16, ambiguity, masking, sides)
# ---------------------------------------------------------------------------

def test_extractor_skips_vid_and_preserves_ambiguous_digits():
    extractor = OCRExtractor()

    valid_11 = "34567891234"
    valid_12 = f"{valid_11}{compute_verhoeff_check_digit(valid_11)}"
    spaced_valid = f"{valid_12[:4]} {valid_12[4:8]} {valid_12[8:]}"

    # Case 1: Card containing BOTH 16-digit VID and 12-digit Aadhaar
    ocr_with_vid = [
        {"text": "Government of India", "confidence": 0.96},
        {"text": f"VID : 9123 4567 8901 2345", "confidence": 0.94},
        {"text": spaced_valid, "confidence": 0.95},
        {"text": "DOB: 01/01/1992", "confidence": 0.93},
    ]
    raw_vid = "\n".join(x["text"] for x in ocr_with_vid)
    meta = {}
    fields = extractor._parse_fields(raw_vid, "aadhaar", ocr_results=ocr_with_vid, ocr_meta=meta)
    assert fields.get("aadhaar_number") == spaced_valid
    assert meta["virtual_id"] == "9123 4567 8901 2345"
    assert meta["aadhaar_side"] == "front"

    # Case 2: Card with ONLY 16-digit VID (must NOT truncate first 12 digits as aadhaar_number)
    ocr_only_vid = [
        {"text": "Unique Identification Authority of India", "confidence": 0.95},
        {"text": "VID : 9123 4567 8901 2345", "confidence": 0.94},
    ]
    meta2 = {}
    fields2 = extractor._parse_fields("\n".join(x["text"] for x in ocr_only_vid), "aadhaar", ocr_results=ocr_only_vid, ocr_meta=meta2)
    assert "aadhaar_number" not in fields2
    assert meta2["virtual_id"] == "9123 4567 8901 2345"
    assert len(meta2["ocr_uncertainties"]) >= 1

    # Case 3: Ambiguous OCR token ('O'/'I') must NOT be silently coerced
    ocr_ambiguous = [
        {"text": "Government of India", "confidence": 0.90},
        {"text": "234O 567I 8901", "confidence": 0.72},
    ]
    meta3 = {}
    fields3 = extractor._parse_fields("\n".join(x["text"] for x in ocr_ambiguous), "aadhaar", ocr_results=ocr_ambiguous, ocr_meta=meta3)
    assert "aadhaar_number" not in fields3
    assert "234O 567I 8901" in meta3["ambiguous_aadhaar_tokens"]
    assert any("ambiguous" in note.lower() for note in meta3["ocr_uncertainties"])

    # Case 4: Masked & back-side Aadhaar detection
    ocr_back = [
        {"text": "Unique Identification Authority of India", "confidence": 0.92},
        {"text": "Address: S/O R K Sharma, Sector 14, Gurgaon 122001", "confidence": 0.91},
        {"text": "XXXX XXXX 1234", "confidence": 0.94},
        {"text": "help@uidai.gov.in 1947", "confidence": 0.90},
    ]
    meta4 = {}
    fields4 = extractor._parse_fields("\n".join(x["text"] for x in ocr_back), "aadhaar", ocr_results=ocr_back, ocr_meta=meta4)
    assert meta4["aadhaar_masked"] == "XXXX XXXX 1234"
    assert meta4["aadhaar_side"] == "back"


# ---------------------------------------------------------------------------
# TASK 3, 4, 5: Independent evaluation, explainable risk scoring & verdicts
# ---------------------------------------------------------------------------

def _make_ml_service(forgery_out, cls_out):
    ml_svc = MLService()
    ml_svc.forgery_detector = MagicMock()
    ml_svc.forgery_detector.predict.return_value = forgery_out
    ml_svc.classifier = MagicMock()
    ml_svc.classifier.classify.return_value = cls_out
    ml_svc._models_loaded = True
    return ml_svc


@pytest.mark.asyncio
async def test_checksum_failure_alone_does_not_force_78_fake():
    """Reproduces the original bug scenario:
    OCR Extraction PASS + Visual Tampering PASS (0.05) + Format PASS + Checksum FAIL.
    Must NOT produce risk 78/100 or verdict FAKE."""
    base_11 = "61234567891"
    bad_check = (int(compute_verhoeff_check_digit(base_11)) + 1) % 10
    bad_aadhaar = f"{base_11}{bad_check}"
    spaced_bad = f"{bad_aadhaar[:4]} {bad_aadhaar[4:8]} {bad_aadhaar[8:]}"

    fake_ocr = {
        "fields": {"aadhaar_number": spaced_bad, "dob": "15/08/1995", "gender": "Male"},
        "raw_text": f"Government of India Unique Identification Authority of India {spaced_bad} DOB 15/08/1995 Male",
        "ocr_results": [
            {"text": "Government of India", "confidence": 0.96},
            {"text": spaced_bad, "confidence": 0.94},
        ],
        "ocr_available": True,
        "validation": FieldValidator().validate({"aadhaar_number": spaced_bad, "dob": "15/08/1995", "gender": "Male"}, "aadhaar"),
        "text_anomalies": [],
        "ocr_meta": {
            "overall_confidence": 0.95,
            "field_confidences": {"aadhaar_number": 0.94},
            "aadhaar_side": "front",
            "virtual_id": None,
            "aadhaar_masked": False,
            "ambiguous_aadhaar_tokens": [],
            "truncated_aadhaar_tokens": [],
            "ocr_uncertainties": [],
        },
    }
    fake_forgery = {"forgery_score": 0.05, "fraud_indicators": []}
    fake_cls = {"document_type": "aadhaar", "confidence": 0.92, "all_scores": {"aadhaar": 0.92}}

    ml_svc = _make_ml_service(fake_forgery, fake_cls)
    with patch("app.services.ml_service.ocr_service.extract_fields", new=AsyncMock(return_value=fake_ocr)):
        out = await ml_svc.analyze_document("dummy.png", document_type_hint="aadhaar")

    summary = out["assessment_summary"]
    assert out["verdict"] == "suspicious"  # Flagged for Manual Review, NOT "fake"
    assert summary["outcome_label"] == "Flagged for Manual Review"
    assert summary["risk_score_percent"] < 55.0  # Was hardcoded 78.0 before fix!
    assert summary["format_status"] == "pass"     # Format must NOT fail when only checksum failed
    assert summary["checksum_status"] == "fail"
    assert summary["tampering_status"] == "pass"
    assert summary["manual_review_recommended"] is True
    # Checksum must NOT be duplicated as ocr_text_anomaly
    assert not any(ind.get("type") == "ocr_text_anomaly" for ind in out["fraud_indicators"])


@pytest.mark.asyncio
async def test_low_ocr_confidence_checksum_failure_returns_inconclusive():
    """Low OCR confidence (< 0.85) + checksum failure must report INCONCLUSIVE
    and uncertain checksum rather than classifying an authentic document as forged."""
    base_11 = "72345678912"
    bad_check = (int(compute_verhoeff_check_digit(base_11)) + 2) % 10
    spaced_bad = f"{base_11[:4]} {base_11[4:8]} {base_11[8:]}{bad_check}"

    fake_ocr = {
        "fields": {"aadhaar_number": spaced_bad, "dob": "12/03/1990"},
        "raw_text": f"Government of India Unique Identification Authority {spaced_bad}",
        "ocr_results": [{"text": spaced_bad, "confidence": 0.68}],
        "ocr_available": True,
        "validation": FieldValidator().validate({"aadhaar_number": spaced_bad, "dob": "12/03/1990"}, "aadhaar"),
        "text_anomalies": [],
        "ocr_meta": {
            "overall_confidence": 0.72,
            "field_confidences": {"aadhaar_number": 0.68},
            "aadhaar_side": "front",
            "virtual_id": None,
            "aadhaar_masked": False,
            "ambiguous_aadhaar_tokens": [],
            "truncated_aadhaar_tokens": [],
            "ocr_uncertainties": [],
        },
    }
    fake_forgery = {"forgery_score": 0.04, "fraud_indicators": []}
    fake_cls = {"document_type": "aadhaar", "confidence": 0.90, "all_scores": {"aadhaar": 0.90}}

    ml_svc = _make_ml_service(fake_forgery, fake_cls)
    with patch("app.services.ml_service.ocr_service.extract_fields", new=AsyncMock(return_value=fake_ocr)):
        out = await ml_svc.analyze_document("dummy.png", document_type_hint="aadhaar")

    summary = out["assessment_summary"]
    assert out["verdict"] == "inconclusive"
    assert summary["checksum_status"] == "uncertain"
    assert summary["risk_score_percent"] < 30.0
    assert summary["manual_review_recommended"] is True


@pytest.mark.asyncio
async def test_valid_aadhaar_and_multi_indicator_high_risk():
    """Confirm valid Aadhaar reaches authentic-looking low risk, while multiple
    independent failures (tampering + mismatch + checksum) still reach high risk FAKE."""
    base_11 = "83456789123"
    good_aadhaar = f"{base_11}{compute_verhoeff_check_digit(base_11)}"
    spaced_good = f"{good_aadhaar[:4]} {good_aadhaar[4:8]} {good_aadhaar[8:]}"

    good_ocr = {
        "fields": {"aadhaar_number": spaced_good, "dob": "10/10/1991", "gender": "Female"},
        "raw_text": f"Government of India Unique Identification Authority of India {spaced_good}",
        "ocr_results": [{"text": spaced_good, "confidence": 0.96}],
        "ocr_available": True,
        "validation": FieldValidator().validate({"aadhaar_number": spaced_good, "dob": "10/10/1991", "gender": "Female"}, "aadhaar"),
        "text_anomalies": [],
        "ocr_meta": {
            "overall_confidence": 0.96,
            "field_confidences": {"aadhaar_number": 0.96},
            "aadhaar_side": "front",
            "virtual_id": None,
            "aadhaar_masked": False,
            "ambiguous_aadhaar_tokens": [],
            "truncated_aadhaar_tokens": [],
            "ocr_uncertainties": [],
        },
    }
    ml_svc = _make_ml_service(
        {"forgery_score": 0.05, "fraud_indicators": []},
        {"document_type": "aadhaar", "confidence": 0.95, "all_scores": {"aadhaar": 0.95}},
    )
    with patch("app.services.ml_service.ocr_service.extract_fields", new=AsyncMock(return_value=good_ocr)):
        out_clean = await ml_svc.analyze_document("clean.png", document_type_hint="aadhaar")

    assert out_clean["verdict"] == "authentic"
    assert out_clean["assessment_summary"]["outcome_label"] == "Authentic-Looking (Low Risk)"
    assert "does not query UIDAI" in out_clean["assessment_summary"]["verdict_reason"]
    assert out_clean["assessment_summary"]["risk_score_percent"] < 10.0

    # Multi-indicator severe case (checksum fail + low keyword match + visual tampering 0.70)
    bad_aadhaar = f"{base_11}{(int(compute_verhoeff_check_digit(base_11)) + 4) % 10}"
    spaced_bad = f"{bad_aadhaar[:4]} {bad_aadhaar[4:8]} {bad_aadhaar[8:]}"
    bad_ocr = {
        **good_ocr,
        "fields": {"aadhaar_number": spaced_bad},
        "raw_text": "random grocery invoice text exceeding sixty characters total store receipt $99.00",
        "validation": FieldValidator().validate({"aadhaar_number": spaced_bad}, "aadhaar"),
    }
    ml_svc_bad = _make_ml_service(
        {"forgery_score": 0.70, "fraud_indicators": [{"type": "deep_visual_tampering", "detected": True, "score": 0.70}]},
        {"document_type": "aadhaar", "confidence": 0.15, "all_scores": {"aadhaar": 0.15}},
    )
    with patch("app.services.ml_service.ocr_service.extract_fields", new=AsyncMock(return_value=bad_ocr)):
        out_fake = await ml_svc_bad.analyze_document("tampered.png", document_type_hint="aadhaar")

    assert out_fake["verdict"] == "fake"
    assert out_fake["assessment_summary"]["risk_score_percent"] >= 55.0
