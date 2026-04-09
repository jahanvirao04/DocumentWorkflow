import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  deleteDocument,
  exportDocumentUrl,
  finalizeDocument,
  getDocument,
  getDocumentEvents,
  retryDocument,
  saveReview,
} from "../lib/api";
import { DocumentDetail, DocumentEvent } from "../lib/types";

function parsePrettyJson(raw: string | null): string {
  if (!raw) return "";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export function DocumentPage() {
  const navigate = useNavigate();
  const { documentId } = useParams();
  const [document, setDocument] = useState<DocumentDetail | null>(null);
  const [events, setEvents] = useState<DocumentEvent[]>([]);
  const [reviewValue, setReviewValue] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isDirtyRef = useRef(false);

  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  async function refresh() {
    if (!documentId) return;
    const [documentData, eventData] = await Promise.all([
      getDocument(documentId),
      getDocumentEvents(documentId),
    ]);
    setDocument(documentData);
    setEvents(eventData);
    if (!isDirtyRef.current) {
      setReviewValue(
        parsePrettyJson(documentData.reviewed_output ?? documentData.extracted_output),
      );
    }
  }

  useEffect(() => {
    void refresh();
    const intervalId = window.setInterval(() => {
      void refresh();
    }, 3000);
    return () => window.clearInterval(intervalId);
  }, [documentId]);

  async function handleSave() {
    if (!documentId) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await saveReview(documentId, reviewValue);
      setDocument(updated);
      setReviewValue(parsePrettyJson(updated.reviewed_output ?? updated.extracted_output));
      setIsDirty(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save review.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFinalize() {
    if (!documentId) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await finalizeDocument(documentId, reviewValue);
      setDocument(updated);
      setReviewValue(parsePrettyJson(updated.finalized_output ?? updated.reviewed_output));
      setIsDirty(false);
    } catch (finalizeError) {
      setError(finalizeError instanceof Error ? finalizeError.message : "Unable to finalize.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRetry() {
    if (!documentId) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await retryDocument(documentId);
      setDocument(updated);
      await refresh();
    } catch (retryError) {
      setError(retryError instanceof Error ? retryError.message : "Unable to retry.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!documentId || !document) return;

    const confirmed = window.confirm(
      `Delete ${document.filename}? This will remove the uploaded file and its record.`,
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      await deleteDocument(documentId);
      navigate("/");
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Unable to delete document.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!document) {
    return <p className="muted">Loading document details...</p>;
  }

  const isCompleted = document.status === "completed";
  const isFinalized = document.status === "finalized";
  const canExport = isFinalized;

  return (
    <div className="page-grid detail-layout">
      <section className="panel">
        <Link className="back-link" to="/">
          Back to dashboard
        </Link>
        <div className="section-heading detail-heading">
          <div className="detail-heading-copy">
            <p className="eyebrow">Document Detail</p>
            <h2>{document.filename}</h2>
          </div>
          <span className={`status-pill status-${document.status}`}>{document.status}</span>
        </div>

        <div className="detail-meta">
          <div>
            <span>Type</span>
            <strong>{document.file_type}</strong>
          </div>
          <div>
            <span>Size</span>
            <strong>{document.file_size} bytes</strong>
          </div>
          <div>
            <span>Progress</span>
            <strong>{document.progress}%</strong>
          </div>
          <div>
            <span>Category</span>
            <strong>{document.category ?? "Pending"}</strong>
          </div>
        </div>

        <div className="progress-bar detail-progress">
          <span style={{ width: `${document.progress}%` }} />
        </div>

        {(isCompleted || isFinalized) && !document.error_message ? (
          <div className="completion-banner">
            <div>
              <p className="eyebrow">Ready For Review</p>
              <strong>{isFinalized ? "Document finalized successfully." : "Processing completed successfully."}</strong>
            </div>
            <span>{isFinalized ? "Export unlocked" : "Review and finalize next"}</span>
          </div>
        ) : null}

        {document.error_message ? <p className="error-text">{document.error_message}</p> : null}
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Review</p>
            <h2>Structured output</h2>
          </div>
          <p className="muted">Edit the processed result before finalizing.</p>
        </div>

        <textarea
          className="review-editor"
          onChange={(event) => {
            setReviewValue(event.target.value);
            setIsDirty(true);
          }}
          value={reviewValue}
        />

        {error ? <p className="error-text">{error}</p> : null}

        <div className="action-grid">
          <button
            className="action-button action-primary"
            disabled={busy || document.status === "processing"}
            onClick={handleSave}
            type="button"
          >
            Save Review
          </button>
          <button
            className="action-button action-dark"
            disabled={busy || document.status !== "completed"}
            onClick={handleFinalize}
            type="button"
          >
            Finalize
          </button>
          <button
            className="action-button action-muted"
            disabled={busy || document.status !== "failed"}
            onClick={handleRetry}
            type="button"
          >
            Retry Failed Job
          </button>
          <a
            className={`action-button action-export ${canExport ? "" : "disabled-link"}`}
            href={canExport ? exportDocumentUrl(String(document.id)) : undefined}
          >
            Export JSON
          </a>
          <button
            className="action-button action-danger action-full"
            disabled={busy}
            onClick={handleDelete}
            type="button"
          >
            Delete Document
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Progress</p>
            <h2>Event timeline</h2>
          </div>
          <p className="muted">Worker events are persisted and exposed for frontend polling.</p>
        </div>

        <ul className="timeline">
          {events.map((event) => (
            <li key={event.id}>
              <div>
                <strong>{event.event_type}</strong>
                <p>{event.message}</p>
              </div>
              <span>{event.progress}%</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
