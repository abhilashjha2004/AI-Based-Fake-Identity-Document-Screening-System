# ====================================================
# Owner: Ansh
# File: backend/app/services/ocr_service.py
# Responsibilities: Wrap OCR pipeline for API use
#   - Call ml/models/ocr_pipeline/extractor.py & validator.py
#   - Return structured JSON of extracted fields and validation results
# ====================================================

import asyncio
from pathlib import Path
import sys
from typing import Any, Dict

_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from ml.models.ocr_pipeline.extractor import OCRExtractor
from ml.models.ocr_pipeline.validator import FieldValidator


class OCRService:
    """Wrapper service that calls the ML OCR pipeline and field validator."""

    def __init__(self):
        self.extractor: OCRExtractor | None = None
        self.validator = FieldValidator()

    def _get_extractor(self) -> OCRExtractor:
        if self.extractor is None:
            self.extractor = OCRExtractor(engine="auto", languages=["en", "hi"])
        return self.extractor

    async def extract_fields(self, image_path: str, document_type: str = "unknown") -> Dict[str, Any]:
        extractor = self._get_extractor()
        extraction = await asyncio.to_thread(extractor.extract, image_path, document_type)
        fields = extraction.get("fields", {})
        validation = self.validator.validate(fields, document_type)
        text_anomalies = self.validator.detect_text_anomalies(extraction.get("ocr_results", []))
        return {
            **fields,
            "fields": fields,
            "raw_text": extraction.get("raw_text", ""),
            "ocr_results": extraction.get("ocr_results", []),
            "engine_used": extraction.get("engine_used"),
            "ocr_available": extraction.get("ocr_available", False),
            "validation": validation,
            "text_anomalies": text_anomalies,
            "ocr_meta": extraction.get("ocr_meta", {}),
        }


ocr_service = OCRService()
