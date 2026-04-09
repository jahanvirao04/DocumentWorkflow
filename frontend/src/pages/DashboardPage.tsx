import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { DocumentTable } from "../components/DocumentTable";
import { UploadPanel } from "../components/UploadPanel";
import { deleteDocument, listDocuments, uploadDocument } from "../lib/api";
import { DocumentRecord } from "../lib/types";

export function DashboardPage() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");
  const [loading, setLoading] = useState(true);

  async function loadDocuments() {
    setLoading(true);
    try {
      const data = await listDocuments({ search, status, sortBy, sortOrder });
      setDocuments(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDocuments();
    const intervalId = window.setInterval(() => {
      void loadDocuments();
    }, 4000);

    return () => window.clearInterval(intervalId);
  }, [search, status, sortBy, sortOrder]);

  async function handleUpload(file: File) {
    const created = await uploadDocument(file);
    await loadDocuments();
    navigate(`/documents/${created.id}`);
  }

  async function handleDelete(document: DocumentRecord) {
    const confirmed = window.confirm(
      `Delete ${document.filename}? This will remove the uploaded file and its record.`,
    );
    if (!confirmed) return;

    await deleteDocument(String(document.id));
    await loadDocuments();
  }

  return (
    <div className="page-grid">
      <UploadPanel onUpload={handleUpload} />

      <section className="panel filters-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Filter</p>
            <h2>Find documents quickly</h2>
          </div>
          {loading ? <p className="muted">Refreshing...</p> : null}
        </div>

        <div className="filters">
          <input
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by filename, title, or category"
            value={search}
          />

          <select onChange={(event) => setStatus(event.target.value)} value={status}>
            <option value="all">All statuses</option>
            <option value="queued">Queued</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="finalized">Finalized</option>
          </select>

          <select onChange={(event) => setSortBy(event.target.value)} value={sortBy}>
            <option value="created_at">Created</option>
            <option value="updated_at">Updated</option>
            <option value="filename">Filename</option>
            <option value="status">Status</option>
          </select>

          <select onChange={(event) => setSortOrder(event.target.value)} value={sortOrder}>
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </section>

      <DocumentTable documents={documents} onDelete={handleDelete} />
    </div>
  );
}
