from datetime import datetime

from pydantic import BaseModel


class DocumentEventRead(BaseModel):
    id: int
    event_type: str
    message: str
    progress: int
    created_at: datetime

    model_config = {"from_attributes": True}


class DocumentRead(BaseModel):
    id: int
    filename: str
    file_type: str
    file_size: int
    status: str
    progress: int
    title: str | None
    category: str | None
    summary: str | None
    extracted_keywords: str | None
    extracted_output: str | None
    reviewed_output: str | None
    finalized_output: str | None
    error_message: str | None
    celery_task_id: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DocumentDetailResponse(DocumentRead):
    events: list[DocumentEventRead]


class DocumentListResponse(BaseModel):
    items: list[DocumentRead]


class DocumentEventListResponse(BaseModel):
    items: list[DocumentEventRead]


class ReviewPayload(BaseModel):
    reviewed_output: str
