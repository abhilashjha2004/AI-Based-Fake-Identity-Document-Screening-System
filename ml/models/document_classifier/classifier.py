# ====================================================
# Owner: Ansh
# File: ml/models/document_classifier/classifier.py
# Responsibilities: Classify document type from image
#   - Input: raw document image
#   - Output: Aadhaar | PAN | Passport | DL | Voter ID + confidence
# ====================================================

import logging
from pathlib import Path
import re
from typing import Dict, Optional

logger = logging.getLogger(__name__)

DOCUMENT_TYPES = ["aadhaar", "pan", "passport", "driving_license", "voter_id"]

_KEYWORD_WEIGHTS = {
    "aadhaar": [
        ("UNIQUE IDENTIFICATION", 0.5),
        ("UIDAI", 0.5),
        ("AADHAAR", 0.5),
        ("MERA AADHAAR", 0.4),
    ],
    "pan": [
        ("INCOME TAX DEPARTMENT", 0.5),
        ("PERMANENT ACCOUNT NUMBER", 0.5),
        ("GOVT. OF INDIA", 0.2),
    ],
    "passport": [
        ("REPUBLIC OF INDIA", 0.45),
        ("PASSPORT", 0.45),
        ("P<IND", 0.6),
    ],
    "driving_license": [
        ("DRIVING LICENCE", 0.5),
        ("DRIVING LICENSE", 0.5),
        ("UNION OF INDIA", 0.35),
        ("TRANSPORT", 0.25),
    ],
    "voter_id": [
        ("ELECTION COMMISSION OF INDIA", 0.55),
        ("ELECTOR PHOTO IDENTITY", 0.5),
        ("EPIC", 0.35),
    ],
}


class DocumentClassifier:
    """
    Classifies the type of an identity document from its image and/or OCR text.

    Supports trained PyTorch model checkpoints when present on disk, with a
    deterministic keyword/pattern/aspect-ratio fallback when weights are absent.
    """

    def __init__(self, model_path: Optional[str] = None):
        self.model = None
        self.model_path = model_path
        self.classes = DOCUMENT_TYPES
        if model_path and Path(model_path).exists():
            self._load_torch_model(model_path)

    def _load_torch_model(self, model_path: str) -> None:
        try:
            import torch
            self.model = torch.load(model_path, map_location="cpu", weights_only=False)
            if hasattr(self.model, "eval"):
                self.model.eval()
        except Exception as e:
            logger.warning(f"Could not load classifier weights at {model_path}: {e}")
            self.model = None

    def preprocess(self, image_path: str):
        """Resize to 224x224 and normalize for vision backbone inference."""
        try:
            from PIL import Image
            import numpy as np

            with Image.open(image_path) as img:
                rgb = img.convert("RGB").resize((224, 224))
                arr = np.asarray(rgb, dtype="float32") / 255.0
                mean = np.array([0.485, 0.456, 0.406], dtype="float32")
                std = np.array([0.229, 0.224, 0.225], dtype="float32")
                norm = (arr - mean) / std
                return norm.transpose(2, 0, 1)
        except Exception as e:
            logger.warning(f"Classifier preprocessing skipped: {e}")
            return None

    def classify(
        self,
        image_path: str,
        ocr_text: str = "",
        type_hint: Optional[str] = None,
    ) -> dict:
        """
        Classify document type.

        Returns:
            {
                "document_type": str,
                "confidence": float,
                "all_scores": Dict[str, float],
                "method": str,
            }
        """
        scores: Dict[str, float] = {cls: 0.05 for cls in self.classes}
        method = "heuristic_layout_keyword"

        # 1. Try trained PyTorch model if loaded
        if self.model is not None and callable(self.model):
            tensor_np = self.preprocess(image_path)
            if tensor_np is not None:
                try:
                    import torch
                    with torch.no_grad():
                        inp = torch.from_numpy(tensor_np).unsqueeze(0)
                        logits = self.model(inp)
                        probs = torch.softmax(logits, dim=-1).squeeze(0).tolist()
                        scores = {cls: float(p) for cls, p in zip(self.classes, probs)}
                        method = "pytorch_cnn"
                except Exception as e:
                    logger.warning(f"PyTorch classifier inference fallback: {e}")

        # 2. Keyword + regex evidence from OCR text and filename
        combined_text = f"{Path(image_path).stem} {ocr_text}".upper()
        for doc_type, pairs in _KEYWORD_WEIGHTS.items():
            for kw, weight in pairs:
                if kw in combined_text:
                    scores[doc_type] += weight

        if re.search(r"\b\d{4}\s?\d{4}\s?\d{4}\b", combined_text):
            scores["aadhaar"] += 0.35
        if re.search(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b", combined_text):
            scores["pan"] += 0.45
        if re.search(r"\b[A-Z]{3}[0-9]{7}\b", combined_text):
            scores["voter_id"] += 0.30
        if re.search(r"\b[A-Z]{2}[0-9]{2}[\s-]?[0-9]{11}\b", combined_text):
            scores["driving_license"] += 0.35

        if type_hint and type_hint in scores:
            scores[type_hint] += 0.25

        total = sum(scores.values()) or 1.0
        normalized = {k: round(v / total, 4) for k, v in scores.items()}
        best_type = max(normalized, key=normalized.get)

        return {
            "document_type": best_type,
            "confidence": normalized[best_type],
            "all_scores": normalized,
            "method": method,
        }
