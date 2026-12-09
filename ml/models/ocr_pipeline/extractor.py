# ====================================================
# Owner: Ansh
# File: ml/models/ocr_pipeline/extractor.py
# Responsibilities: OCR text extraction from document images & PDFs
#   - Support all 5 Indian identity document types
#   - Use RapidOCR (fast ONNX CPU engine), EasyOCR, or Tesseract
#   - Extract structured fields (name, father_name, DOB, ID number, MRZ, etc.)
# ====================================================

import logging
from pathlib import Path
import re
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

_ORT_PATCHED = False


def _configure_lean_onnxruntime() -> None:
    """Force low-memory single-thread SessionOptions across all ONNXRuntime sessions."""
    global _ORT_PATCHED
    if _ORT_PATCHED:
        return
    try:
        import onnxruntime as ort

        if hasattr(ort, "set_default_logger_severity"):
            ort.set_default_logger_severity(3)
        orig_session = ort.InferenceSession

        def _lean_session(path_or_bytes, sess_options=None, providers=None, **kwargs):
            so = sess_options if sess_options is not None else ort.SessionOptions()
            so.intra_op_num_threads = 1
            so.inter_op_num_threads = 1
            so.enable_cpu_mem_arena = False
            so.enable_mem_pattern = False
            return orig_session(
                path_or_bytes,
                sess_options=so,
                providers=providers or ["CPUExecutionProvider"],
                **kwargs,
            )

        ort.InferenceSession = _lean_session
        _ORT_PATCHED = True
    except Exception as e:
        logger.info(f"ONNXRuntime lean session config skipped: {e}")

DOCUMENT_FIELDS = {
    "aadhaar": ["name", "dob", "gender", "aadhaar_number", "address"],
    "pan": ["name", "father_name", "dob", "pan_number"],
    "passport": ["surname", "given_names", "passport_number", "nationality", "dob", "expiry_date", "mrz"],
    "driving_license": ["name", "dob", "dl_number", "validity", "vehicle_class"],
    "voter_id": ["name", "relation_name", "dob", "voter_id_number", "assembly_constituency"],
}

_SKIP_WORDS_PATTERN = re.compile(
    r"\b(?:GOVERNMENT|GOVT|INDIA|INCOME\s*TAX|ELECTION|UNIQUE|IDENTIFICATION|"
    r"AUTHORITY|AADHAAR|PASSPORT|DRIVING|LICENCE|LICENSE|PERMANENT\s*ACCOUNT|"
    r"DEPARTMENT|REPUBLIC|COMMISSION|MALE|FEMALE|TRANSGENDER|DOB|BIRTH|YEAR\s*OF|"
    r"ADDRESS|PIN|PINCODE|SIGNATURE|UIDAI|VALID|CARD|NUMBER|FATHER|NOMINEE|"
    r"CERTIFICATE|MEMBERSHIP|ACCOUNT|MATURITY|RECEIPT|AMOUNT|COOPERATIVE|SOCIETY)\b",
    re.IGNORECASE,
)


def _merge_ocr_boxes_by_row(boxes: List[Dict[str, Any]]) -> List[str]:
    """Group bounding-boxed OCR tokens sharing a horizontal baseline into lines."""
    if not boxes:
        return []
    with_geom = [b for b in boxes if b.get("bbox")]
    if not with_geom:
        return [b["text"] for b in boxes if b.get("text")]

    rows: List[List[Dict[str, Any]]] = []
    sorted_boxes = sorted(with_geom, key=lambda b: (b["cy"], b["cx"]))
    for item in sorted_boxes:
        placed = False
        for row in rows:
            avg_cy = sum(x["cy"] for x in row) / len(row)
            avg_h = sum(x["h"] for x in row) / len(row)
            if abs(item["cy"] - avg_cy) <= max(12.0, avg_h * 0.55):
                row.append(item)
                placed = True
                break
        if not placed:
            rows.append([item])

    merged_lines: List[str] = []
    for row in rows:
        row.sort(key=lambda x: x["cx"])
        merged_lines.append(" ".join(x["text"] for x in row if x.get("text")))
    return merged_lines


