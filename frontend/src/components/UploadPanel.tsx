import { ChangeEvent, useState } from "react";

type UploadPanelProps = {
  onUpload: (file: File) => Promise<void>;
};

export function UploadPanel({ onUpload }: UploadPanelProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setPending(true);
    setError(null);
    try {
      await onUpload(file);
      event.target.value = "";
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Upload failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="panel upload-panel">
      <div>
        <p className="eyebrow">Step 1</p>
        <h2>Upload a document</h2>
        <p className="muted">
          Accepted files are stored, queued, and sent through the simulated extraction workflow.
        </p>
      </div>

      <label className="upload-dropzone">
        <input disabled={pending} onChange={handleChange} type="file" />
        <span>{pending ? "Uploading..." : "Choose a file to queue for processing"}</span>
      </label>

      {error ? <p className="error-text">{error}</p> : null}
    </section>
  );
}
