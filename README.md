# Resume Document Processing Workflow System

Full-stack assignment project for uploading documents, processing them asynchronously, tracking progress, reviewing extracted output, retrying failures, and exporting finalized records.

## Stack

- Frontend: React + TypeScript + Vite
- Backend API: FastAPI
- Database: PostgreSQL
- Queue + progress bus: Celery + Redis
- ORM: SQLAlchemy

## Features

- Upload a document and create a processing job
- Persist document metadata, status, and extracted output
- Simulated multi-step asynchronous processing pipeline
- Progress timeline with polling-friendly API
- Dashboard with search, status filter, and sorting
- Detail page to review, edit, retry, finalize, and export results

## Project Structure

```text
backend/
  app/
    api/
    core/
    db/
    models/
    schemas/
    services/
    tasks/
frontend/
  src/
docker-compose.yml
```

## Setup

1. Copy `.env.example` to `.env`.
2. Start the stack:

```bash
docker compose up --build
```

3. Open:

- Frontend: `http://localhost:5173`
- API docs: `http://localhost:8000/docs`

## Workflow

1. Upload a document from the frontend.
2. The API stores metadata and queues a Celery task.
3. The worker simulates parsing/extraction stages and writes progress events.
4. The frontend polls the document detail and event timeline endpoints.
5. A completed result can be edited, finalized, retried if failed, and exported as JSON.

## API Surface

- `POST /api/documents/upload`
- `GET /api/documents`
- `GET /api/documents/{document_id}`
- `GET /api/documents/{document_id}/events`
- `POST /api/documents/{document_id}/retry`
- `PUT /api/documents/{document_id}/review`
- `POST /api/documents/{document_id}/finalize`
- `GET /api/documents/{document_id}/export`

## Architecture Notes

- FastAPI handles synchronous request/response concerns.
- Celery workers own the background processing workflow.
- Redis is used as the Celery broker/result backend and receives published progress events.
- PostgreSQL stores documents, progress history, and reviewed/finalized output.
- The frontend uses a clean dashboard/detail flow and polls for status visibility.

## Assumptions

- OCR quality is out of scope; extraction is simulated from file metadata and sample text.
- Export format is JSON for simplicity.
- Polling is used on the frontend for reliability and low implementation overhead.

## Next Steps

- Add authentication and user ownership.
- Upgrade polling to SSE or WebSockets.
- Add real OCR/NLP extraction logic.
- Add automated tests and CI.

## Limitations

- Processing logic is mocked rather than OCR-backed.
- File storage is local volume storage.
- No auth or multi-tenant permissions.
