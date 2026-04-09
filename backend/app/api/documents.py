import json
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.document import (
    DocumentDetailResponse,
    DocumentEventListResponse,
    DocumentListResponse,
    ReviewPayload,
)
from app.services.document_service import DocumentService

router = APIRouter()


@router.post("/upload", response_model=DocumentDetailResponse, status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    document = await DocumentService(db).create_document(file)
    return DocumentService(db).get_document(document.id)


@router.get("", response_model=DocumentListResponse)
def list_documents(
    search: str | None = Query(default=None),
    status: str | None = Query(default=None),
    sort_by: Literal["created_at", "updated_at", "filename", "status"] = Query(
        default="created_at"
    ),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    db: Session = Depends(get_db),
) -> DocumentListResponse:
    items = DocumentService(db).list_documents(search, status, sort_by, sort_order)
    return DocumentListResponse(items=items)


@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document(document_id: int, db: Session = Depends(get_db)) -> DocumentDetailResponse:
    return DocumentService(db).get_document(document_id)


@router.get("/{document_id}/events", response_model=DocumentEventListResponse)
def get_document_events(
    document_id: int, db: Session = Depends(get_db)
) -> DocumentEventListResponse:
    return DocumentEventListResponse(items=DocumentService(db).get_events(document_id))


@router.post("/{document_id}/retry", response_model=DocumentDetailResponse)
def retry_document(document_id: int, db: Session = Depends(get_db)) -> DocumentDetailResponse:
    service = DocumentService(db)
    service.retry_document(document_id)
    return service.get_document(document_id)


@router.put("/{document_id}/review", response_model=DocumentDetailResponse)
def update_reviewed_output(
    document_id: int,
    payload: ReviewPayload,
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    service = DocumentService(db)
    service.update_reviewed_output(document_id, payload.reviewed_output)
    return service.get_document(document_id)


@router.post("/{document_id}/finalize", response_model=DocumentDetailResponse)
def finalize_document(
    document_id: int,
    payload: ReviewPayload,
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    service = DocumentService(db)
    service.finalize_document(document_id, payload.reviewed_output)
    return service.get_document(document_id)


@router.get("/{document_id}/export")
def export_document(document_id: int, db: Session = Depends(get_db)) -> JSONResponse:
    document = DocumentService(db).get_document(document_id)
    if not document.finalized_output:
        raise HTTPException(status_code=400, detail="Document must be finalized before export.")
    return JSONResponse(
        content=json.loads(document.finalized_output),
        headers={
            "Content-Disposition": f'attachment; filename="document-{document_id}-final.json"'
        },
    )


@router.delete("/{document_id}", status_code=204)
def delete_document(document_id: int, db: Session = Depends(get_db)) -> None:
    DocumentService(db).delete_document(document_id)
