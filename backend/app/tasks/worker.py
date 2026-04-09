import json
import time
from pathlib import Path

from celery import Celery

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.document import Document, DocumentEvent

celery_app = Celery(
    "document_worker",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
)


def create_event(
    document: Document,
    db,
    event_type: str,
    message: str,
    progress: int,
) -> None:
    event = DocumentEvent(
        document_id=document.id,
        event_type=event_type,
        message=message,
        progress=progress,
    )
    document.progress = progress
    if event_type == "job_failed":
        document.status = "failed"
    elif event_type == "job_completed":
        document.status = "completed"
    else:
        document.status = "processing"
    db.add(event)
    db.commit()


@celery_app.task(name="app.tasks.worker.process_document")
def process_document(document_id: int) -> None:
    db = SessionLocal()
    try:
        document = db.query(Document).filter(Document.id == document_id).first()
        if not document:
            return

        stages = [
            ("job_started", "Background processing started.", 10),
            ("document_parsing_started", "Parsing document content.", 25),
            ("document_parsing_completed", "Parsing completed.", 45),
            ("field_extraction_started", "Extracting structured fields.", 65),
            ("field_extraction_completed", "Field extraction completed.", 85),
        ]

        for event_type, message, progress in stages:
            create_event(document, db, event_type, message, progress)
            time.sleep(1.2)

        if "fail" in document.filename.lower():
            document.error_message = "Simulated worker failure for retry demonstration."
            create_event(document, db, "job_failed", "Processing failed. Retry is available.", 100)
            db.commit()
            return

        file_path = Path(document.storage_path)
        sample_text = extract_text_preview(file_path, document.file_type)
        category = infer_category(document.file_type, document.filename)
        extracted = {
            "title": Path(document.filename).stem.replace("-", " ").replace("_", " ").title(),
            "category": category,
            "summary": build_summary(
                document.filename,
                document.file_size,
                document.file_type,
                category,
                sample_text,
            ),
            "extracted_keywords": infer_keywords(document.filename, category, sample_text),
            "status": "review_pending",
            "store_final_json_result_in_database": True,
        }

        document.title = extracted["title"]
        document.category = extracted["category"]
        document.summary = extracted["summary"]
        document.extracted_keywords = ", ".join(extracted["extracted_keywords"])
        document.extracted_output = json.dumps(extracted, indent=2)
        document.reviewed_output = document.extracted_output
        create_event(document, db, "job_completed", "Processing completed and ready for review.", 100)
        db.commit()
    finally:
        db.close()


def infer_category(file_type: str, filename: str) -> str:
    lowered_name = filename.lower()
    if "resume" in lowered_name:
        return "Resume"
    if "invoice" in lowered_name:
        return "Invoice"
    if "report" in lowered_name:
        return "Report"
    if "image" in file_type:
        return "Scanned Image"
    if "pdf" in file_type:
        return "PDF Document"
    return "General Document"


def extract_text_preview(file_path: Path, file_type: str) -> str:
    if not file_path.exists():
        return ""

    is_text_file = file_type.startswith("text/")
    is_supported_extension = file_path.suffix.lower() in {".txt", ".md", ".csv", ".json"}
    if not is_text_file and not is_supported_extension:
        return ""

    return file_path.read_text(errors="ignore")[:500]


def build_summary(
    filename: str,
    file_size: int,
    file_type: str,
    category: str,
    sample_text: str,
) -> str:
    preview = " ".join(sample_text.split())[:140]
    if preview:
        return f"{filename} was processed successfully. Preview: {preview}"
    return (
        f"{filename} was processed successfully as a {category.lower()}. "
        f"File type: {file_type}. File size: {file_size} bytes."
    )


def infer_keywords(filename: str, category: str, sample_text: str) -> list[str]:
    base_keywords = [Path(filename).stem.lower(), "document", "processed", category.lower()]
    words = [word.strip(".,:;!?'\"()[]{}").lower() for word in sample_text.split()]
    words = [word for word in words if len(word) > 4]
    return list(dict.fromkeys(base_keywords + words[:5]))
