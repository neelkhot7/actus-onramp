"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import type { ExportMode } from "@/lib/actus/export";
import WorkflowProgress from "@/components/WorkflowProgress";

// Skip static generation for this page since it uses query parameters
export const dynamic = "force-dynamic";

type ExportResponse = {
  portfolioId?: string | null;
  portfolioIdentifier: string;
  generatedBy: string;
  generatedAt: string;
  sourceUploads?: number;
  contractsGenerated: number;
  validationErrors: PortfolioValidationError[];
  defaultedRows?: DefaultedValueRecord[];
  contracts: Record<string, unknown>[];
  contractLineage?: ContractLineageRecord[];
  portfolioCashflowSummary: PortfolioCashflowSummaryRow[];
  exportMode?: ExportMode;
  message?: string;
};

type DefaultedValueRecord = {
  rowIndex: number;
  contractIdentifier: string;
  uploadId: string;
  filename: string;
  field: string;
  defaultedTo: string;
  sourceValue: string;
};

type ContractLineageRecord = {
  contractIdentifier: string;
  rowIndex: number;
  uploadId: string;
  filename: string;
  fields: {
    actusField: string;
    csvColumn: string;
    sourceValue: string;
  }[];
};

type ValidationResponse = {
  ok: boolean;
  errors: { field: string; message: string }[];
};

type PortfolioValidationError = {
  rowIndex: number;
  contractIdentifier: string;
  uploadId?: string;
  filename?: string;
  errors: { field: string; message: string }[];
  warnings?: { field: string; message: string }[];
};

type PortfolioCashflowSummaryRow = {
  year: number;
  currency: string;
  interest: number;
  principal: number;
  total: number;
  contractCount: number;
};

