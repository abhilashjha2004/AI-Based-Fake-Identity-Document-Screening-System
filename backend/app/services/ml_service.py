# ====================================================
# Owner: Sumit Kumar Barnwal
# File: backend/app/services/ml_service.py
# Responsibilities: Bridge between API and ML modules
# ====================================================

import asyncio
import json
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
        self._ml_semaphore = asyncio.Semaphore(1)
        self._worker_marker = "__VERIFAI_ML_RESULT__:"

    def _resolve_model_path(self, configured_path: str) -> Optional[str]:
        p = Path(configured_path)
        if not p.is_absolute():
            p = (_REPO_ROOT / "backend" / configured_path).resolve()
        return str(p) if p.exists() else None

    def load_models(self) -> None:
        if settings.ENVIRONMENT.lower() == "production":
            # Keep web worker RSS (~70MB) lean on 512MB Render containers; models run in ml_worker subprocess.
            self._models_loaded = True
            return
        cls_path = self._resolve_model_path(settings.CLASSIFIER_MODEL_PATH)
        forgery_path = self._resolve_model_path(settings.FORGERY_MODEL_PATH)
        self.classifier = DocumentClassifier(model_path=cls_path)
        self.forgery_detector = ForgeryDetectionPipeline(model_path=forgery_path)
        self._models_loaded = True

    async def analyze_document_isolated(
        self,
        image_path: str,
        document_type_hint: Optional[str] = None,
        timeout_seconds: float = 95.0,
    ) -> Dict[str, Any]:
        """Execute OCR/ML analysis inside an isolated subprocess so native C++ memory is freed on exit."""
        backend_dir = str((_REPO_ROOT / "backend").resolve())
        hint_arg = document_type_hint or ""
        async with self._ml_semaphore:
            proc = await asyncio.create_subprocess_exec(
                sys.executable,
                "-m",
                "app.services.ml_worker",
                str(image_path),
                hint_arg,
                cwd=backend_dir,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            try:
                stdout_bytes, stderr_bytes = await asyncio.wait_for(
                    proc.communicate(),
                    timeout=timeout_seconds,
                )
            except asyncio.TimeoutError:
                proc.kill()
                await proc.wait()
                raise RuntimeError(f"ML worker timed out after {int(timeout_seconds)}s")

        stdout_text = stdout_bytes.decode("utf-8", errors="replace")
        if proc.returncode != 0:
            err_tail = stderr_bytes.decode("utf-8", errors="replace").strip().splitlines()[-1:] or ["worker_failed"]
            raise RuntimeError(f"ML worker exited with code {proc.returncode}: {err_tail[0][:240]}")

        for line in reversed(stdout_text.splitlines()):
            if line.startswith(self._worker_marker):
                payload = line[len(self._worker_marker) :]
                return json.loads(payload)

        raise RuntimeError("ML worker completed without returning a structured result")

    async def analyze_document(
        self,
        image_path: str,
        document_type_hint: Optional[str] = None,
    ) -> Dict[str, Any]:
        if settings.ENVIRONMENT.lower() == "production":
            return await self.analyze_document_isolated(
                image_path=image_path,
                document_type_hint=document_type_hint,
            )
        async with self._ml_semaphore:
            return await self._analyze_in_process(
                image_path=image_path,
                document_type_hint=document_type_hint,
            )

    async def _analyze_in_process(
        self,
        image_path: str,
        document_type_hint: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not self._models_loaded or self.classifier is None or self.forgery_detector is None:
            cls_path = self._resolve_model_path(settings.CLASSIFIER_MODEL_PATH)
            forgery_path = self._resolve_model_path(settings.FORGERY_MODEL_PATH)
            self.classifier = DocumentClassifier(model_path=cls_path)
            self.forgery_detector = ForgeryDetectionPipeline(model_path=forgery_path)
            self._models_loaded = True

        start = time.perf_counter()
        hint = (
            document_type_hint
            if document_type_hint and document_type_hint != "unknown"
            else None
        )

        # Run OCR and forgery pipelines sequentially to avoid concurrent RAM spikes on 512MB containers
        ocr_out = await ocr_service.extract_fields(image_path, document_type=hint or "unknown")
        forgery_out = await asyncio.to_thread(self.forgery_detector.predict, image_path)

        raw_text = ocr_out.get("raw_text", "")
        cls_out = await asyncio.to_thread(
            self.classifier.classify,
            image_path,
            raw_text,
            hint,
        )
        detected_type = hint or cls_out.get("document_type", "unknown")

        # Check whether OCR text contradicts selected ID category (reuse cls_out when unhinted)
        cls_unhinted = (
            cls_out
            if not hint
            else await asyncio.to_thread(
                self.classifier.classify,
                image_path,
                raw_text,
                None,
            )
        )
        unhinted_scores = cls_unhinted.get("all_scores", {})
        max_unhinted_score = max(unhinted_scores.values()) if unhinted_scores else 0.0
        has_id_keywords = max_unhinted_score >= 0.30

        if not hint and detected_type != "unknown":
            validation = ocr_service.validator.validate(ocr_out.get("fields", {}), detected_type)
        else:
            validation = ocr_out.get("validation", {})

        ocr_fields = ocr_out.get("fields", {})
        ocr_meta = ocr_out.get("ocr_meta") or {}
        ocr_results = ocr_out.get("ocr_results", [])
        validation_errors: List[Dict[str, Any]] = list(validation.get("validation_errors", []))
        fraud_indicators: List[Dict[str, Any]] = list(forgery_out.get("fraud_indicators", []))

        # Derive raw OCR confidence (overall & ID-specific) without fabricating values
        overall_ocr_conf = ocr_meta.get("overall_confidence")
        if overall_ocr_conf is None and ocr_results:
            conf_vals = [
                float(item.get("confidence", 0.0))
                for item in ocr_results
                if isinstance(item, dict) and item.get("confidence") is not None
            ]
            if conf_vals:
                overall_ocr_conf = round(sum(conf_vals) / len(conf_vals), 4)

        field_confidences = ocr_meta.get("field_confidences") or {}
        id_field_conf = (
            field_confidences.get("aadhaar_number")
            if detected_type == "aadhaar"
            else field_confidences.get(f"{detected_type}_number")
        )
        effective_id_conf = id_field_conf if id_field_conf is not None else overall_ocr_conf

        ambiguous_tokens = list(ocr_meta.get("ambiguous_aadhaar_tokens") or [])
        truncated_tokens = list(ocr_meta.get("truncated_aadhaar_tokens") or [])
        ocr_uncertainties: List[str] = list(ocr_meta.get("ocr_uncertainties") or [])
        aadhaar_masked = bool(ocr_meta.get("aadhaar_masked"))
        virtual_id = ocr_meta.get("virtual_id")
        aadhaar_side = ocr_meta.get("aadhaar_side")

        if overall_ocr_conf is not None and overall_ocr_conf < 0.70:
            ocr_uncertainties.append(
                f"Overall OCR confidence is low ({overall_ocr_conf:.0%}); extracted fields should be manually verified."
            )
        if id_field_conf is not None and id_field_conf < 0.85:
            ocr_uncertainties.append(
                f"ID number OCR confidence is modest ({id_field_conf:.0%}); verify digits visually."
            )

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

        # Separate format validation from algorithmic checksum to avoid double-counting
        format_errors = [err for err in validation_errors if err.get("category") != "checksum"]
        format_valid = (
            bool(validation["format_valid"])
            if "format_valid" in validation
            else len(format_errors) == 0
        )

        checksum_passed = validation.get("checksum_passed")
        has_ocr_digit_uncertainty = bool(
            ambiguous_tokens
            or truncated_tokens
            or (effective_id_conf is not None and effective_id_conf < 0.85)
        )

        if checksum_passed is True:
            checksum_status = "pass"
        elif checksum_passed is False:
            checksum_status = "uncertain" if has_ocr_digit_uncertainty else "fail"
        else:
            checksum_status = "uncertain" if (ambiguous_tokens or truncated_tokens) else "not_applicable"

        if checksum_passed is not None:
            if checksum_passed:
                cs_score = 0.0
                cs_desc = f"Algorithmic checksum passed for {detected_type}"
            elif checksum_status == "uncertain":
                cs_score = 0.45
                cs_desc = (
                    f"Algorithmic checksum failed, but OCR confidence or digit clarity was limited "
                    f"({f'{effective_id_conf:.0%}' if effective_id_conf is not None else 'uncertain'}); "
                    f"manual review is recommended before treating as invalid."
                )
            else:
                cs_score = 0.55
                cs_desc = f"Algorithmic checksum verification failed for {detected_type}"

            fraud_indicators.append({
                "type": "algorithmic_checksum",
                "detected": not checksum_passed,
                "status": checksum_status,
                "score": cs_score,
                "description": cs_desc,
            })

        # Keep genuine OCR/text anomalies without duplicating checksum failure
        non_checksum_anomalies = [
            a for a in (ocr_out.get("text_anomalies", []) + validation.get("anomalies", []))
            if "checksum validation failed" not in str(a).lower()
        ]
        for anomaly in non_checksum_anomalies:
            fraud_indicators.append({
                "type": "ocr_text_anomaly",
                "detected": True,
                "score": 0.50,
                "description": anomaly,
            })

        forgery_score = float(forgery_out.get("forgery_score", 0.0))
        ocr_validation_score = float(validation.get("score", 0.0)) if ocr_fields else None
        has_type_mismatch = any(
            i.get("type") == "document_type_mismatch" and i.get("detected")
            for i in fraud_indicators
        )
        non_checksum_detected = [
            i for i in fraud_indicators
            if i.get("detected") and i.get("type") != "algorithmic_checksum"
        ]

        # Additive, explainable component risk scoring (0.0 - 1.0)
        tampering_weight = 0.70 if forgery_score >= 0.65 else 0.45
        tampering_risk = round(min(0.70, tampering_weight * forgery_score), 4)
        format_risk = round(min(0.24, 0.12 * len(format_errors)), 4)

        if checksum_status == "fail":
            checksum_risk = 0.32
        elif checksum_status == "uncertain" and checksum_passed is False:
            checksum_risk = 0.18
        else:
            checksum_risk = 0.0

        mismatch_risk = 0.35 if has_type_mismatch else 0.0
        anomaly_risk = round(min(0.20, 0.10 * len(non_checksum_anomalies)), 4)
        uncertainty_risk = (
            0.12
            if (checksum_status != "uncertain" and (ocr_uncertainties or aadhaar_masked or (detected_type == "aadhaar" and not ocr_fields.get("aadhaar_number"))))
            else 0.0
        )

        risk = round(
            min(
                1.0,
                max(
                    0.0,
                    tampering_risk + format_risk + checksum_risk + mismatch_risk + anomaly_risk + uncertainty_risk,
                ),
            ),
            4,
        )

        missing_aadhaar_digits = (
            detected_type == "aadhaar"
            and not ocr_fields.get("aadhaar_number")
            and (aadhaar_masked or aadhaar_side == "back" or bool(virtual_id) or bool(ambiguous_tokens) or bool(truncated_tokens))
        )
        ocr_unavailable_or_empty = not ocr_out.get("ocr_available") and not ocr_fields
        severe_low_ocr = overall_ocr_conf is not None and overall_ocr_conf < 0.60

        if risk >= 0.55:
            verdict = Verdict.FAKE.value
            outcome_label = "Suspicious (High Risk)"
            manual_review_recommended = True
        elif (
            ocr_unavailable_or_empty
            or checksum_status == "uncertain"
            or missing_aadhaar_digits
            or severe_low_ocr
        ):
            verdict = Verdict.INCONCLUSIVE.value
            outcome_label = "Inconclusive — Manual Review Required"
            manual_review_recommended = True
        elif (
            risk >= 0.25
            or format_errors
            or checksum_status == "fail"
            or non_checksum_detected
        ):
            verdict = Verdict.SUSPICIOUS.value
            outcome_label = "Flagged for Manual Review"
            manual_review_recommended = True
        else:
            verdict = Verdict.AUTHENTIC.value
            outcome_label = "Authentic-Looking (Low Risk)"
            manual_review_recommended = False

        # Build human-readable verdict explanation
        if verdict == Verdict.AUTHENTIC.value:
            verdict_reason = (
                "OCR extraction, format rules, algorithmic validation, and visual tampering checks all passed "
                "(automated screening assesses internal consistency and does not query UIDAI or issuing authorities)."
            )
        elif checksum_status == "fail" and forgery_score < 0.35 and not has_type_mismatch and not format_errors:
            verdict_reason = (
                f"Algorithmic checksum failed for {detected_type.replace('_', ' ')}, while visual tampering "
                f"({forgery_score * 100:.0f}%) and format checks passed. A subtle OCR digit misread or print artifact "
                f"can cause this; verify the extracted ID number manually before rejecting."
            )
        elif checksum_status == "uncertain":
            verdict_reason = (
                "Algorithmic checksum could not be confirmed reliably due to modest OCR confidence or ambiguous/truncated "
                "characters. Manual visual inspection or re-uploading a higher-resolution scan is recommended."
            )
        elif verdict == Verdict.INCONCLUSIVE.value:
            verdict_reason = (
                "; ".join(ocr_uncertainties[:2])
                if ocr_uncertainties
                else "Insufficient or redacted ID information (such as masked Aadhaar, VID, or back-side only) for automated checksum verification."
            )
        elif has_type_mismatch:
            verdict_reason = (
                f"Uploaded document does not match expected {detected_type.replace('_', ' ')} layout keywords "
                f"and triggered multiple risk signals."
            )
        else:
            verdict_reason = (
                "One or more tampering indicators, format rules, or consistency checks require human review."
            )

        risk_breakdown = {
            "tampering_component": round(tampering_risk * 100, 1),
            "format_component": round(format_risk * 100, 1),
            "checksum_component": round(checksum_risk * 100, 1),
            "layout_mismatch_component": round(mismatch_risk * 100, 1),
            "ocr_anomaly_component": round((anomaly_risk + uncertainty_risk) * 100, 1),
            "total_risk_percent": round(risk * 100, 1),
        }

        assessment_summary = {
            "outcome_label": outcome_label,
            "verdict_reason": verdict_reason,
            "manual_review_recommended": manual_review_recommended,
            "ocr_confidence": round(overall_ocr_conf, 4) if overall_ocr_conf is not None else None,
            "id_number_confidence": round(effective_id_conf, 4) if effective_id_conf is not None else None,
            "ocr_uncertainties": ocr_uncertainties,
            "ambiguous_tokens": ambiguous_tokens,
            "truncated_tokens": truncated_tokens,
            "aadhaar_side": aadhaar_side,
            "aadhaar_masked": aadhaar_masked,
            "virtual_id_detected": bool(virtual_id),
            "format_status": "pass" if format_valid else "fail",
            "format_errors_count": len(format_errors),
            "checksum_status": checksum_status,
            "tampering_status": "pass" if forgery_score < 0.35 else "suspicious",
            "risk_score_percent": round(risk * 100, 1),
            "risk_breakdown": risk_breakdown,
        }

        return {
            "document_type": detected_type,
            "classification": cls_out,
            "verdict": verdict,
            "confidence_score": round(max(0.0, min(1.0, 1.0 - risk)), 4),
            "forgery_score": round(forgery_score, 4),
            "ocr_validation_score": ocr_validation_score,
            "ocr_confidence": round(overall_ocr_conf, 4) if overall_ocr_conf is not None else None,
            "ocr_fields": ocr_fields,
            "fraud_indicators": fraud_indicators,
            "validation_errors": validation_errors,
            "assessment_summary": assessment_summary,
            "processing_time_ms": round((time.perf_counter() - start) * 1000.0, 2),
        }


ml_service = MLService()
