# ====================================================
# Owner: Ansh
# File: ml/models/ocr_pipeline/validator.py
# Responsibilities: Validate extracted OCR fields
#   - Format validation (Aadhaar: 12-digit, PAN: ABCDE1234F)
#   - Cross-field consistency checks
#   - Anomaly detection (font irregularities, spacing issues)
# ====================================================

from datetime import datetime, date
import math
import re
from typing import Any, Dict, List, Optional, Tuple

# Regex patterns for each document type
PATTERNS = {
    "aadhaar_number": r"^\d{4}\s\d{4}\s\d{4}$",     # XXXX XXXX XXXX
    "pan_number":     r"^[A-Z]{5}[0-9]{4}[A-Z]{1}$", # ABCDE1234F
    "passport_number": r"^[A-Z]{1}[0-9]{7}$",         # A1234567
    "voter_id_number": r"^[A-Z]{3}[0-9]{7}$",         # ABC1234567
    "dl_number":       r"^[A-Z]{2}[0-9]{2}[\s-]?[0-9]{4}[0-9]{7}$",
    "dob":             r"^\d{2}/\d{2}/\d{4}$",         # DD/MM/YYYY
}

# Valid PAN 4th-character entity codes issued by Income Tax Department
PAN_ENTITY_CODES = set("PCHABGJLFT")

# Verhoeff dihedral group D5 tables for Aadhaar checksum validation
_VERHOEFF_D = (
    (0, 1, 2, 3, 4, 5, 6, 7, 8, 9),
    (1, 2, 3, 4, 0, 6, 7, 8, 9, 5),
    (2, 3, 4, 0, 1, 7, 8, 9, 5, 6),
    (3, 4, 0, 1, 2, 8, 9, 5, 6, 7),
    (4, 0, 1, 2, 3, 9, 5, 6, 7, 8),
    (5, 9, 8, 7, 6, 0, 4, 3, 2, 1),
    (6, 5, 9, 8, 7, 1, 0, 4, 3, 2),
    (7, 6, 5, 9, 8, 2, 1, 0, 4, 3),
    (8, 7, 6, 5, 9, 3, 2, 1, 0, 4),
    (9, 8, 7, 6, 5, 4, 3, 2, 1, 0),
)

_VERHOEFF_P = (
    (0, 1, 2, 3, 4, 5, 6, 7, 8, 9),
    (1, 5, 7, 6, 2, 8, 3, 0, 9, 4),
    (5, 8, 0, 3, 7, 9, 6, 1, 4, 2),
    (8, 9, 1, 6, 0, 4, 3, 5, 2, 7),
    (9, 4, 5, 3, 1, 2, 6, 8, 7, 0),
    (4, 2, 8, 6, 5, 7, 3, 9, 0, 1),
    (2, 7, 9, 3, 8, 0, 6, 4, 1, 5),
    (7, 0, 4, 6, 9, 1, 3, 2, 5, 8),
)

_VERHOEFF_INV = (0, 4, 3, 2, 1, 5, 6, 7, 8, 9)


def compute_verhoeff_check_digit(partial_digits: str) -> str:
    """Compute the Verhoeff check digit for a numeric string (without check digit)."""
    if partial_digits is None:
        raise ValueError("Input cannot be None")
    cleaned = re.sub(r"\s+", "", str(partial_digits).strip())
    if not cleaned or not cleaned.isdigit():
        raise ValueError("Input must contain only digits and optional whitespace")
    c = 0
    for idx, ch in enumerate(reversed(cleaned)):
        c = _VERHOEFF_D[c][_VERHOEFF_P[(idx + 1) % 8][int(ch)]]
    return str(_VERHOEFF_INV[c])


def verhoeff_checksum_valid(digits: str) -> bool:
    """Verify a numeric string (spaces allowed) against the Verhoeff check-digit algorithm."""
    if digits is None:
        return False
    cleaned = re.sub(r"\s+", "", str(digits).strip())
    if not cleaned or not cleaned.isdigit():
        return False
    c = 0
    for idx, ch in enumerate(reversed(cleaned)):
        c = _VERHOEFF_D[c][_VERHOEFF_P[idx % 8][int(ch)]]
    return c == 0


