"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

import { PamAttributeKey } from "@/lib/actus/pam";

// Skip static generation for this page since it uses query parameters
export const dynamic = "force-dynamic";

type ExportResponse = {
  contractId: string;
  payload: Record<string, unknown>;
};

type ValidationResponse = {
  ok: boolean;
  errors: { field: PamAttributeKey; message: string }[];
};

export default function ExportPage() {
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [mappingId, setMappingId] = useState<string | null>(null);
  const [contractType, setContractType] = useState<string>("PAM");

  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get query params from URL after hydration
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      setUploadId(params.get("uploadId"));
      setMappingId(params.get("mappingId"));
      setContractType(params.get("contractType") ?? "PAM");
    } catch (err) {
      console.error("Failed to parse query params:", err);
    }
  }, []);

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
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 5: Export ACTUS JSON</h2>
            <p className="text-sm">Generate and download your data as an ACTUS-compliant JSON contract.</p>
          </div>
        </div>
        <button className="button" onClick={runExport} disabled={loading} style={{ width: "100%" }}>
          {loading ? "Generating ACTUS JSON..." : "Generate JSON"}
        </button>
        {error && <p className="text-error" style={{ fontWeight: "600" }}>⚠️ {error}</p>}
      </div>

      {validationResult && !validationResult.ok && (
        <div className="card stack gap-md" style={{ borderColor: "var(--error)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
            <div style={{ fontSize: "24px" }}>⚠️</div>
            <h3 style={{ color: "var(--error)", margin: 0 }}>Validation Errors</h3>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {validationResult.errors.map((err) => (
              <div key={err.field} style={{ 
                padding: "10px 12px", 
                background: "rgba(220, 38, 38, 0.05)",
                border: "1px solid rgba(220, 38, 38, 0.2)",
                borderRadius: "8px",
                color: "var(--error)",
                fontSize: "14px"
              }}>
                <strong>{err.field}:</strong> {err.message}
              </div>
            ))}
          </div>
          <Link className="button secondary" href="/upload">
            ← Start Over
          </Link>
        </div>
      )}

      {exportResult && (
        <div className="card stack gap-md" style={{ borderColor: "var(--success)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
            <div style={{ fontSize: "24px" }}>✓</div>
            <div>
              <h3 style={{ color: "var(--success)", margin: 0 }}>Contract Generated</h3>
              <p className="text-sm" style={{ margin: "4px 0 0 0" }}>Contract ID: <code style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: "4px" }}>{exportResult.contractId}</code></p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <button className="button" onClick={downloadJson}>
              📥 Download JSON
            </button>
            <button
              className="button secondary"
              onClick={() => navigator.clipboard.writeText(JSON.stringify(exportResult.payload, null, 2))}
            >
              📋 Copy to Clipboard
            </button>
          </div>
          <p className="text-sm">This ACTUS-compliant JSON is ready for the ACTUS Service.</p>
        </div>
      )}

      {exportResult && (
        <div className="card stack gap-md">
          <h3>Generated Contract (JSON)</h3>
          <pre
            style={{
              background: "#0f172a",
              color: "#e2e8f0",
              padding: "16px",
              borderRadius: "12px",
              overflowX: "auto",
              fontSize: "12px",
              lineHeight: "1.5",
              maxHeight: "400px",
              overflowY: "auto",
            }}
          >
            {JSON.stringify(exportResult.payload, null, 2)}
          </pre>
        </div>
      )}

      {exportResult && (
        <div className="card stack gap-md" style={{ background: "linear-gradient(135deg, #f0fffe 0%, #e0f7f4 100%)", border: "1px solid var(--accent)" }}>
          <h3 style={{ color: "var(--accent-strong)" }}>What's Next?</h3>
          <ul style={{ listStyle: "disc", paddingLeft: "20px", color: "var(--muted)" }}>
            <li>Download your generated JSON file</li>
            <li>Upload to the ACTUS Service for processing</li>
            <li>The contract will be validated and processed according to ACTUS rules</li>
            <li>Access the results from the ACTUS dashboard</li>
          </ul>
          <div style={{ display: "flex", gap: "12px" }}>
            <Link className="button" href="/upload">
              ← Upload Another File
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