function ExportPageContent() {
  const searchParams = useSearchParams();
  const uploadId = searchParams.get("uploadId");
  const mappingId = searchParams.get("mappingId");
  const portfolioId = searchParams.get("portfolioId");
  const contractType = searchParams.get("contractType") ?? "PAM";

  const [exportMode, setExportMode] = useState<ExportMode>("simple");

  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("Preparing export...");
  const [error, setError] = useState<string | null>(null);
  const [downloadFileName, setDownloadFileName] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");
  const [isCashflowExpanded, setIsCashflowExpanded] = useState(false);
  const [isNativeVerificationExpanded, setIsNativeVerificationExpanded] = useState(false);
  const [isLineageExpanded, setIsLineageExpanded] = useState(false);
  const [isSkippedRowsExpanded, setIsSkippedRowsExpanded] = useState(false);
  const [isDefaultedValuesExpanded, setIsDefaultedValuesExpanded] = useState(false);
  const [selectedLineageContractId, setSelectedLineageContractId] = useState<string>("");

  const isPreviewOnly = contractType !== "PAM";
  const previewTooltip =
    "Schema visible for education and planning. Validation/export intentionally disabled.";

  const postExport = async (mode: ExportMode) => {
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uploadId, mappingId, portfolioId, contractType, mode }),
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
    if (!portfolioId && (!uploadId || !mappingId)) {
      setError("Missing portfolioId or uploadId + mappingId.");
      return;
    }
    if (isPreviewOnly) {
      setError("Export is disabled for preview-only contract types.");
      return;
    }
    setLoading(true);
    setExportProgress(15);
    setExportStatus("Submitting export request...");
    setError(null);
    setExportResult(null);
    setValidationResult(null);
    setIsLineageExpanded(false);
    setIsSkippedRowsExpanded(false);
    setIsDefaultedValuesExpanded(false);
    setSelectedLineageContractId("");

    const primary = await postExport(exportMode);
    if (!primary.ok) {
      setError(primary.error);
      if (primary.validation) {
        setValidationResult(primary.validation);
      }
      setLoading(false);
      return;
    }

    setExportProgress(85);
    setExportStatus("Building final JSON payload...");
    setExportResult(primary.data);
    setDownloadFileName(buildPortfolioFileName(primary.data.portfolioIdentifier, primary.data.exportMode));
    setExportProgress(100);
    setExportStatus("Export complete.");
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
          {loading && (
            <WorkflowProgress
              activeStage="json"
              busy
              percent={exportProgress}
              message={exportStatus}
            />
          )}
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
                File name (you can rename before downloading)
              </label>
              <input
                id="download-file-name"
                type="text"
                value={downloadFileName}
                onChange={(e) => setDownloadFileName(e.target.value)}
                placeholder={buildPortfolioFileName(exportResult.portfolioIdentifier, exportResult.exportMode)}
              />
            </div>
          </div>
          <div className="field-grid" style={{ gap: "12px" }}>
            <div className="card" style={{ padding: "16px", background: "#f8fafc", boxShadow: "none" }}>
              <div className="text-sm">Portfolio Identifier</div>
              <strong>{exportResult.portfolioIdentifier}</strong>
            </div>
            <div className="card" style={{ padding: "16px", background: "#f8fafc", boxShadow: "none" }}>
              <div className="text-sm">Generated</div>
              <strong>{new Date(exportResult.generatedAt).toLocaleString()}</strong>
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
          <div className="section-title" style={{ marginBottom: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <h3 style={{ color: "var(--warning)", margin: 0 }}>Skipped Rows ({exportResult.validationErrors.length})</h3>
            <button
              className="button secondary"
              type="button"
              onClick={() => setIsSkippedRowsExpanded((prev) => !prev)}
            >
              {isSkippedRowsExpanded ? "Collapse" : "Expand"}
            </button>
          </div>
          <p className="text-sm" style={{ margin: 0 }}>
            Invalid rows were skipped and did not block generation of valid contracts.
          </p>
          {isSkippedRowsExpanded && (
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
                  {validationError.filename && (
                    <div style={{ marginTop: "4px", color: "var(--muted)" }}>
                      Source: {validationError.filename}
                    </div>
                  )}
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
          )}
        </div>
      )}

      {exportResult && (exportResult.defaultedRows?.length ?? 0) > 0 && (
        <div className="card stack gap-md" style={{ borderColor: "var(--warning)", background: "rgba(234, 88, 12, 0.06)" }}>
          <div className="section-title" style={{ marginBottom: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <h3 style={{ color: "var(--warning)", margin: 0 }}>Defaulted Values ({exportResult.defaultedRows?.length ?? 0})</h3>
            <button
              className="button secondary"
              type="button"
              onClick={() => setIsDefaultedValuesExpanded((prev) => !prev)}
            >
              {isDefaultedValuesExpanded ? "Collapse" : "Expand"}
            </button>
          </div>
          <p className="text-sm" style={{ margin: 0 }}>
            Some rows used safe defaults during export.
          </p>
          {isDefaultedValuesExpanded && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {exportResult.defaultedRows?.map((entry, index) => (
                <div
                  key={`${entry.uploadId}-${entry.rowIndex}-${entry.field}-${index}`}
                  style={{
                    padding: "12px",
                    background: "rgba(234, 88, 12, 0.08)",
                    border: "1px solid rgba(234, 88, 12, 0.25)",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                >
                  <strong>Row {entry.rowIndex}</strong>
                  <div style={{ marginTop: "4px", color: "var(--muted)" }}>
                    {entry.contractIdentifier}
                  </div>
                  <div style={{ marginTop: "4px", color: "var(--muted)" }}>
                    Source: {entry.filename}
                  </div>
                  <div style={{ marginTop: "8px" }}>
                    <strong>{entry.field}:</strong> defaulted to {entry.defaultedTo}
                    {entry.sourceValue ? ` (source value: ${entry.sourceValue})` : " (source empty/unrecognized)"}
                  </div>
                </div>
              ))}
            </div>
          )}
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

      {exportResult && (exportResult.contractLineage?.length ?? 0) > 0 && (
        <div className="card stack gap-md" style={{ borderColor: "var(--accent)" }}>
          <div className="section-title" style={{ marginBottom: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <div>
              <h3 style={{ margin: 0 }}>ACTUS Contract Audit Trail (Data Lineage)</h3>
              <p className="text-sm" style={{ margin: "6px 0 0 0" }}>
                Every ACTUS attribute is traceable to its CSV source column and original value.
              </p>
            </div>
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setIsLineageExpanded((prev) => {
                  const next = !prev;
                  if (next && !selectedLineageContractId) {
                    setSelectedLineageContractId(exportResult.contractLineage?.[0]?.contractIdentifier ?? "");
                  }
                  return next;
                });
              }}
            >
              {isLineageExpanded ? "Collapse" : "Expand"}
            </button>
          </div>

          {isLineageExpanded && (exportResult.contractLineage?.length ?? 0) > 1 && (
            <div className="stack" style={{ gap: "6px" }}>
              <label htmlFor="lineage-contract">Contract</label>
              <select
                id="lineage-contract"
                value={selectedLineageContractId || exportResult.contractLineage?.[0]?.contractIdentifier || ""}
                onChange={(e) => setSelectedLineageContractId(e.target.value)}
              >
                {exportResult.contractLineage?.map((lineage) => (
                  <option key={lineage.contractIdentifier} value={lineage.contractIdentifier}>
                    {lineage.contractIdentifier} (Row {lineage.rowIndex}, {lineage.filename})
                  </option>
                ))}
              </select>
            </div>
          )}

          {isLineageExpanded && (() => {
            const activeLineage = exportResult.contractLineage?.find(
              (item) => item.contractIdentifier === selectedLineageContractId
            ) ?? exportResult.contractLineage?.[0];

            if (!activeLineage) return null;

            return (
              <div className="stack" style={{ gap: "10px" }}>
                <div className="text-sm" style={{ color: "var(--muted)" }}>
                  Contract: <strong>{activeLineage.contractIdentifier}</strong> | Source: <strong>{activeLineage.filename}</strong> | Row: <strong>{activeLineage.rowIndex}</strong>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                    gap: "12px",
                  }}
                >
                  {activeLineage.fields.map((field) => (
                    <div
                      key={`${activeLineage.contractIdentifier}-${field.actusField}`}
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "10px",
                        padding: "12px",
                        background: "var(--bg-secondary)",
                      }}
                    >
                      <div style={{ fontWeight: 700 }}>{field.actusField}</div>
                      <div className="text-sm" style={{ marginTop: "6px" }}>
                        ↳ CSV Column: <strong>{field.csvColumn || "(unmapped)"}</strong>
                      </div>
                      <div className="text-sm" style={{ marginTop: "4px" }}>
                        ↳ Source Value: <strong>{field.sourceValue || ""}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {exportResult && exportResult.portfolioCashflowSummary.length > 0 && (
        <div className="card stack gap-md">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <div>
              <h3 style={{ marginBottom: "6px" }}>Projected Cashflows By Year</h3>
              <p className="text-sm" style={{ margin: 0 }}>
                Deterministic PAM projection from exported contracts: interest is aggregated by payment cycle, principal is recognized at maturity.
              </p>
            </div>
            <button
              className="button secondary"
              type="button"
              onClick={() => setIsCashflowExpanded((prev) => !prev)}
            >
              {isCashflowExpanded ? "Collapse" : "Expand"}
            </button>
          </div>
          {isCashflowExpanded && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Year</th>
                    <th>Currency</th>
                    <th>Interest</th>
                    <th>Principal</th>
                    <th>Total</th>
                    <th>Contracts</th>
                  </tr>
                </thead>
                <tbody>
                  {exportResult.portfolioCashflowSummary.map((row) => (
                    <tr key={`${row.year}-${row.currency}`}>
                      <td>{row.year}</td>
                      <td>{row.currency}</td>
                      <td>{formatCurrencyValue(row.currency, row.interest)}</td>
                      <td>{formatCurrencyValue(row.currency, row.principal)}</td>
                      <td>{formatCurrencyValue(row.currency, row.total)}</td>
                      <td>{row.contractCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {exportMode === "actus-native" && exportResult && (
        <div className="card stack gap-md" style={{ borderColor: "var(--success)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <h3 style={{ margin: 0 }}>ACTUS Native Verification</h3>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="badge">Verified</span>
              <button
                className="button secondary"
                type="button"
                onClick={() => setIsNativeVerificationExpanded((prev) => !prev)}
              >
                {isNativeVerificationExpanded ? "Collapse" : "Expand"}
              </button>
            </div>
          </div>
          {isNativeVerificationExpanded && (
            <>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, color: "var(--success)", display: "grid", gap: "8px" }}>
                <li>✓ Enums converted to ACTUS native format</li>
                <li>✓ Numeric values serialized as strings</li>
                <li>✓ Dates serialized as full ISO 8601 timestamps</li>
                <li>✓ Required PAM fields present</li>
              </ul>
              <p className="text-sm" style={{ margin: 0 }}>
                Verification is based on strict ACTUS-native validation at export time. The generated JSON shown above is already in ACTUS-native format.
              </p>
            </>
          )}
        </div>
      )}

      {exportResult && (
        <div className="card stack gap-md" style={{ background: "linear-gradient(135deg, #f0fffe 0%, #e0f7f4 100%)", border: "1px solid var(--accent)" }}>
          <h3 style={{ color: "var(--accent-strong)" }}>What&apos;s Next?</h3>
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
            {portfolioId ? (
              <Link className="button secondary" href={`/portfolio/${portfolioId}`}>
                Return to Portfolio
              </Link>
            ) : (
              <Link className="button secondary" href="/">
                Return to Home
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExportPage() {
  return (
    <Suspense fallback={<div className="card">Loading export page...</div>}>
      <ExportPageContent />
    </Suspense>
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

function buildPortfolioPayload(exportResult: ExportResponse): {
  portfolioIdentifier: string;
  generatedBy: string;
  generatedAt: string;
  exportMode?: ExportMode;
  contracts: Record<string, unknown>[];
} {
  return {
    portfolioIdentifier: exportResult.portfolioIdentifier,
    generatedBy: exportResult.generatedBy,
    generatedAt: exportResult.generatedAt,
    exportMode: exportResult.exportMode,
    contracts: exportResult.contracts,
  };
}

function buildPortfolioFileName(portfolioIdentifier: string, exportMode?: ExportMode): string {
  const normalizedContractType = (portfolioIdentifier || "portfolio").toLowerCase();
  const normalizedMode = exportMode === "actus-native" ? "actus-native" : "simple";
  return `${normalizedContractType}-portfolio-${normalizedMode}.json`;
}

function formatCurrencyValue(currency: string, amount: number): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