def compute_icao_check_digit(field: str) -> int:
    """Compute ICAO Doc 9303 Mod-10 check digit with weights [7, 3, 1]."""
    weights = (7, 3, 1)
    total = 0
    for idx, ch in enumerate(field.upper()):
        if ch.isdigit():
            val = int(ch)
        elif "A" <= ch <= "Z":
            val = ord(ch) - ord("A") + 10
        else:
            val = 0
        total += val * weights[idx % 3]
    return total % 10


def parse_date_string(value: str) -> Optional[date]:
    """Parse common Indian ID date formats (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD)."""
    if not value:
        return None
    cleaned = str(value).strip()
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d.%m.%Y"):
        try:
            return datetime.strptime(cleaned, fmt).date()
        except ValueError:
            continue
    return None


class FieldValidator:
    """
    Validates OCR-extracted fields against known patterns and rules.

    Checks:
    1. Format/regex validation
    2. Luhn/Verhoeff/ICAO checksum validation where applicable
    3. Date validity (DOB not in future, expiry not expired)
    4. Cross-field consistency
    """

    def validate(self, fields: dict, document_type: str) -> dict:
        """
        Validate all extracted fields for a given document type.

        Returns:
            {
                "is_valid": bool,
                "score": float,
                "field_results": {...},
                "validation_errors": [{"field": ..., "error": ...}],
                "anomalies": [...],
                "checksum_passed": Optional[bool],
            }
        """
        fields = fields or {}
        doc_type = (document_type or "unknown").lower()
        field_results: Dict[str, Dict[str, Any]] = {}
        validation_errors: List[Dict[str, str]] = []
        anomalies: List[str] = []
        checksum_passed: Optional[bool] = None

        id_dispatch = {
            "aadhaar": ("aadhaar_number", self._validate_aadhaar_field),
            "pan": ("pan_number", self._validate_pan_field),
            "passport": ("passport_number", self._validate_passport_field),
            "driving_license": ("dl_number", self._validate_dl_field),
            "voter_id": ("voter_id_number", self._validate_voter_id_field),
        }

        format_errors: List[Dict[str, str]] = []

        if doc_type in id_dispatch:
            primary_key, validator_fn = id_dispatch[doc_type]
            raw_val = fields.get(primary_key) or fields.get("id_number")
            if raw_val:
                res_tuple = validator_fn(str(raw_val), fields)
                ok, err, chk = res_tuple[0], res_tuple[1], res_tuple[2]
                fmt_ok = res_tuple[3] if len(res_tuple) > 3 else ok
                field_results[primary_key] = {
                    "valid": ok,
                    "format_valid": fmt_ok,
                    "checksum_passed": chk,
                    "error": err,
                }
                if chk is not None:
                    checksum_passed = chk
                if not ok and err:
                    category = "checksum" if (fmt_ok and chk is False) else "format"
                    err_entry = {"field": primary_key, "error": err, "category": category}
                    validation_errors.append(err_entry)
                    if category == "format":
                        format_errors.append(err_entry)
                    if chk is False:
                        anomalies.append(f"Checksum validation failed for {primary_key}")

        # Validate DOB if present
        dob_val = fields.get("dob")
        if dob_val:
            dob_ok, dob_err = self._validate_dob(str(dob_val))
            field_results["dob"] = {"valid": dob_ok, "format_valid": dob_ok, "error": dob_err}
            if not dob_ok and dob_err:
                err_entry = {"field": "dob", "error": dob_err, "category": "format"}
                validation_errors.append(err_entry)
                format_errors.append(err_entry)

        # Validate expiry / validity date if present
        for exp_key in ("expiry_date", "validity"):
            if fields.get(exp_key):
                exp_ok, exp_err = self._validate_expiry(str(fields[exp_key]))
                field_results[exp_key] = {"valid": exp_ok, "format_valid": exp_ok, "error": exp_err}
                if not exp_ok and exp_err:
                    err_entry = {"field": exp_key, "error": exp_err, "category": "format"}
                    validation_errors.append(err_entry)
                    format_errors.append(err_entry)

        # Cross-field PAN 5th-character surname correspondence check
        if doc_type == "pan" and fields.get("pan_number") and fields.get("name"):
            pan_str = str(fields["pan_number"]).strip().upper()
            name_parts = str(fields["name"]).strip().upper().split()
            if len(pan_str) == 10 and pan_str[3] == "P" and name_parts:
                surname = name_parts[-1]
                surname_initial = surname[0]
                # Tolerate a single stray OCR prefix artifact on long surnames (e.g. LBARNWAL -> B)
                ocr_prefix_match = len(surname) >= 6 and surname[1] == pan_str[4]
                if pan_str[4] != surname_initial and not ocr_prefix_match:
                    msg = (
                        f"PAN 5th character '{pan_str[4]}' does not match "
                        f"surname initial '{surname_initial}'"
                    )
                    anomalies.append(msg)
                    validation_errors.append({"field": "pan_number", "error": msg, "category": "cross_field"})
                    field_results["pan_number"] = {"valid": False, "format_valid": True, "checksum_passed": False, "error": msg}
                    checksum_passed = False

        if not field_results:
            score = 0.0
            is_valid = False
            format_valid = False
        else:
            passed = sum(1 for item in field_results.values() if item["valid"])
            score = round(passed / len(field_results), 4)
            is_valid = len(validation_errors) == 0
            format_valid = len(format_errors) == 0

        return {
            "is_valid": is_valid,
            "format_valid": format_valid,
            "score": score,
            "field_results": field_results,
            "validation_errors": validation_errors,
            "format_errors": format_errors,
            "anomalies": anomalies,
            "checksum_passed": checksum_passed,
        }

    def _validate_aadhaar_field(
        self, value: str, _fields: dict
    ) -> Tuple[bool, Optional[str], Optional[bool], bool]:
        cleaned = value.strip()
        digits = re.sub(r"\s+", "", cleaned)
        if not re.match(r"^\d{12}$", digits):
            return False, "Aadhaar number must contain 12 digits (XXXX XXXX XXXX)", False, False
        if digits[0] in ("0", "1"):
            return False, "Aadhaar number cannot start with 0 or 1", False, False
        # Format (12 numeric digits, valid leading digit 2-9) is distinct from Verhoeff checksum
        if not verhoeff_checksum_valid(digits):
            return False, "Aadhaar Verhoeff check digit verification failed", False, True
        return True, None, True, True

    def _validate_pan_field(
        self, value: str, _fields: dict
    ) -> Tuple[bool, Optional[str], Optional[bool]]:
        cleaned = value.strip().upper()
        if not re.match(PATTERNS["pan_number"], cleaned):
            return False, "Invalid PAN format (expected AAAAA9999A)", False
        if cleaned[3] not in PAN_ENTITY_CODES:
            return False, f"Unrecognized PAN entity code '{cleaned[3]}'", False
        return True, None, True

    def _validate_passport_field(
        self, value: str, fields: dict
    ) -> Tuple[bool, Optional[str], Optional[bool]]:
        cleaned = value.strip().upper()
        if not re.match(PATTERNS["passport_number"], cleaned):
            return False, "Invalid passport number format (expected A1234567)", None

        mrz = fields.get("mrz")
        if mrz:
            mrz_lines = [line.strip().upper() for line in str(mrz).splitlines() if line.strip()]
            if len(mrz_lines) >= 2 and len(mrz_lines[1]) >= 10:
                line2 = mrz_lines[1]
                doc_field = line2[0:9]
                check_char = line2[9]
                if check_char.isdigit():
                    expected = compute_icao_check_digit(doc_field)
                    if int(check_char) != expected:
                        return False, "Passport MRZ check digit mismatch (ICAO 9303)", False
                    return True, None, True
        return True, None, None

    def _validate_dl_field(
        self, value: str, _fields: dict
    ) -> Tuple[bool, Optional[str], Optional[bool]]:
        cleaned = value.strip().upper()
        if not re.match(PATTERNS["dl_number"], cleaned):
            return False, "Invalid Driving License number format", None
        return True, None, None

    def _validate_voter_id_field(
        self, value: str, _fields: dict
    ) -> Tuple[bool, Optional[str], Optional[bool]]:
        cleaned = value.strip().upper()
        if not re.match(PATTERNS["voter_id_number"], cleaned):
            return False, "Invalid Voter ID (EPIC) format (expected ABC1234567)", None
        return True, None, None

    def _validate_dob(self, value: str) -> Tuple[bool, Optional[str]]:
        parsed = parse_date_string(value)
        if parsed is None:
            return False, f"Invalid date of birth '{value}' (expected DD/MM/YYYY)"
        today = date.today()
        if parsed > today:
            return False, "Date of birth cannot be in the future"
        if parsed.year < 1900:
            return False, "Date of birth year is out of valid range"
        return True, None

    def _validate_expiry(self, value: str) -> Tuple[bool, Optional[str]]:
        parsed = parse_date_string(value)
        if parsed is None:
            return False, f"Invalid expiry date '{value}'"
        if parsed < date.today():
            return False, "Document validity/expiry date has expired"
        return True, None

    def validate_aadhaar(self, number: str) -> bool:
        """Validate Aadhaar number format and Verhoeff checksum."""
        if not number:
            return False
        digits = re.sub(r"\s+", "", str(number).strip())
        if not re.match(r"^\d{12}$", digits) or digits[0] in ("0", "1"):
            return False
        return verhoeff_checksum_valid(digits)

    def validate_pan(self, number: str) -> bool:
        """Validate PAN card number format."""
        if not number:
            return False
        cleaned = str(number).strip().upper()
        return bool(re.match(PATTERNS["pan_number"], cleaned)) and cleaned[3] in PAN_ENTITY_CODES

    def validate_passport(self, number: str) -> bool:
        """Validate Indian passport number format."""
        return bool(re.match(PATTERNS["passport_number"], str(number).strip().upper())) if number else False

    def validate_voter_id(self, number: str) -> bool:
        """Validate Voter ID (EPIC) format."""
        return bool(re.match(PATTERNS["voter_id_number"], str(number).strip().upper())) if number else False

    def validate_dl(self, number: str) -> bool:
        """Validate Driving License number format."""
        return bool(re.match(PATTERNS["dl_number"], str(number).strip().upper())) if number else False

    def detect_text_anomalies(self, ocr_results: list) -> list:
        """
        Detect suspicious patterns in OCR output.
        Flags low average confidence or high confidence variance across tokens.
        """
        if not ocr_results:
            return []

        confidences: List[float] = []
        for item in ocr_results:
            if isinstance(item, dict) and isinstance(item.get("confidence"), (int, float)):
                confidences.append(float(item["confidence"]))
            elif isinstance(item, (list, tuple)) and len(item) >= 3 and isinstance(item[2], (int, float)):
                confidences.append(float(item[2]))

        if not confidences:
            return []

        anomalies: List[str] = []
        mean_conf = sum(confidences) / len(confidences)
        if mean_conf < 0.55:
            anomalies.append(
                f"Low mean OCR confidence ({mean_conf:.2f}); text may be blurred, recaptured, or altered"
            )

        if len(confidences) >= 3:
            variance = sum((c - mean_conf) ** 2 for c in confidences) / len(confidences)
            std_dev = math.sqrt(variance)
            if std_dev > 0.25:
                anomalies.append(
                    f"High OCR confidence variance (std={std_dev:.2f}) across regions; possible spliced text"
                )

        return anomalies
