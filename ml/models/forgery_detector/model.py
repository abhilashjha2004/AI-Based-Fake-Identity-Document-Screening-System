# ====================================================
# Owner: Sumit Kumar Barnwal
# File: ml/models/forgery_detector/model.py
# Responsibilities: CNN/ViT model + forensic analysis for forgery detection
#   - Detect: photo substitution, text tampering, seal/stamp forgery, metadata edits
#   - Output: probability score 0.0 (authentic) -> 1.0 (fake)
# ====================================================

import importlib.util
import io
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

_EDITING_SOFTWARE_SIGNATURES = (
    "photoshop",
    "gimp",
    "canva",
    "photopea",
    "lightroom",
    "illustrator",
    "coreldraw",
    "pixlr",
    "snapseed",
    "picsart",
    "paint.net",
)

try:
    import torch
    import torch.nn as nn

    class ForgeryDetectorCNN(nn.Module):
        """
        Lightweight CNN forgery detection backbone for (B, 3, 224, 224) inputs.
        Outputs raw logits of shape (B, num_classes).
        """

        def __init__(self, num_classes: int = 2, pretrained: bool = False):
            super().__init__()
            self.features = nn.Sequential(
                nn.Conv2d(3, 16, kernel_size=3, padding=1),
                nn.BatchNorm2d(16),
                nn.ReLU(inplace=True),
                nn.MaxPool2d(2),
                nn.Conv2d(16, 32, kernel_size=3, padding=1),
                nn.BatchNorm2d(32),
                nn.ReLU(inplace=True),
                nn.MaxPool2d(2),
                nn.Conv2d(32, 64, kernel_size=3, padding=1),
                nn.BatchNorm2d(64),
                nn.ReLU(inplace=True),
                nn.AdaptiveAvgPool2d((1, 1)),
            )
            self.classifier = nn.Sequential(
                nn.Flatten(),
                nn.Dropout(0.2),
                nn.Linear(64, num_classes),
            )

        def forward(self, x: torch.Tensor) -> torch.Tensor:
            return self.classifier(self.features(x))

except ImportError:
    ForgeryDetectorCNN = None


