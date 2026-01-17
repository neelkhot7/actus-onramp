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
          <h2>Upload CSV</h2>
          {result?.uploadId && (
            <Link className="button" href={`/mapping?uploadId=${result.uploadId}`}>
              Next
            </Link>
          )}
        </div>
        <form className="stack" onSubmit={handleSubmit}>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <button className="button" type="submit" disabled={!file || loading}>
            {loading ? "Parsing..." : "Upload"}
          </button>
        </form>
        {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
      </div>

      {result && (
        <div className="card stack">
          <h3>Preview</h3>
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
          <Link className="button" href={`/mapping?uploadId=${result.uploadId}`}>
            Next
          </Link>
        </div>
      )}
    </div>
  );
}