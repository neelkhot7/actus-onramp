"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

type UploadResponse = {
  uploadId: string;
  columns: string[];
  sampleRows: Record<string, string>[];
};

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UploadResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);

    const body = new FormData();
    body.append("file", file);

    const res = await fetch("/api/csv", {
      method: "POST",
      body,
    });

    if (!res.ok) {
      setLoading(false);
      setError("Upload failed. Please confirm the CSV is well-formed.");
      return;
    }

    const data = (await res.json()) as UploadResponse;
    setResult(data);
    setLoading(false);
  };

  return (
    <div className="stack">
      <div className="card stack">
        <div className="section-title">
          <div>
            <p className="muted">Step 1 · Upload</p>
            <h2>Bring your CSV</h2>
          </div>
          {result?.uploadId && (
            <Link className="button" href={`/mapping?uploadId=${result.uploadId}`}>
              Continue to contract type
            </Link>
          )}
        </div>
        <p className="muted">
          We never infer silently. Columns and sample rows are captured exactly as provided and stored
          with lightweight metadata. No analytics, just transparent onboarding into ACTUS.
        </p>
        <form className="stack" onSubmit={handleSubmit}>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <div className="stack" style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <button className="button" type="submit" disabled={!file || loading}>
              {loading ? "Parsing..." : "Upload and profile"}
            </button>
            <span className="muted">We read headers and the first few rows only.</span>
          </div>
        </form>
        {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
      </div>

      {result && (
        <div className="card stack">
          <div className="section-title">
            <h3>Detected columns</h3>
            <span className="badge">{result.columns.length} columns</span>
          </div>
          <div className="pill-list">
            {result.columns.map((col) => (
              <span key={col} className="pill">
                {col}
              </span>
            ))}
          </div>
          <h4>Sample rows</h4>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {result.columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.sampleRows.map((row, idx) => (
                  <tr key={idx}>
                    {result.columns.map((col) => (
                      <td key={col}>{row[col]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <p className="muted">Upload ID: {result.uploadId}</p>
            <Link className="button secondary" href={`/mapping?uploadId=${result.uploadId}`}>
              Proceed to mapping
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}