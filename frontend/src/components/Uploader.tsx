import React, { useRef, useState } from 'react';
import { uploadCsv, UploadResponse } from '../api';

interface Props {
  uploader: string;
  onUploaded: (result: UploadResponse) => void;
}

export const Uploader: React.FC<Props> = ({ uploader, onUploaded }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<UploadResponse | null>(null);

  async function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSummary(null);
    setBusy(true);
    setProgress(0);

    try {
      const result = await uploadCsv(file, uploader, (pct) => setProgress(pct));
      setSummary(result);
      onUploaded(result);
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'Upload failed';
      setError(msg);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="uploader card">
      <h3>Upload CSV</h3>
      <p className="hint">
        Required columns: <code>postId, id, name, email, body</code>. Max 10&nbsp;MB.
      </p>

      <label className="file-btn">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleSelect}
          disabled={busy}
          aria-label="Upload CSV"
          data-testid="csv-input"
        />
        <span>{busy ? 'Uploading…' : 'Choose CSV file'}</span>
      </label>

      {busy && (
        <div className="progress" role="progressbar" aria-valuenow={progress}>
          <div className="progress-bar" style={{ width: `${progress}%` }} />
          <span className="progress-text">{progress}%</span>
        </div>
      )}

      {error && <div className="error" role="alert">{error}</div>}

      {summary && (
        <div className="summary">
          <strong>Upload complete</strong>
          <ul>
            <li>Total rows: {summary.totalRows}</li>
            <li>Inserted: {summary.inserted}</li>
            <li>Unchanged: {summary.unchanged}</li>
            <li>Conflicts: {summary.conflicts}</li>
            <li>Invalid rows: {summary.invalidRows.length}</li>
          </ul>
          {summary.invalidRows.length > 0 && (
            <details>
              <summary>Show invalid rows</summary>
              <ul>
                {summary.invalidRows.slice(0, 10).map((r, i) => (
                  <li key={i}>Row {r.row}: {r.reason}</li>
                ))}
                {summary.invalidRows.length > 10 && (
                  <li>…and {summary.invalidRows.length - 10} more</li>
                )}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  );
};
