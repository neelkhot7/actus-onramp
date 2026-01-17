"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { PamAttributeKey } from "@/lib/actus/pam";

type ExportResponse = {
  contractId: string;
  payload: Record<string, unknown>;
};

type ValidationResponse = {
  ok: boolean;
  errors: { field: PamAttributeKey; message: string }[];
};

export default function ExportPage() {
  const params = useSearchParams();
  const uploadId = params.get("uploadId");
  const mappingId = params.get("mappingId");
  const contractType = params.get("contractType") ?? "PAM";

  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runExport = async () => {
    if (!uploadId || !mappingId) {
      setError("Missing uploadId or mappingId.");
      return;
    }
    setLoading(true);
    setError(null);
    setExportResult(null);
    setValidationResult(null);

    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uploadId, mappingId, contractType }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      setError(payload?.error ?? "Export failed");
      if (payload?.validation) {
        setValidationResult(payload.validation as ValidationResponse);
      }
      setLoading(false);
      return;
    }

    const data = (await res.json()) as ExportResponse;
    setExportResult(data);
    setLoading(false);
  };

  const downloadJson = () => {
    if (!exportResult) return;
    const blob = new Blob([JSON.stringify(exportResult.payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${exportResult.contractId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack">
      <div className="card stack">
        <div className="section-title">
          <h2>Export</h2>
        </div>
        <button className="button" onClick={runExport} disabled={loading}>
          {loading ? "Exporting..." : "Generate"}
        </button>
        {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
      </div>

      {validationResult && !validationResult.ok && (
        <div className="card stack">
          <h4>Validation Errors</h4>
          <ul className="stack" style={{ listStyle: "disc", paddingLeft: 20 }}>
            {validationResult.errors.map((err) => (
              <li key={err.field} style={{ color: "#b91c1c" }}>
                {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {exportResult && (
        <div className="card stack">
          <div className="section-title">
            <h4>Result</h4>
            <div className="stack" style={{ flexDirection: "row", gap: 10 }}>
              <button className="button secondary" onClick={downloadJson}>
                Download
              </button>
              <button
                className="button secondary"
                onClick={() => navigator.clipboard.writeText(JSON.stringify(exportResult.payload, null, 2))}
              >
                Copy
              </button>
            </div>
          </div>
          <pre
            style={{
              background: "#0f172a",
              color: "#e2e8f0",
              padding: 16,
              borderRadius: 12,
              overflowX: "auto",
              fontSize: 13,
            }}
          >
            {JSON.stringify(exportResult.payload, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
