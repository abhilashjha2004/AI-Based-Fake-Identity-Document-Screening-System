from datetime import datetime, timezone
from typing import Any, Dict, Optional

from app.models.document import DocumentStatus, DocumentType
from app.models.screening_result import ScreeningResult, Verdict
from app.services.ml_service import ml_service


async def execute_and_store_screening(
    db: Any,
    doc_id: str,
    user_id: str,
    file_path: str,
    doc_type_hint: Optional[str] = None,
) -> ScreeningResult:
    """
    Run the ML screening pipeline for a document, upsert the ScreeningResult
    record in MongoDB, and update the parent Document's status and type.
    """
    analysis = await ml_service.analyze_document(
        file_path,
        document_type_hint=doc_type_hint,
    )

    existing_result = await db["screening_results"].find_one({"document_id": doc_id})
    result_kwargs: Dict[str, Any] = {
        "document_id": doc_id,
        "user_id": user_id,
        "verdict": Verdict(analysis["verdict"]),
        "confidence_score": analysis["confidence_score"],
        "forgery_score": analysis["forgery_score"],
        "ocr_validation_score": analysis.get("ocr_validation_score"),
        "ocr_confidence": analysis.get("ocr_confidence"),
        "ocr_fields": analysis.get("ocr_fields") or {},
        "fraud_indicators": analysis.get("fraud_indicators") or [],
        "validation_errors": analysis.get("validation_errors") or [],
        "assessment_summary": analysis.get("assessment_summary"),
        "processing_time_ms": analysis.get("processing_time_ms"),
    }
    if existing_result and existing_result.get("_id"):
        result_kwargs["id"] = str(existing_result["_id"])

    screening_result = ScreeningResult(**result_kwargs)
    await db["screening_results"].update_one(
        {"document_id": doc_id},
        {"$set": screening_result.to_mongo()},
        upsert=True,
    )

    resolved_type = doc_type_hint
    if not resolved_type or resolved_type == DocumentType.UNKNOWN.value:
        candidate = analysis.get("document_type")
        resolved_type = (
            candidate if candidate in {t.value for t in DocumentType} else DocumentType.UNKNOWN.value
        )

    await db["documents"].update_one(
        {"_id": doc_id},
        {
            "$set": {
                "status": DocumentStatus.COMPLETED.value,
                "document_type": resolved_type,
                "updated_at": datetime.now(timezone.utc),
            }
        },
    )
    return screening_result

