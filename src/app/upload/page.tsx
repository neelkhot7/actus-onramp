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
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 1: Upload CSV</h2>
            <p className="text-sm">Choose a CSV file containing your contract data. The system will parse headers and show a preview.</p>
          </div>
          {result?.uploadId && (
            <Link className="button" href={`/mapping?uploadId=${result.uploadId}`}>
              Next: Select Contract Type
            </Link>
          )}
        </div>
        <form className="stack gap-md" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="csv-file" style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>Select CSV File</label>
            <input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              style={{ padding: "16px", borderRadius: "10px", border: "2px dashed var(--border)", cursor: "pointer" }}
            />
            {file && <p className="text-sm" style={{ marginTop: "6px", color: "var(--success)" }}>✓ Selected: {file.name}</p>}
          </div>
          <button className="button" type="submit" disabled={!file || loading} style={{ width: "100%" }}>
            {loading ? "Parsing CSV..." : "Upload & Preview"}
          </button>
        </form>
        {error && <p className="text-error" style={{ fontWeight: "600", marginTop: "12px" }}>⚠️ {error}</p>}
      </div>

      {result && (
        <div className="card stack gap-md">
          <div>
            <h3>Data Preview</h3>
            <p className="text-sm">{result.columns.length} columns · {result.sampleRows.length} sample rows</p>
          </div>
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
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <Link className="button secondary" href="/upload">
              Choose Different File
            </Link>
            <Link className="button" href={`/mapping?uploadId=${result.uploadId}`}>
              Continue to Mapping →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}