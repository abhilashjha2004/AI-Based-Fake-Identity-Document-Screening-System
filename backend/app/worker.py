import asyncio
from celery import Celery

from app.core.config import settings
from app.core.database import get_database
from app.services.screening_service import execute_and_store_screening

celery_app = Celery(
    "screening_worker",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
)


@celery_app.task(name="app.worker.screen_document_task")
def screen_document_task(doc_id: str, user_id: str, file_path: str, doc_type_hint: str | None = None):
    """Celery background task executing the async ML screening pipeline."""
    db = get_database()
    result = asyncio.run(
        execute_and_store_screening(
            db=db,
            doc_id=doc_id,
            user_id=user_id,
            file_path=file_path,
            doc_type_hint=doc_type_hint,
        )
    )
    return result.model_dump()
