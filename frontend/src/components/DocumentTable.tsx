import { Link } from "react-router-dom";

import { DocumentRecord } from "../lib/types";

type DocumentTableProps = {
  documents: DocumentRecord[];
  onDelete: (document: DocumentRecord) => Promise<void>;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function DocumentTable({ documents, onDelete }: DocumentTableProps) {
  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Step 2</p>
          <h2>Processing dashboard</h2>
        </div>
        <p className="muted">{documents.length} documents</p>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>File</th>
              <th>Status</th>
              <th>Progress</th>
              <th>Category</th>
              <th>Updated</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <tr key={document.id}>
                <td>
                  <Link to={`/documents/${document.id}`}>{document.filename}</Link>
                </td>
                <td>
                  <span className={`status-pill status-${document.status}`}>{document.status}</span>
                </td>
                <td>
                  <div className="progress-inline">
                    <div className="progress-bar">
                      <span style={{ width: `${document.progress}%` }} />
                    </div>
                    <strong>{document.progress}%</strong>
                  </div>
                </td>
                <td>{document.category ?? "Pending"}</td>
                <td>{formatDate(document.updated_at)}</td>
                <td>
                  <button
                    className="table-delete-button"
                    onClick={() => void onDelete(document)}
                    type="button"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {documents.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty-state">
                  No documents match the current filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