class ForgeryDetectionPipeline:
    """
    Full inference pipeline for forgery detection.
    Combines Error Level Analysis (ELA), EXIF/software metadata forensics,
    optional Ansh's ML detector (SVM/RF), and optional CNN scoring.
    """

    def __init__(self, model_path: Optional[str] = None):
        self.model = None
        self.model_path = model_path
        self.classical_model = None
        self._classical_module = None
        if model_path and Path(model_path).exists() and ForgeryDetectorCNN is not None:
            self._load_model(model_path)
        self._try_load_classical_detector()

    def _try_load_classical_detector(self) -> None:
        current_dir = Path(__file__).resolve().parent
        repo_ml_dir = current_dir.parents[1]
        detector_py = current_dir / "fake_id_detector.py"
        if detector_py.exists():
            try:
                spec = importlib.util.spec_from_file_location("fake_id_detector", detector_py)
                if spec and spec.loader:
                    mod = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(mod)
                    self._classical_module = mod
            except Exception as e:
                logger.info(f"Optional classical detector module load skipped: {e}")

        for base in (repo_ml_dir / "saved_models", current_dir / "models"):
            for fname in ("svm.joblib", "random_forest.joblib"):
                model_file = base / fname
                if model_file.exists():
                    try:
                        import joblib
                        self.classical_model = joblib.load(model_file)
                        return
                    except Exception as e:
                        logger.info(f"Could not load classical model {model_file}: {e}")

    def _load_model(self, model_path: str) -> None:
        try:
            import torch
            model = ForgeryDetectorCNN()
            state = torch.load(model_path, map_location="cpu", weights_only=True)
            model.load_state_dict(state)
            model.eval()
            self.model = model
        except Exception as e:
            logger.warning(f"Could not load forgery model weights at {model_path}: {e}")
            self.model = None

    def _compute_ela_metrics(self, image) -> Dict[str, float]:
        import numpy as np
        from PIL import Image, ImageChops

        # Downscale large camera images before ELA float32 diffing to stay well inside 512MB RAM limits.
        rgb = image.convert("RGB")
        if max(rgb.size) > 1280:
            rgb = rgb.copy()
            resample = getattr(Image, "Resampling", Image).BILINEAR
            rgb.thumbnail((1280, 1280), resample)

        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=90)
        buf.seek(0)
        with Image.open(buf) as recompressed:
            diff = ImageChops.difference(rgb, recompressed.convert("RGB"))
            arr = np.asarray(diff, dtype="float32")

        mean_diff = float(arr.mean())
        p99_diff = float(np.percentile(arr, 99))
        h, w, _ = arr.shape
        quads = [
            arr[: h // 2, : w // 2].mean(),
            arr[: h // 2, w // 2 :].mean(),
            arr[h // 2 :, : w // 2].mean(),
            arr[h // 2 :, w // 2 :].mean(),
        ]
        quad_std = float(np.std(quads))
        quad_ratio = float((max(quads) + 1e-5) / (min(quads) + 1e-5))
        del arr, diff, rgb

        return {
            "ela_mean": round(mean_diff, 4),
            "ela_p99": round(p99_diff, 4),
            "ela_quad_std": round(quad_std, 4),
            "ela_quad_ratio": round(quad_ratio, 4),
        }

    def _compute_quality_metrics(self, image, orig_size: Optional[tuple[int, int]] = None) -> Dict[str, float]:
        """Measure edge sharpness / blur and resolution quality from image pixels."""
        import numpy as np

        width, height = orig_size or image.size
        cur_w, cur_h = image.size
        max_dim = max(cur_w, cur_h)
        if max_dim > 800:
            scale = 800.0 / max_dim
            gray = image.resize((max(1, int(cur_w * scale)), max(1, int(cur_h * scale)))).convert("L")
        else:
            gray = image.convert("L")
        arr = np.asarray(gray, dtype="float32")
        # 2D finite-difference Laplacian energy (measures crispness vs recapture blur)
        lap = (
            arr[:-2, 1:-1] + arr[2:, 1:-1] + arr[1:-1, :-2] + arr[1:-1, 2:]
            - 4.0 * arr[1:-1, 1:-1]
        )
        lap_var = float(np.var(lap)) if lap.size else 0.0
        # Map sharpness + resolution smoothly into [0.01, 0.55]
        blur_penalty = max(0.0, min(0.35, 0.28 * (1.0 / (1.0 + lap_var / 140.0))))
        res_penalty = 0.0
        if width < 300 or height < 180:
            res_penalty = 0.35
        elif min(width, height) < 600:
            res_penalty = round(0.12 * (1.0 - min(width, height) / 600.0), 4)

        return {
            "laplacian_var": round(lap_var, 2),
            "quality_risk": round(min(0.65, blur_penalty + res_penalty), 4),
        }

    def _inspect_metadata(self, image) -> List[str]:
        meta_strings: List[str] = [f"{k}:{v}" for k, v in (image.info or {}).items()]
        try:
            exif = image.getexif()
            if exif:
                meta_strings.extend(str(val) for val in exif.values())
        except Exception:
            pass
        blob = " ".join(meta_strings).lower()
        return [tool for tool in _EDITING_SOFTWARE_SIGNATURES if tool in blob]

    def predict(self, image_path: str) -> dict:
        path = Path(image_path)
        if not path.exists():
            raise FileNotFoundError(f"File not found: {image_path}")

        fraud_indicators: List[Dict[str, Any]] = []
        risk_signals: List[float] = []
        method = "forensic_ela_metadata"
        metadata_summary: Dict[str, Any] = {"file_ext": path.suffix.lower()}

        if path.suffix.lower() == ".pdf":
            try:
                raw_bytes = path.read_bytes()[:65536].decode("latin-1", errors="ignore").lower()
                tools = [t for t in _EDITING_SOFTWARE_SIGNATURES if t in raw_bytes]
                meta_score = 0.72 if tools else 0.06
                risk_signals.append(meta_score)
                fraud_indicators.append({
                    "type": "metadata_software_anomaly",
                    "detected": bool(tools),
                    "score": meta_score,
                    "description": (
                        f"PDF producer/metadata references editing software: {', '.join(tools)}"
                        if tools
                        else "No editing software signatures detected in PDF header"
                    ),
                })
            except Exception as e:
                logger.warning(f"PDF forensic inspection skipped: {e}")
                risk_signals.append(0.1)
        else:
            try:
                from PIL import Image
                import numpy as np

                with Image.open(path) as img:
                    width, height = img.size
                    metadata_summary["dimensions"] = f"{width}x{height}"

                    tools = self._inspect_metadata(img)
                    meta_score = 0.78 if tools else 0.0
                    risk_signals.append(meta_score)
                    fraud_indicators.append({
                        "type": "metadata_software_anomaly",
                        "detected": bool(tools),
                        "score": meta_score,
                        "description": (
                            f"Image metadata contains editing tool signature: {', '.join(tools)}"
                            if tools
                            else "No image-editing software tags detected in metadata"
                        ),
                    })

                    # Downscale JPEG/oversized pixel decode before ELA/quality/feature extraction
                    if path.suffix.lower() in (".jpg", ".jpeg") and max(width, height) > 1280:
                        try:
                            img.draft("RGB", (1280, 1280))
                        except Exception:
                            pass

                    work_img = img
                    if max(img.size) > 1280:
                        work_img = img.convert("RGB")
                        work_img.thumbnail((1280, 1280), getattr(Image, "Resampling", Image).BILINEAR)

                    ela = self._compute_ela_metrics(work_img)
                    metadata_summary.update(ela)
                    # Continuous ELA score derived from actual pixel compression error distribution
                    ela_baseline = min(
                        0.28,
                        0.01 + ela["ela_mean"] * 0.014 + ela["ela_quad_std"] * 0.055 + max(0.0, ela["ela_p99"] - 8.0) * 0.004,
                    )
                    if ela["ela_quad_std"] > 4.0 or (ela["ela_quad_ratio"] > 4.5 and ela["ela_p99"] > 18.0):
                        ela_risk = min(0.85, max(ela_baseline, 0.35 + ela["ela_quad_std"] * 0.08))
                    elif ela["ela_p99"] > 42.0:
                        ela_risk = min(0.75, max(ela_baseline, ela["ela_p99"] / 65.0))
                    else:
                        ela_risk = round(ela_baseline, 4)
                    risk_signals.append(ela_risk)
                    fraud_indicators.append({
                        "type": "ela_compression_anomaly",
                        "detected": ela_risk >= 0.35,
                        "score": round(ela_risk, 4),
                        "description": (
                            f"Inconsistent Error Level Analysis across image quadrants "
                            f"(std={ela['ela_quad_std']}, p99={ela['ela_p99']})"
                            if ela_risk >= 0.35
                            else f"Consistent compression error levels (mean={ela['ela_mean']}, std={ela['ela_quad_std']})"
                        ),
                    })

                    quality = self._compute_quality_metrics(work_img, orig_size=(width, height))
                    metadata_summary.update(quality)
                    low_res = width < 300 or height < 180
                    res_score = quality["quality_risk"]
                    risk_signals.append(res_score)
                    fraud_indicators.append({
                        "type": "low_resolution_recapture",
                        "detected": low_res or res_score >= 0.35,
                        "score": res_score,
                        "description": (
                            f"Low resolution or recapture blur detected ({width}x{height}, sharpness={quality['laplacian_var']})"
                            if (low_res or res_score >= 0.35)
                            else f"Image resolution and sharpness adequate ({width}x{height}, sharpness={quality['laplacian_var']})"
                        ),
                    })

                    if self.classical_model is not None and self._classical_module is not None:
                        try:
                            feats = self._classical_module.extract_features(work_img)
                            cls_prob = float(self.classical_model.predict_proba(feats[None])[0, 1])
                            risk_signals.append(cls_prob)
                            method = "classical_ml_plus_forensic_ela"
                            fraud_indicators.append({
                                "type": "forensic_feature_classifier",
                                "detected": cls_prob >= 0.5,
                                "score": round(cls_prob, 4),
                                "description": "52-feature (ELA+LBP+FFT+Colour) ML forgery classifier score",
                            })
                        except Exception as e:
                            logger.info(f"Classical ML scoring skipped: {e}")

                    if self.model is not None:
                        import torch
                        rgb = work_img.convert("RGB").resize((224, 224))
                        arr = np.asarray(rgb, dtype="float32") / 255.0
                        tensor = torch.from_numpy(arr.transpose(2, 0, 1)).unsqueeze(0)
                        with torch.no_grad():
                            probs = torch.softmax(self.model(tensor), dim=-1)
                            cnn_prob = float(probs[0, 1].item())
                        risk_signals.append(cnn_prob)
                        method = "cnn_plus_forensic_ela"
                        fraud_indicators.append({
                            "type": "deep_visual_tampering",
                            "detected": cnn_prob >= 0.5,
                            "score": round(cnn_prob, 4),
                            "description": "Deep CNN tampering score",
                        })

                    if work_img is not img and hasattr(work_img, "close"):
                        work_img.close()
                    del work_img
            except ImportError as e:
                logger.warning(f"PIL/NumPy unavailable for forensic check: {e}")
                risk_signals.append(0.1)

        if risk_signals:
            max_sig = max(risk_signals)
            avg_sig = sum(risk_signals) / len(risk_signals)
            forgery_score = round(min(1.0, 0.65 * max_sig + 0.35 * avg_sig), 4)
        else:
            forgery_score = 0.0

        return {
            "is_forged": forgery_score >= 0.5,
            "forgery_score": forgery_score,
            "confidence": round(1.0 - forgery_score, 4),
            "fraud_indicators": fraud_indicators,
            "metadata": metadata_summary,
            "method": method,
        }