class OCRExtractor:
    """
    OCR-based text extractor for identity documents.

    Supported engines (auto-selected in priority order):
    - RapidOCR (ONNX PaddleOCR — fast CPU inference, no external binaries)
    - EasyOCR (PyTorch bilingual en/hi)
    - Tesseract (via pytesseract)
    - PDF text / rendered page extraction via pypdf + pypdfium2
    """

    def __init__(self, engine: str = "auto", languages: Optional[list] = None):
        self.engine = engine
        self.languages = languages or ["en", "hi"]
        self.reader = None
        self.active_engine: Optional[str] = None
        self._init_engine()

    def _init_engine(self) -> None:
        if self.engine in ("auto", "rapidocr"):
            _configure_lean_onnxruntime()
            try:
                from rapidocr import RapidOCR
                try:
                    self.reader = RapidOCR(
                        params={
                            "Global.max_side_len": 1024,
                            "Global.use_cls": True,
                            "Det.limit_side_len": 800,
                            "Det.limit_type": "max",
                            "Det.max_candidates": 250,
                            "Cls.cls_batch_num": 1,
                            "Rec.rec_batch_num": 1,
                            "EngineConfig.onnxruntime.intra_op_num_threads": 1,
                            "EngineConfig.onnxruntime.inter_op_num_threads": 1,
                            "EngineConfig.onnxruntime.enable_cpu_mem_arena": False,
                        }
                    )
                except Exception:
                    self.reader = RapidOCR()
                self.active_engine = "rapidocr"
                return
            except Exception as e:
                logger.info(f"rapidocr unavailable: {e}")
            try:
                from rapidocr_onnxruntime import RapidOCR
                try:
                    self.reader = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1)
                except TypeError:
                    self.reader = RapidOCR()
                self.active_engine = "rapidocr"
                return
            except Exception as e:
                logger.info(f"rapidocr_onnxruntime unavailable: {e}")

        if self.engine in ("auto", "easyocr"):
            try:
                import easyocr
                self.reader = easyocr.Reader(self.languages, gpu=False, verbose=False)
                self.active_engine = "easyocr"
                return
            except Exception as e:
                logger.info(f"EasyOCR unavailable: {e}")

        if self.engine in ("auto", "tesseract"):
            try:
                import pytesseract
                pytesseract.get_tesseract_version()
                self.active_engine = "tesseract"
                return
            except Exception as e:
                logger.info(f"Tesseract unavailable: {e}")

        self.active_engine = None

    def preprocess_image(self, image_path: str):
        """Normalize resolution (target max dimension ~1350px) and pad borders for fast, accurate OCR."""
        path = Path(image_path)
        if not path.exists():
            raise FileNotFoundError(f"Document file not found: {image_path}")

        try:
            import cv2
            from PIL import Image

            read_flag = cv2.IMREAD_COLOR
            if path.suffix.lower() in (".jpg", ".jpeg"):
                try:
                    with Image.open(path) as meta_img:
                        orig_max = max(meta_img.size)
                    if orig_max > 3600 and hasattr(cv2, "IMREAD_REDUCED_COLOR_4"):
                        read_flag = cv2.IMREAD_REDUCED_COLOR_4
                    elif orig_max > 2000 and hasattr(cv2, "IMREAD_REDUCED_COLOR_2"):
                        read_flag = cv2.IMREAD_REDUCED_COLOR_2
                except Exception:
                    pass

            img = cv2.imread(str(path), read_flag)
            if img is None:
                return None
            h, w = img.shape[:2]
            max_dim = max(h, w)
            if max_dim < 900:
                scale = min(1.5, 1024.0 / max_dim)
                img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
            elif max_dim > 1024:
                scale = 1024.0 / max_dim
                img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
            return cv2.copyMakeBorder(
                img, 24, 24, 24, 24, cv2.BORDER_CONSTANT, value=(255, 255, 255)
            )
        except ImportError:
            try:
                import numpy as np
                from PIL import Image, ImageOps
                with Image.open(path) as img:
                    rgb = ImageOps.exif_transpose(img).convert("RGB")
                    return np.asarray(rgb)
            except Exception:
                return None

    def _extract_pdf_text_or_image(self, pdf_path: Path):
        """Return (embedded_text, rendered_pil_image_or_none)."""
        text_chunks: List[str] = []
        for mod_name in ("pypdf", "PyPDF2"):
            try:
                mod = __import__(mod_name)
                reader = mod.PdfReader(str(pdf_path))
                for page in reader.pages[:3]:
                    txt = page.extract_text() or ""
                    if txt.strip():
                        text_chunks.append(txt)
                break
            except Exception:
                continue

        if text_chunks:
            return "\n".join(text_chunks), None

        try:
            import pypdfium2 as pdfium
            pdf = pdfium.PdfDocument(str(pdf_path))
            try:
                if len(pdf) > 0:
                    page = pdf[0]
                    try:
                        pw, ph = page.get_size()
                        scale = min(1.5, 1200.0 / max(float(pw), float(ph), 1.0))
                        bitmap = page.render(scale=max(0.5, scale))
                        try:
                            pil_img = bitmap.to_pil().convert("RGB")
                            return "", pil_img
                        finally:
                            if hasattr(bitmap, "close"):
                                bitmap.close()
                    finally:
                        if hasattr(page, "close"):
                            page.close()
            finally:
                if hasattr(pdf, "close"):
                    pdf.close()
        except Exception as e:
            logger.info(f"PDF page rendering skipped: {e}")

        return "", None

    def _run_ocr_on_image(self, img_input) -> tuple[str, List[Dict[str, Any]]]:
        ocr_results: List[Dict[str, Any]] = []
        raw_text = ""

        if self.active_engine == "rapidocr" and self.reader is not None:
            try:
                import numpy as np
                if not isinstance(img_input, (str, Path, np.ndarray)):
                    img_input = np.asarray(img_input)
                raw_out = self.reader(img_input)
                items = []
                if isinstance(raw_out, tuple):
                    result = raw_out[0]
                    if result:
                        for item in result:
                            if len(item) >= 3:
                                items.append((item[0], str(item[1]).strip(), float(item[2])))
                elif hasattr(raw_out, "boxes") and hasattr(raw_out, "txts"):
                    boxes = raw_out.boxes if raw_out.boxes is not None else []
                    txts = raw_out.txts or []
                    scores = raw_out.scores or [1.0] * len(txts)
                    for bbox, txt, conf in zip(boxes, txts, scores):
                        bbox_list = bbox.tolist() if hasattr(bbox, "tolist") else list(bbox)
                        items.append((bbox_list, str(txt).strip(), float(conf)))

                if items:
                    for bbox, text, conf in items:
                        ys = [pt[1] for pt in bbox]
                        xs = [pt[0] for pt in bbox]
                        ocr_results.append({
                            "text": text,
                            "confidence": conf,
                            "bbox": bbox,
                            "cx": sum(xs) / len(xs),
                            "cy": sum(ys) / len(ys),
                            "h": max(1.0, max(ys) - min(ys)),
                        })
                    raw_text = "\n".join(_merge_ocr_boxes_by_row(ocr_results))
            except Exception as e:
                logger.warning(f"RapidOCR extraction error: {e}")

        elif self.active_engine == "easyocr" and self.reader is not None:
            try:
                results = self.reader.readtext(img_input)
                for bbox, text, conf in results:
                    ys = [pt[1] for pt in bbox]
                    xs = [pt[0] for pt in bbox]
                    ocr_results.append({
                        "text": str(text).strip(),
                        "confidence": float(conf),
                        "bbox": bbox,
                        "cx": sum(xs) / len(xs),
                        "cy": sum(ys) / len(ys),
                        "h": max(1.0, max(ys) - min(ys)),
                    })
                raw_text = "\n".join(_merge_ocr_boxes_by_row(ocr_results))
            except Exception as e:
                logger.warning(f"EasyOCR extraction error: {e}")

        elif self.active_engine == "tesseract":
            try:
                import pytesseract
                from PIL import Image
                if isinstance(img_input, (str, Path)):
                    with Image.open(img_input) as img:
                        raw_text = pytesseract.image_to_string(img)
                else:
                    raw_text = pytesseract.image_to_string(img_input)
            except Exception as e:
                logger.warning(f"Tesseract extraction error: {e}")

        return raw_text, ocr_results

    def extract(self, image_path: str, document_type: str = "unknown") -> dict:
        """Extract text fields from document image or PDF."""
        path = Path(image_path)
        raw_text = ""
        ocr_results: List[Dict[str, Any]] = []
        engine_used = self.active_engine

        if path.suffix.lower() == ".pdf":
            pdf_text, rendered_img = self._extract_pdf_text_or_image(path)
            if pdf_text.strip():
                raw_text = pdf_text
                engine_used = "pypdf"
                if rendered_img is not None and hasattr(rendered_img, "close"):
                    rendered_img.close()
            elif rendered_img is not None and self.active_engine is not None:
                try:
                    if max(rendered_img.size) > 1024:
                        from PIL import Image
                        rendered_img.thumbnail((1024, 1024), getattr(Image, "Resampling", Image).BILINEAR)
                    raw_text, ocr_results = self._run_ocr_on_image(rendered_img)
                finally:
                    if hasattr(rendered_img, "close"):
                        rendered_img.close()
                    del rendered_img
        else:
            if self.active_engine is not None:
                img_data = self.preprocess_image(image_path)
                target = img_data if img_data is not None else str(path)
                try:
                    raw_text, ocr_results = self._run_ocr_on_image(target)
                finally:
                    del img_data, target

        ocr_meta: Dict[str, Any] = {}
        fields = self._parse_fields(
            raw_text,
            document_type,
            ocr_results=ocr_results,
            ocr_meta=ocr_meta,
        )
        clean_results = [{"text": r["text"], "confidence": r["confidence"]} for r in ocr_results]
        confidences = [float(r["confidence"]) for r in ocr_results if isinstance(r.get("confidence"), (int, float))]
        if confidences and "overall_confidence" not in ocr_meta:
            ocr_meta["overall_confidence"] = round(sum(confidences) / len(confidences), 4)
        return {
            "fields": fields,
            "raw_text": raw_text,
            "ocr_results": clean_results,
            "ocr_meta": ocr_meta,
            "engine_used": engine_used,
            "ocr_available": engine_used is not None,
        }

    def _parse_fields(
        self,
        raw_text: str,
        document_type: str,
        ocr_results: Optional[List[Dict[str, Any]]] = None,
        ocr_meta: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Map extracted text into structured Indian identity document fields."""
        if ocr_meta is None:
            ocr_meta = {}
        ocr_meta.setdefault("field_confidences", {})
        ocr_meta.setdefault("ocr_uncertainties", [])

        if not raw_text or not raw_text.strip():
            return {}

        text_upper = raw_text.upper()
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        fields: Dict[str, Any] = {}

        conf_by_text: Dict[str, float] = {}
        for item in ocr_results or []:
            t = str(item.get("text", "")).strip()
            if t:
                conf_by_text[t.upper()] = float(item.get("confidence", 1.0))

        # 1. Dates (DOB & Expiry/Validity)
        all_dates = re.findall(r"\b(\d{2}[/-]\d{2}[/-]\d{4})\b", raw_text)
        dob_match = re.search(
            r"(?:DOB|D\.O\.B|BIRTH|DATE OF BIRTH)[:\s/]*(\d{2}[/-]\d{2}[/-]\d{4})",
            text_upper,
        )
        if dob_match:
            fields["dob"] = dob_match.group(1).replace("-", "/")
        elif all_dates:
            fields["dob"] = all_dates[0].replace("-", "/")
        else:
            yob_match = re.search(r"(?:YOB|YEAR OF BIRTH)[:\s]*(\d{4})", text_upper)
            if yob_match:
                fields["dob"] = f"01/01/{yob_match.group(1)}"

        exp_match = re.search(
            r"(?:EXPIRY|VALID\s*TILL|VALIDITY|DATE OF EXPIRY|VALID\s*UPTO)[:\s]*(\d{2}[/-]\d{2}[/-]\d{4})",
            text_upper,
        )
        if exp_match:
            exp_val = exp_match.group(1).replace("-", "/")
            key = "validity" if document_type == "driving_license" else "expiry_date"
            fields[key] = exp_val

        # 2. Gender (word-boundary safe)
        if re.search(r"\bTRANSGENDER\b", text_upper):
            fields["gender"] = "Transgender"
        elif re.search(r"\bFEMALE\b|/\s*F\b", text_upper):
            fields["gender"] = "Female"
        elif re.search(r"\bMALE\b|/\s*M\b", text_upper):
            fields["gender"] = "Male"

        # 3. Document-specific identifiers
        if document_type in ("aadhaar", "unknown"):
            # Detect Aadhaar front vs back side hints
            has_back_markers = any(
                kw in text_upper
                for kw in ("ADDRESS", "C/O", "S/O", "W/O", "D/O", "HELP@UIDAI", "WWW.UIDAI", "1947", "PIN")
            )
            has_front_markers = any(
                kw in text_upper
                for kw in ("DOB", "D.O.B", "YEAR OF BIRTH", "MALE", "FEMALE", "TRANSGENDER")
            )
            if has_front_markers and has_back_markers:
                ocr_meta["aadhaar_side"] = "both"
            elif has_back_markers and not has_front_markers:
                ocr_meta["aadhaar_side"] = "back"
            elif has_front_markers:
                ocr_meta["aadhaar_side"] = "front"
            else:
                ocr_meta["aadhaar_side"] = "unknown"

            # Identify 16-digit Virtual IDs (VID) separately so their prefix is never mistaken for a 12-digit Aadhaar
            vid_matches = re.findall(r"(?<!\d)(\d{4}[ \t-]*\d{4}[ \t-]*\d{4}[ \t-]*\d{4})(?!\d)", raw_text)
            if vid_matches:
                vid_digits = re.sub(r"\D+", "", vid_matches[0])
                ocr_meta["virtual_id"] = f"{vid_digits[:4]} {vid_digits[4:8]} {vid_digits[8:12]} {vid_digits[12:16]}"

            # Identify masked Aadhaar (e.g., XXXX XXXX 1234 or **** **** 1234)
            masked_match = re.search(r"\b([X*]{4}[ \t-]+[X*]{4}[ \t-]+\d{4})\b", text_upper)
            if masked_match:
                ocr_meta["aadhaar_masked"] = re.sub(r"\s+", " ", masked_match.group(1)).strip()

            # Scrub 16-digit VIDs, Enrolment IDs (XXXX/XXXXX/XXXXX), and labeled VID/helpline lines before 12-digit scan
            vid_span_pattern = re.compile(r"(?<!\d)\d{4}[ \t-]*\d{4}[ \t-]*\d{4}[ \t-]*\d{4}(?!\d)")
            enrol_span_pattern = re.compile(r"\b\d{4}/\d{5}/\d{5}\b")
            scrubbed_lines = []
            for ln in lines:
                ln_upper = ln.upper()
                if any(tag in ln_upper for tag in ("VID", "VIRTUAL ID", "ENROL", "ENROLL", "1800", "HELPLINE")):
                    continue
                ln_clean = vid_span_pattern.sub(" ", ln)
                ln_clean = enrol_span_pattern.sub(" ", ln_clean)
                scrubbed_lines.append((ln, ln_clean))

            # Match 12-digit Aadhaar candidates strictly excluding 16-digit VIDs and Enrolment IDs
            aadhaar_pattern = re.compile(r"(?<!\d)(?<!/)(\d{4}[ \t-]*\d{4}[ \t-]*\d{4})(?!(?:[ \t-]*\d{4})|\d|/)")
            candidate_entries: List[Dict[str, Any]] = []

            for ln, ln_clean in scrubbed_lines:
                ln_upper = ln.upper()
                for m in aadhaar_pattern.finditer(ln_clean):
                    digits = re.sub(r"\D+", "", m.group(1))
                    if len(digits) != 12:
                        continue
                    formatted = f"{digits[:4]} {digits[4:8]} {digits[8:12]}"
                    # Find closest OCR box confidence for this line
                    tok_conf = conf_by_text.get(ln_upper)
                    if tok_conf is None and ocr_results:
                        matching_confs = [
                            float(item.get("confidence", 1.0))
                            for item in ocr_results
                            if item.get("text") and (
                                item["text"].strip().upper() in ln_upper
                                or any(part in item["text"] for part in (digits[:4], digits[4:8], digits[8:12]))
                            )
                        ]
                        tok_conf = min(matching_confs) if matching_confs else None
                    candidate_entries.append({
                        "value": formatted,
                        "digits": digits,
                        "confidence": round(tok_conf, 4) if tok_conf is not None else None,
                        "line": ln,
                        "leading_valid": digits[0] not in ("0", "1"),
                    })

            if not candidate_entries and scrubbed_lines:
                collapsed = re.sub(r"(\d)\s*\n\s*(\d)", r"\1 \2", "\n".join(clean for _, clean in scrubbed_lines))
                for m in aadhaar_pattern.finditer(collapsed):
                    digits = re.sub(r"\D+", "", m.group(1))
                    if len(digits) == 12:
                        candidate_entries.append({
                            "value": f"{digits[:4]} {digits[4:8]} {digits[8:12]}",
                            "digits": digits,
                            "confidence": None,
                            "line": m.group(0),
                            "leading_valid": digits[0] not in ("0", "1"),
                        })

            if candidate_entries:
                from ml.models.ocr_pipeline.validator import verhoeff_checksum_valid

                # Prefer candidates that have valid leading digit (2-9) and valid Verhoeff (if multiple exist),
                # then highest OCR confidence, preserving original OCR digits without silent mutation.
                ranked = sorted(
                    candidate_entries,
                    key=lambda c: (
                        1 if (c["leading_valid"] and verhoeff_checksum_valid(c["digits"])) else 0,
                        1 if c["leading_valid"] else 0,
                        c["confidence"] if c["confidence"] is not None else 0.85,
                    ),
                    reverse=True,
                )
                chosen = ranked[0]
                fields["aadhaar_number"] = chosen["value"]
                ocr_meta["aadhaar_candidates"] = candidate_entries
                if chosen["confidence"] is not None:
                    ocr_meta["field_confidences"]["aadhaar_number"] = chosen["confidence"]
                    if chosen["confidence"] < 0.85:
                        ocr_meta["ocr_uncertainties"].append(
                            f"Low OCR confidence ({chosen['confidence']:.2f}) on extracted Aadhaar number; manual verification advised."
                        )
            else:
                # Preserve ambiguous/truncated OCR Aadhaar-like tokens without silent character substitution
                ambiguous_matches = re.findall(
                    r"(?<!\w)([0-9OIlSBZ]{4}[ \t-]+[0-9OIlSBZ]{4}[ \t-]+[0-9OIlSBZ]{4})(?!\w)",
                    raw_text,
                )
                ambiguous_tokens = [
                    tok for tok in ambiguous_matches
                    if sum(ch.isdigit() for ch in tok) >= 8 and any(ch in "OIlSBZ" for ch in tok)
                ]
                if ambiguous_tokens:
                    ocr_meta["ambiguous_aadhaar_tokens"] = ambiguous_tokens
                    ocr_meta["ocr_uncertainties"].append(
                        f"OCR extracted Aadhaar-like sequence containing ambiguous characters ({ambiguous_tokens[0]}); original output preserved for manual review."
                    )
                else:
                    # Check for truncated 9-11 digit Aadhaar-like sequence
                    trunc_matches = re.findall(r"(?<!\d)(\d{4}[ \t-]+\d{4}[ \t-]+\d{1,3})(?!\d)", raw_text)
                    if trunc_matches:
                        ocr_meta["truncated_aadhaar_tokens"] = trunc_matches
                        ocr_meta["ocr_uncertainties"].append(
                            f"Extracted Aadhaar-like digit sequence appears truncated ({trunc_matches[0]}); manual verification required."
                        )
                    elif ocr_meta.get("aadhaar_masked"):
                        ocr_meta["ocr_uncertainties"].append(
                            f"Masked Aadhaar detected ({ocr_meta['aadhaar_masked']}); full 12-digit number is not visible for Verhoeff verification."
                        )
                    elif ocr_meta.get("virtual_id") and document_type == "aadhaar":
                        ocr_meta["ocr_uncertainties"].append(
                            f"16-digit Virtual ID ({ocr_meta['virtual_id']}) detected without an unmasked 12-digit Aadhaar number."
                        )
                    elif ocr_meta.get("aadhaar_side") == "back" and document_type == "aadhaar":
                        ocr_meta["ocr_uncertainties"].append(
                            "Image appears to be the back side of an Aadhaar card; 12-digit Aadhaar number not extracted."
                        )

        pan_match = re.search(r"\b([A-Z]{5}[0-9]{4}[A-Z])\b", text_upper)
        if pan_match and document_type in ("pan", "unknown"):
            fields["pan_number"] = pan_match.group(1)

        voter_match = re.search(r"\b([A-Z]{3}[0-9]{7})\b", text_upper)
        if voter_match and document_type in ("voter_id", "unknown"):
            fields["voter_id_number"] = voter_match.group(1)

        dl_match = re.search(r"\b([A-Z]{2}[0-9]{2}[\s-]?[0-9]{4}[0-9]{7})\b", text_upper)
        if dl_match and document_type in ("driving_license", "unknown"):
            fields["dl_number"] = dl_match.group(1)

        passport_match = re.search(r"\b([A-Z][0-9]{7})\b", text_upper)
        if passport_match and document_type in ("passport", "unknown"):
            fields["passport_number"] = passport_match.group(1)

        mrz_lines = [ln.replace(" ", "") for ln in lines if "<" in ln and len(ln.replace(" ", "")) >= 28]
        if len(mrz_lines) >= 2 and document_type in ("passport", "unknown"):
            fields["mrz"] = "\n".join(mrz_lines[:2])
            if "IND" in mrz_lines[0] or "IND" in mrz_lines[1]:
                fields.setdefault("nationality", "IND")

        # 4. Name / Father's Name extraction
        # For PAN cards, ignore any Hindi header noise appearing BEFORE "INCOME TAX" / "GOVT"
        start_idx = 0
        if document_type == "pan":
            for idx, ln in enumerate(lines):
                if "INCOME TAX" in ln.upper() or "GOVT" in ln.upper():
                    start_idx = idx + 1
                    break

        scoped_lines = lines[start_idx:]

        for idx, ln in enumerate(scoped_lines):
            upper = ln.upper()
            if ("FATHER" in upper or "S/O" in upper or "D/O" in upper or "W/O" in upper) and idx + 1 < len(scoped_lines):
                nxt = re.sub(r"[^A-Za-z\s.]", "", scoped_lines[idx + 1]).strip()
                if re.match(r"^[A-Za-z][A-Za-z\s.]{2,40}$", nxt) and not _SKIP_WORDS_PATTERN.search(nxt):
                    rel_key = "relation_name" if document_type == "voter_id" else "father_name"
                    fields.setdefault(rel_key, nxt)
            if re.search(r"\bNAME\b", upper) and "FATHER" not in upper and "SURNAME" not in upper and "NOMINEE" not in upper:
                after_colon = re.sub(r"^.*?\bNAME\b[:\s-]*", "", ln, flags=re.IGNORECASE).strip()
                if (
                    re.match(r"^[A-Za-z][A-Za-z\s.]{2,40}$", after_colon)
                    and not after_colon.lower().startswith("of ")
                    and not _SKIP_WORDS_PATTERN.search(after_colon)
                ):
                    fields.setdefault("name", after_colon)
                elif idx + 1 < len(scoped_lines):
                    nxt = re.sub(r"[^A-Za-z\s.]", "", scoped_lines[idx + 1]).strip()
                    if re.match(r"^[A-Za-z][A-Za-z\s.]{2,40}$", nxt) and not _SKIP_WORDS_PATTERN.search(nxt):
                        fields.setdefault("name", nxt)

        # Rank clean alphabetic candidate lines in document reading order
        candidates: List[tuple[int, float, str]] = []
        for idx, ln in enumerate(scoped_lines):
            if _SKIP_WORDS_PATTERN.search(ln):
                continue
            clean_line = re.sub(r"[^A-Za-z\s.]", " ", ln)
            clean_line = re.sub(r"\s+", " ", clean_line).strip()
            # Filter trailing single-digit/letter OCR artifacts (e.g. "LAXMAN LATO BARNWAL 4")
            words = [w for w in clean_line.split() if len(w) >= 2 or w.endswith(".")]
            clean_line = " ".join(words)
            if 3 <= len(clean_line) <= 45 and re.match(r"^[A-Za-z][A-Za-z\s.]{2,}$", clean_line):
                token_conf = conf_by_text.get(ln.upper(), 0.85)
                if token_conf < 0.70 and len(words) == 1:
                    continue
                if document_type == "pan" and not clean_line.isupper():
                    # Printed PAN names are uppercase; skip mixed-case Hindi OCR noise
                    continue
                candidates.append((idx, token_conf, clean_line))

        if document_type == "pan":
            # On PAN cards, Name appears first, Father's Name appears second
            multi_word = [c for c in candidates if len(c[2].split()) >= 2]
            ordered = multi_word if multi_word else candidates
            if ordered and "name" not in fields:
                fields["name"] = ordered[0][2]
            if len(ordered) >= 2 and "father_name" not in fields:
                fields["father_name"] = ordered[1][2]
        else:
            scored = sorted(
                candidates,
                key=lambda c: (c[1] + (0.25 if len(c[2].split()) >= 2 else 0.0) - c[0] * 0.01),
                reverse=True,
            )
            if scored and "name" not in fields:
                fields["name"] = scored[0][2]

        return fields
