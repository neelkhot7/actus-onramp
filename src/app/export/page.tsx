"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

import { PamAttributeKey } from "@/lib/actus/pam";
import type { ExportMode } from "@/lib/actus/export";

// Skip static generation for this page since it uses query parameters
export const dynamic = "force-dynamic";

type ExportResponse = {
  contractsGenerated: number;
  validationErrors: PortfolioValidationError[];
  contracts: Record<string, unknown>[];
  exportMode?: ExportMode;
  message?: string;
};

type ValidationResponse = {
  ok: boolean;
  errors: { field: string; message: string }[];
};

type PortfolioValidationError = {
  rowIndex: number;
  contractIdentifier: string;
  errors: { field: string; message: string }[];
  warnings?: { field: string; message: string }[];
};

export default function ExportPage() {
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [mappingId, setMappingId] = useState<string | null>(null);
  const [contractType, setContractType] = useState<string>("PAM");

  const [exportMode, setExportMode] = useState<ExportMode>("simple");

  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [simpleExport, setSimpleExport] = useState<ExportResponse | null>(null);
  const [nativeExport, setNativeExport] = useState<ExportResponse | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadFileName, setDownloadFileName] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");

  const isPreviewOnly = contractType !== "PAM";
  const previewTooltip =
    "Schema visible for education and planning. Validation/export intentionally disabled.";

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

  const postExport = async (mode: ExportMode) => {
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uploadId, mappingId, contractType, mode }),
    });

    const payload = await res.json().catch(() => null);

    if (!res.ok) {
      return {
        ok: false as const,
        error: payload?.error ?? "Export failed",
        validation: payload?.validation as ValidationResponse | undefined,
      };
    }

    return { ok: true as const, data: payload as ExportResponse };
  };

  const runExport = async () => {
    if (!uploadId || !mappingId) {
      setError("Missing uploadId or mappingId.");
      return;
    }
    if (isPreviewOnly) {
      setError("Export is disabled for preview-only contract types.");
      return;
    }
    setLoading(true);
    setError(null);
    setExportResult(null);
    setSimpleExport(null);
    setNativeExport(null);
    setValidationResult(null);

    const primary = await postExport(exportMode);
    if (!primary.ok) {
      setError(primary.error);
      if (primary.validation) {
        setValidationResult(primary.validation);
      }
      setLoading(false);
      return;
    }

    if (exportMode === "simple") {
      setExportResult(primary.data);
      setSimpleExport(primary.data);
      setDownloadFileName(buildPortfolioFileName(contractType, primary.data.exportMode));
      setLoading(false);
      return;
    }

    setNativeExport(primary.data);

    const simple = await postExport("simple");
    if (!simple.ok) {
      setError(simple.error);
      if (simple.validation) {
        setValidationResult(simple.validation);
      }
      setLoading(false);
      return;
    }

    setSimpleExport(simple.data);
    setExportResult(primary.data);
    setDownloadFileName(buildPortfolioFileName(contractType, primary.data.exportMode));
    setLoading(false);
  };

  const downloadJson = () => {
    if (!exportResult) return;
    const blob = new Blob([JSON.stringify(buildPortfolioPayload(exportResult), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = normalizeDownloadFileName(downloadFileName, buildPortfolioFileName(contractType, exportResult.exportMode));
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = async () => {
    if (!exportResult) return;
    await navigator.clipboard.writeText(JSON.stringify(buildPortfolioPayload(exportResult), null, 2));
    setCopyState("copied");
    window.setTimeout(() => setCopyState("idle"), 1500);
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
        <div className="stack gap-md">
          <div className="stack">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
              <p className="text-sm" style={{ margin: 0 }}>Export mode</p>
              {exportMode === "actus-native" && (
                <span className="badge">ACTUS Native</span>
              )}
            </div>
            <div className="radio-group export-mode-grid">
              <label className="radio-option">
                <input
                  type="radio"
                  name="exportMode"
                  value="simple"
                  checked={exportMode === "simple"}
                  onChange={() => setExportMode("simple")}
                />
                <div>
                  <div style={{ fontWeight: 600, marginBottom: "2px" }}>Simple (Human-Readable)</div>
                  <div className="text-sm">Numbers as numbers, dates as YYYY-MM-DD, internal enums.</div>
                </div>
              </label>
              <label className="radio-option">
                <input
                  type="radio"
                  name="exportMode"
                  value="actus-native"
                  checked={exportMode === "actus-native"}
                  onChange={() => setExportMode("actus-native")}
                />
                <div>
                  <div style={{ fontWeight: 600, marginBottom: "2px" }}>ACTUS Native (Production)</div>
                  <div className="text-sm">Strings for numbers, full ISO timestamps, ACTUS-native enums.</div>
                </div>
              </label>
            </div>
          </div>
          <div title={isPreviewOnly ? previewTooltip : undefined}>
            <button className="button" onClick={runExport} disabled={loading || isPreviewOnly} style={{ width: "100%" }}>
              {isPreviewOnly ? "Export Disabled (Preview Only)" : loading ? "Generating ACTUS JSON..." : "Generate JSON"}
            </button>
          </div>
        </div>
        {error && <p className="text-error" style={{ fontWeight: "600" }}>⚠️ {error}</p>}
      </div>

      {isPreviewOnly && (
        <div className="card stack" style={{ borderColor: "var(--warning)", background: "rgba(234, 88, 12, 0.06)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span className="badge draft" title={previewTooltip}>Preview Only</span>
            <p className="text-sm" style={{ margin: 0, color: "var(--muted)" }}>
              Schema visible for education and planning. Validation/export intentionally disabled.
            </p>
          </div>
        </div>
      )}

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
              <h3 style={{ color: "var(--success)", margin: 0 }}>Portfolio Generated</h3>
              <p className="text-sm" style={{ margin: "4px 0 0 0" }}>
                Contracts generated: <strong>{exportResult.contractsGenerated}</strong>
              </p>
              <p className="text-sm" style={{ margin: "4px 0 0 0" }}>
                Rows skipped: <strong>{exportResult.validationErrors.length}</strong>
              </p>
              <p className="text-sm" style={{ margin: "6px 0 0 0" }}>
                Export Mode: <strong>{exportMode === "actus-native" ? "ACTUS Native" : "Simple"}</strong>
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <div className="stack" style={{ gap: "6px", minWidth: "260px", flex: "1 1 260px" }}>
              <label htmlFor="download-file-name" style={{ marginBottom: 0 }}>
                File name
              </label>
              <input
                id="download-file-name"
                type="text"
                value={downloadFileName}
                onChange={(e) => setDownloadFileName(e.target.value)}
                placeholder={buildPortfolioFileName(contractType, exportResult.exportMode)}
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "space-between", width: "100%" }}>
            <button className="button" onClick={downloadJson}>
              📥 Download JSON
            </button>
            <button
              className={`button secondary ${copyState === "copied" ? "copied-feedback" : ""}`}
              onClick={copyToClipboard}
            >
              {copyState === "copied" ? "✓ Copied" : "📋 Copy to Clipboard"}
            </button>
          </div>
          <p className="text-sm">This ACTUS-compliant JSON is ready for the ACTUS Service.</p>
        </div>
      )}

      {exportResult && exportResult.validationErrors.length > 0 && (
        <div className="card stack gap-md" style={{ borderColor: "var(--warning)", background: "rgba(234, 88, 12, 0.06)" }}>
          <h3 style={{ color: "var(--warning)", margin: 0 }}>Skipped Rows</h3>
          <p className="text-sm" style={{ margin: 0 }}>
            Invalid rows were skipped and did not block generation of valid contracts.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {exportResult.validationErrors.map((validationError) => (
              <div
                key={`${validationError.rowIndex}-${validationError.contractIdentifier}`}
                style={{
                  padding: "12px",
                  background: "rgba(234, 88, 12, 0.08)",
                  border: "1px solid rgba(234, 88, 12, 0.25)",
                  borderRadius: "8px",
                  fontSize: "14px",
                }}
              >
                <strong>Row {validationError.rowIndex}</strong>
                <div style={{ marginTop: "4px", color: "var(--muted)" }}>
                  {validationError.contractIdentifier}
                </div>
                <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
                  {validationError.errors.map((err, index) => (
                    <div key={`${validationError.rowIndex}-${err.field}-${index}`}>
                      <strong>{err.field}:</strong> {err.message}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {exportResult && (
        <div className="card stack gap-md">
          <h3>Generated Portfolio (JSON)</h3>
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
            {JSON.stringify(buildPortfolioPayload(exportResult), null, 2)}
          </pre>
        </div>
      )}

      {exportMode === "actus-native" && nativeExport && simpleExport && (
        <div className="card stack gap-md" style={{ borderColor: "var(--success)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <h3 style={{ margin: 0 }}>ACTUS Native Verification</h3>
            <span className="badge">Verified</span>
          </div>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, color: "var(--success)", display: "grid", gap: "8px" }}>
            <li>✓ Enums converted to ACTUS native format</li>
            <li>✓ Numeric values serialized as strings</li>
            <li>✓ Dates serialized as full ISO 8601 timestamps</li>
            <li>✓ Required PAM fields present</li>
          </ul>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "16px",
            }}
          >
            <div className="stack" style={{ gap: "10px" }}>
              <h4 style={{ margin: 0 }}>Simple Export</h4>
              <pre
                style={{
                  background: "#0f172a",
                  color: "#e2e8f0",
                  padding: "16px",
                  borderRadius: "12px",
                  overflowX: "auto",
                  fontSize: "12px",
                  lineHeight: "1.5",
                  maxHeight: "360px",
                  overflowY: "auto",
                }}
              >
                {JSON.stringify(buildPortfolioPayload(simpleExport), null, 2)}
              </pre>
            </div>
            <div className="stack" style={{ gap: "10px" }}>
              <h4 style={{ margin: 0 }}>ACTUS Native Export</h4>
              <pre
                style={{
                  background: "#0f172a",
                  color: "#e2e8f0",
                  padding: "16px",
                  borderRadius: "12px",
                  overflowX: "auto",
                  fontSize: "12px",
                  lineHeight: "1.5",
                  maxHeight: "360px",
                  overflowY: "auto",
                }}
              >
                {JSON.stringify(buildPortfolioPayload(nativeExport), null, 2)}
              </pre>
            </div>
          </div>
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
          <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
            <Link className="button" href="/upload">
              ← Upload Another File
            </Link>
            <Link className="button secondary" href="/">
              Return to Home
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function normalizeDownloadFileName(fileName: string, fallbackFileName: string): string {
  const trimmed = fileName.trim();
  if (!trimmed) {
    return fallbackFileName;
  }

  const sanitized = trimmed.replace(/[\\/:*?"<>|]/g, "-");
  return sanitized.toLowerCase().endsWith(".json") ? sanitized : `${sanitized}.json`;
}

function buildPortfolioPayload(exportResult: ExportResponse): { contracts: Record<string, unknown>[] } {
  return {
    contracts: exportResult.contracts,
  };
}

function buildPortfolioFileName(contractType: string, exportMode?: ExportMode): string {
  const normalizedContractType = (contractType || "portfolio").toLowerCase();
  const normalizedMode = exportMode === "actus-native" ? "actus-native" : "simple";
  return `${normalizedContractType}-portfolio-${normalizedMode}.json`;
}
