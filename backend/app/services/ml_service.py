# ====================================================
# Owner: Sumit Kumar Barnwal
# File: backend/app/services/ml_service.py
# Responsibilities: Bridge between API and ML modules
# ====================================================

import asyncio
import logging
from pathlib import Path
import sys
import time
from typing import Any, Dict, List, Optional

_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from app.core.config import settings
from app.models.screening_result import Verdict
from app.services.ocr_service import ocr_service
from ml.models.document_classifier.classifier import DocumentClassifier
from ml.models.forgery_detector.model import ForgeryDetectionPipeline

logger = logging.getLogger(__name__)


class MLService:
    """Orchestrates document classification, OCR + validation, and forgery detection."""

    def __init__(self):
        self.classifier: Optional[DocumentClassifier] = None
        self.forgery_detector: Optional[ForgeryDetectionPipeline] = None
        self._models_loaded = False

    def _resolve_model_path(self, configured_path: str) -> Optional[str]:
        p = Path(configured_path)
        if not p.is_absolute():
            p = (_REPO_ROOT / "backend" / configured_path).resolve()
        return str(p) if p.exists() else None

    def load_models(self) -> None:
        cls_path = self._resolve_model_path(settings.CLASSIFIER_MODEL_PATH)
        forgery_path = self._resolve_model_path(settings.FORGERY_MODEL_PATH)
        self.classifier = DocumentClassifier(model_path=cls_path)
        self.forgery_detector = ForgeryDetectionPipeline(model_path=forgery_path)
        self._models_loaded = True

    async def analyze_document(
        self,
        image_path: str,
        document_type_hint: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not self._models_loaded:
            self.load_models()

        start = time.perf_counter()
        hint = (
            document_type_hint
            if document_type_hint and document_type_hint != "unknown"
            else None
        )

        ocr_out, forgery_out = await asyncio.gather(
            ocr_service.extract_fields(image_path, document_type=hint or "unknown"),
            asyncio.to_thread(self.forgery_detector.predict, image_path),
        )

        raw_text = ocr_out.get("raw_text", "")
        cls_out = await asyncio.to_thread(
            self.classifier.classify,
            image_path,
            raw_text,
            hint,
        )
        detected_type = hint or cls_out.get("document_type", "unknown")

        # Check whether OCR text contradicts selected ID category (e.g. non-ID receipt uploaded)
        cls_unhinted = await asyncio.to_thread(
            self.classifier.classify,
            image_path,
            raw_text,
            None,
        )
        unhinted_scores = cls_unhinted.get("all_scores", {})
        max_unhinted_score = max(unhinted_scores.values()) if unhinted_scores else 0.0
        has_id_keywords = max_unhinted_score >= 0.30

        if not hint and detected_type != "unknown":
            validation = ocr_service.validator.validate(ocr_out.get("fields", {}), detected_type)
        else:
            validation = ocr_out.get("validation", {})

        ocr_fields = ocr_out.get("fields", {})
        validation_errors: List[Dict[str, Any]] = list(validation.get("validation_errors", []))
        fraud_indicators: List[Dict[str, Any]] = list(forgery_out.get("fraud_indicators", []))

        if len(raw_text.strip()) >= 60 and not has_id_keywords:
            fraud_indicators.append({
                "type": "document_type_mismatch",
                "detected": True,
                "score": 0.75,
                "description": (
                    f"Extracted document text does not match expected {detected_type.replace('_', ' ')} "
                    f"official layout or issuing authority keywords."
                ),
            })

        checksum_passed = validation.get("checksum_passed")
        if checksum_passed is not None:
            fraud_indicators.append({
                "type": "algorithmic_checksum",
                "detected": not checksum_passed,
                "score": 0.0 if checksum_passed else 0.9,
                "description": (
                    f"Algorithmic checksum passed for {detected_type}"
                    if checksum_passed
                    else f"Algorithmic checksum verification failed for {detected_type}"
                ),
            })

        for anomaly in ocr_out.get("text_anomalies", []) + validation.get("anomalies", []):
            fraud_indicators.append({
                "type": "ocr_text_anomaly",
                "detected": True,
                "score": 0.65,
                "description": anomaly,
            })

        forgery_score = float(forgery_out.get("forgery_score", 0.0))
        ocr_validation_score = float(validation.get("score", 0.0)) if ocr_fields else None
        has_type_mismatch = any(
            i.get("type") == "document_type_mismatch" and i.get("detected")
            for i in fraud_indicators
        )

        risk = forgery_score
        if checksum_passed is False and has_type_mismatch:
            risk = max(risk, 0.88)
        elif checksum_passed is False:
            risk = max(risk, 0.78)
        elif has_type_mismatch:
            risk = max(risk, 0.72)
        elif validation_errors:
            risk = min(1.0, max(risk, 0.35 + 0.15 * len(validation_errors)))

        if risk >= 0.55:
            verdict = Verdict.FAKE.value
        elif risk >= 0.25 or validation_errors or any(i.get("detected") for i in fraud_indicators):
            verdict = Verdict.SUSPICIOUS.value
        elif not ocr_out.get("ocr_available") and not ocr_fields:
            verdict = Verdict.INCONCLUSIVE.value
        else:
            verdict = Verdict.AUTHENTIC.value

        return {
            "document_type": detected_type,
            "classification": cls_out,
            "verdict": verdict,
            "confidence_score": round(max(0.0, min(1.0, 1.0 - risk)), 4),
            "forgery_score": round(forgery_score, 4),
            "ocr_validation_score": ocr_validation_score,
            "ocr_fields": ocr_fields,
            "fraud_indicators": fraud_indicators,
            "validation_errors": validation_errors,
            "processing_time_ms": round((time.perf_counter() - start) * 1000.0, 2),
        }


ml_service = MLService()
