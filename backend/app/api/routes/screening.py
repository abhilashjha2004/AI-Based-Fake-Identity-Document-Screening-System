# ====================================================
# Owner: Ansh
# File: backend/app/api/routes/screening.py
# Responsibilities: Trigger ML analysis, fetch results, history
# ====================================================

from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from pydantic import BaseModel

from app.core.database import get_db
from app.core.security import get_current_user_id
from app.models.document import DocumentStatus
from app.models.screening_result import ScreeningResult, Verdict
from app.services.screening_service import execute_and_store_screening
from app.services.storage_service import storage_service

router = APIRouter()


class AnalyzeRequest(BaseModel):
    document_id: Optional[str] = None
    doc_id: Optional[str] = None


@router.post("/analyze")
async def analyze_document(
    doc_id: Optional[str] = Query(None),
    payload: Optional[AnalyzeRequest] = Body(None),
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    target_doc_id = (
        doc_id
        or (payload.document_id if payload else None)
        or (payload.doc_id if payload else None)
    )
    if not target_doc_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Document ID is required via 'doc_id' query param or 'document_id' body field.",
        )

    doc_record = await db["documents"].find_one({"_id": target_doc_id, "user_id": current_user_id})
    if not doc_record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    restored_path = await storage_service.ensure_local_file(doc_record, db=db)
    file_path = str(restored_path) if restored_path else None
    if not file_path or not Path(file_path).exists():
        await db["documents"].update_one(
            {"_id": target_doc_id},
            {"$set": {"status": DocumentStatus.FAILED.value, "updated_at": datetime.now(timezone.utc)}},
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uploaded document file not found on storage.",
        )

    await db["documents"].update_one(
        {"_id": target_doc_id},
        {"$set": {"status": DocumentStatus.PROCESSING.value, "updated_at": datetime.now(timezone.utc)}},
    )

    try:
        return await execute_and_store_screening(
            db=db,
            doc_id=target_doc_id,
            user_id=current_user_id,
            file_path=file_path,
            doc_type_hint=doc_record.get("document_type"),
        )
    except Exception as exc:
        await db["documents"].update_one(
            {"_id": target_doc_id},
            {"$set": {"status": DocumentStatus.FAILED.value, "updated_at": datetime.now(timezone.utc)}},
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Screening analysis failed: {exc}",
        )


@router.get("/result/{result_id}")
async def get_screening_result(
    result_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    doc = await db["screening_results"].find_one(
        {
            "user_id": current_user_id,
            "$or": [{"_id": result_id}, {"document_id": result_id}],
        }
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Screening result not found")
    return ScreeningResult.from_mongo(doc)


@router.get("/history")
async def get_screening_history(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    offset = (page - 1) * limit
    total = await db["screening_results"].count_documents({"user_id": current_user_id})
    cursor = (
        db["screening_results"]
        .find({"user_id": current_user_id})
        .sort("created_at", -1)
        .skip(offset)
        .limit(limit)
    )
    docs = await cursor.to_list(length=limit)
    items = [ScreeningResult.from_mongo(d) for d in docs]
    return {"items": items, "total": total, "page": page, "limit": limit}


@router.get("/stats")
async def get_stats(
    current_user_id: str = Depends(get_current_user_id),
    db=Depends(get_db),
):
    total = await db["screening_results"].count_documents({"user_id": current_user_id})
    fraud_count = await db["screening_results"].count_documents({
        "user_id": current_user_id,
        "verdict": {"$in": [Verdict.SUSPICIOUS.value, Verdict.FAKE.value]},
    })
    success_rate = ((total - fraud_count) / total * 100) if total > 0 else 100.0
    return {"total": total, "fraud_count": fraud_count, "success_rate": round(success_rate, 2)}
