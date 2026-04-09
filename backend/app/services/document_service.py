import json
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile
from redis import Redis
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.models.document import Document, DocumentEvent
from app.tasks.worker import process_document


class DocumentService:
    def __init__(self, db: Session):
        self.db = db
        self.redis = Redis.from_url(settings.redis_url, decode_responses=True)

    async def create_document(self, upload: UploadFile) -> Document:
        upload_dir = Path(settings.upload_dir)
        upload_dir.mkdir(parents=True, exist_ok=True)

        extension = Path(upload.filename or "").suffix
        saved_name = f"{uuid.uuid4()}{extension}"
        file_path = upload_dir / saved_name

        content = await upload.read()
        file_path.write_bytes(content)

        document = Document(
            filename=upload.filename or saved_name,
            file_type=upload.content_type or "application/octet-stream",
            file_size=len(content),
            storage_path=str(file_path),
            status="queued",
            progress=5,
        )
        self.db.add(document)
        self.db.flush()
        self._add_event(document, "job_queued", "Document uploaded and queued.", 5)
        self.db.commit()
        self.db.refresh(document)

        task = process_document.delay(document.id)
        document.celery_task_id = task.id
        self.db.commit()
        self.db.refresh(document)
        return document

    def list_documents(
        self, search: str | None, status: str | None, sort_by: str, sort_order: str
    ) -> list[Document]:
        query = self.db.query(Document)

        if search:
            term = f"%{search.lower()}%"
            query = query.filter(
                or_(
                    Document.filename.ilike(term),
                    Document.title.ilike(term),
                    Document.category.ilike(term),
                )
            )

        if status:
            query = query.filter(Document.status == status)

        sort_column = getattr(Document, sort_by, Document.created_at)
        ordering = asc(sort_column) if sort_order == "asc" else desc(sort_column)
        return query.order_by(ordering).all()

    def get_document(self, document_id: int) -> Document:
        document = (
            self.db.query(Document)
            .options(selectinload(Document.events))
            .filter(Document.id == document_id)
            .first()
        )
        if not document:
            raise HTTPException(status_code=404, detail="Document not found.")
        return document

    def get_events(self, document_id: int) -> list[DocumentEvent]:
        self.get_document(document_id)
        return (
            self.db.query(DocumentEvent)
            .filter(DocumentEvent.document_id == document_id)
            .order_by(DocumentEvent.created_at.asc())
            .all()
        )

    def retry_document(self, document_id: int) -> None:
        document = self.get_document(document_id)
        if document.status != "failed":
            raise HTTPException(status_code=400, detail="Only failed documents can be retried.")

        document.status = "queued"
        document.progress = 5
        document.error_message = None
        self._add_event(document, "job_queued", "Retry requested. Job queued again.", 5)
        self.db.commit()

        task = process_document.delay(document.id)
        document.celery_task_id = task.id
        self.db.commit()

    def update_reviewed_output(self, document_id: int, reviewed_output: str) -> None:
        document = self.get_document(document_id)
        self._validate_json_payload(reviewed_output)
        document.reviewed_output = reviewed_output
        self._add_event(document, "review_saved", "Reviewed output updated.", document.progress)
        self.db.commit()

    def finalize_document(self, document_id: int, reviewed_output: str) -> None:
        document = self.get_document(document_id)
        if document.status != "completed":
            raise HTTPException(status_code=400, detail="Only completed documents can be finalized.")
        self._validate_json_payload(reviewed_output)
        document.reviewed_output = reviewed_output
        document.finalized_output = reviewed_output
        document.status = "finalized"
        document.progress = 100
        self._add_event(document, "job_finalized", "Document finalized and ready to export.", 100)
        self.db.commit()

    def delete_document(self, document_id: int) -> None:
        document = self.get_document(document_id)
        storage_path = Path(document.storage_path)

        self.db.delete(document)
        self.db.commit()

        if storage_path.exists():
            storage_path.unlink()

    def _add_event(
        self, document: Document, event_type: str, message: str, progress: int
    ) -> DocumentEvent:
        event = DocumentEvent(
            document_id=document.id,
            event_type=event_type,
            message=message,
            progress=progress,
        )
        document.status = self._status_for_event(event_type, document.status)
        document.progress = progress
        self.db.add(event)
        payload = {
            "document_id": document.id,
            "event_type": event_type,
            "message": message,
            "progress": progress,
        }
        try:
            self.redis.publish(f"document:{document.id}:events", json.dumps(payload))
        except Exception:
            pass
        return event

    @staticmethod
    def _status_for_event(event_type: str, current_status: str) -> str:
        mapping = {
            "job_queued": "queued",
            "job_started": "processing",
            "document_parsing_started": "processing",
            "document_parsing_completed": "processing",
            "field_extraction_started": "processing",
            "field_extraction_completed": "processing",
            "job_completed": "completed",
            "job_failed": "failed",
            "job_finalized": "finalized",
        }
        return mapping.get(event_type, current_status)

    @staticmethod
    def _validate_json_payload(raw_value: str) -> None:
        try:
            json.loads(raw_value)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail=f"Reviewed output must be valid JSON: {exc.msg}")
