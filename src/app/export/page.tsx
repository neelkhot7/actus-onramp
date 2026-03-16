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
  simulation?: ActusSimulationResult | null;
  lightweight?: boolean;
  downloadUrl?: string;
  defaultedRowsCount?: number;
  exportMode?: ExportMode;
  message?: string;
};

type ActusSimulationEvent = {
  type: string;
  time: string;
  payoff: number;
  currency: string;
  nominalValue: number;
  nominalRate: number;
  nominalAccrued: number;
};

type ActusSimulationStream = {
  contractID: string;
  status: string;
  message: string;
  events: ActusSimulationEvent[];
};

type ActusSimulationResult = {
  requested: boolean;
  endpoint: string;
  ok: boolean;
  reachable?: boolean;
  succeeded: number;
  failed: number;
  results: ActusSimulationStream[];
  error?: string;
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
      normalizedValue?: string | number;
      transformation?: string;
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

type InsightPanel = "lineage" | "cashflow" | "native";

function ExportPageContent() {
  const searchParams = useSearchParams();
  const uploadId = searchParams.get("uploadId");
  const mappingId = searchParams.get("mappingId");
  const portfolioId = searchParams.get("portfolioId");
  const contractType = searchParams.get("contractType") ?? "PAM";
  // Upload IDs from the current session — used to scope portfolio exports to only
  // the files uploaded this session, not all historical uploads for the portfolio.
  const queueParam = searchParams.get("queue");
  const sessionUploadIds = queueParam
    ? queueParam.split(",").map((s) => s.trim()).filter(Boolean)
    : null;

  const [exportMode, setExportMode] = useState<ExportMode>("simple");
  const [simulationLoading, setSimulationLoading] = useState(false);
  const [simulationProgress, setSimulationProgress] = useState(0);
  const [simulationStatus, setSimulationStatus] = useState("Ready to run simulation.");
  const [isSimulationExpanded, setIsSimulationExpanded] = useState(true);
  const [simulationPage, setSimulationPage] = useState(1);

  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("Preparing export...");
  const [error, setError] = useState<string | null>(null);
  const [downloadFileName, setDownloadFileName] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");
  const [activeInsightPanel, setActiveInsightPanel] = useState<InsightPanel | null>(null);
  const [isSkippedRowsExpanded, setIsSkippedRowsExpanded] = useState(false);
  const [isDefaultedValuesExpanded, setIsDefaultedValuesExpanded] = useState(false);
  const [selectedLineageContractId, setSelectedLineageContractId] = useState<string>("");

  const isPreviewOnly = contractType !== "PAM";
  const previewTooltip =
    "Schema visible for education and planning. Validation/export intentionally disabled.";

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
    setActiveInsightPanel(null);
    setIsSkippedRowsExpanded(false);
    setIsDefaultedValuesExpanded(false);
    setSelectedLineageContractId("");
    setSimulationLoading(false);
    setSimulationProgress(0);
    setSimulationStatus("Ready to run simulation.");
    setIsSimulationExpanded(true);
    setSimulationPage(1);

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

  const runSimulation = async () => {
    if (!exportResult) {
      setError("Generate ACTUS JSON first, then run simulation.");
      return;
    }

    if (exportMode !== "actus-native") {
      setError("Simulation is available only for ACTUS Native exports.");
      return;
    }

    if (!portfolioId && (!uploadId || !mappingId)) {
      setError("Missing portfolioId or uploadId + mappingId.");
      return;
    }

    if (!Array.isArray(exportResult.contracts) || exportResult.contracts.length === 0) {
      if (exportResult.lightweight) {
        setError("Simulation is disabled in lightweight export mode. Re-run export for a single file to simulate inline.");
        return;
      }
      setError("No generated contracts found to simulate.");
      return;
    }

    setSimulationLoading(true);
    setSimulationProgress(20);
    setSimulationStatus("Submitting ACTUS simulation request...");
    setIsSimulationExpanded(true);
    setSimulationPage(1);
    setError(null);
    setExportResult((current) => (current ? { ...current, simulation: null } : current));

    // Split into batches to stay under Vercel's ~4.5 MB request body limit.
    const BATCH_SIZE = 400;
    const allContracts = exportResult.contracts;
    const batches: Record<string, unknown>[][] = [];
    for (let i = 0; i < allContracts.length; i += BATCH_SIZE) {
      batches.push(allContracts.slice(i, i + BATCH_SIZE));
    }

    let allResults: ActusSimulationStream[] = [];
    let lastEndpoint = "";
    let anyBatchFailed = false;

    for (let b = 0; b < batches.length; b++) {
      const batchProgress = Math.round(20 + ((b / batches.length) * 70));
      setSimulationProgress(batchProgress);
      setSimulationStatus(
        batches.length > 1
          ? `Simulating batch ${b + 1} of ${batches.length}...`
          : "Submitting ACTUS simulation request..."
      );

      const simulationRun = await fetch("/api/actus/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contracts: batches[b] }),
      });

      const simulationPayload = await simulationRun.json().catch(() => null) as ActusSimulationResult | { error?: string } | null;

      // Abort only on true network failure (Railway unreachable → 502 + no valid body)
      if (!simulationPayload || !("requested" in simulationPayload)) {
        const fallbackError = simulationPayload && "error" in simulationPayload
          ? simulationPayload.error
          : "Simulation failed — could not reach ACTUS server";
        setError(fallbackError ?? "Simulation failed");
        setSimulationProgress(100);
        setSimulationStatus("Simulation failed.");
        setSimulationLoading(false);
        return;
      }

      lastEndpoint = simulationPayload.endpoint;
      if (!simulationPayload.ok) anyBatchFailed = true;
      allResults = [...allResults, ...simulationPayload.results];
    }

    const totalSucceeded = allResults.filter((r) => r.status === "Success").length;
    const mergedResult: ActusSimulationResult = {
      requested: true,
      endpoint: lastEndpoint,
      ok: !anyBatchFailed && allResults.length - totalSucceeded === 0,
      succeeded: totalSucceeded,
      failed: allResults.length - totalSucceeded,
      results: allResults,
    };

    setExportResult((current) => current ? { ...current, simulation: mergedResult } : current);
    setSimulationProgress(100);
    setSimulationStatus("Simulation complete.");
    setSimulationLoading(false);
  };

  const postExport = async (mode: ExportMode, simulate = false) => {
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uploadId,
        mappingId,
        portfolioId,
        // When a queue of upload IDs is present, scope the export to only those
        // uploads so an "existing portfolio" doesn't pull in historical files.
        uploadIds: sessionUploadIds && sessionUploadIds.length > 0 ? sessionUploadIds : undefined,
        contractType,
        mode,
        simulate,
        lightweight: Boolean(portfolioId),
      }),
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

  const downloadJson = async () => {
    if (!exportResult) return;

    if (exportResult.lightweight && exportResult.downloadUrl) {
      const response = await fetch(exportResult.downloadUrl);
      if (!response.ok) {
        setError("Could not download export file. Please regenerate export and try again.");
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = normalizeDownloadFileName(downloadFileName, buildPortfolioFileName(contractType, exportResult.exportMode));
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    const blob = new Blob([JSON.stringify(buildPortfolioPayload(exportResult), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = normalizeDownloadFileName(downloadFileName, buildPortfolioFileName(contractType, exportResult.exportMode));
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadLineageJSON = () => {
    if (!exportResult?.contractLineage?.length) return;
    const payload = {
      portfolioId: exportResult.portfolioId ?? exportResult.portfolioIdentifier,
      generatedAt: exportResult.generatedAt,
      contracts: exportResult.contractLineage,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${exportResult.portfolioIdentifier}_lineage.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = async () => {
    if (!exportResult) return;

    if (exportResult.lightweight) {
      setError("Copy to clipboard is disabled in lightweight mode. Please use Download as JSON.");
      return;
    }

    await navigator.clipboard.writeText(JSON.stringify(buildPortfolioPayload(exportResult), null, 2));
    setCopyState("copied");
    window.setTimeout(() => setCopyState("idle"), 1500);
  };

  const hasLineage = (exportResult?.contractLineage?.length ?? 0) > 0;
  const hasCashflow = (exportResult?.portfolioCashflowSummary.length ?? 0) > 0;
  const hasNativeVerification = exportMode === "actus-native" && !!exportResult;
  const insightPanelCount = Number(hasLineage) + Number(hasCashflow) + Number(hasNativeVerification);
  const isInsightExpanded = activeInsightPanel !== null;
  const simulationResults = exportResult?.simulation?.results ?? [];
  const simulationRowsPerPage = 100;
  const simulationTotalPages = Math.max(1, Math.ceil(simulationResults.length / simulationRowsPerPage));
  const simulationSafePage = Math.min(simulationPage, simulationTotalPages);
  const simulationPageStart = (simulationSafePage - 1) * simulationRowsPerPage;
  const simulationPageResults = simulationResults.slice(
    simulationPageStart,
    simulationPageStart + simulationRowsPerPage
  );

  return (
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 5: Export ACTUS JSON</h2>
            <p className="text-sm">Generate and download your data as an ACTUS-compliant JSON contract.</p>
          </div>
          {exportMode === "actus-native" && (
            <span className="badge">ACTUS Native</span>
          )}
        </div>
        <div className="stack gap-md">
          <div className="stack">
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
                </div>
              </label>
            </div>
          </div>
          {portfolioId && (
            <div style={{
              padding: "10px 14px",
              borderRadius: "8px",
              background: "rgba(59, 130, 246, 0.06)",
              border: "1px solid rgba(59, 130, 246, 0.25)",
              fontSize: "13px",
              color: "var(--muted)",
              lineHeight: "1.5",
            }}>
              {sessionUploadIds && sessionUploadIds.length > 0 ? (
                <>
                  <strong style={{ color: "var(--foreground)" }}>Session scope:</strong>{" "}
                  This export covers the {sessionUploadIds.length} file{sessionUploadIds.length === 1 ? "" : "s"} uploaded in this session.
                  All previously uploaded files in this portfolio are stored and will be included
                  when you export from the{" "}
                  <a href={`/portfolio/${portfolioId}`} style={{ color: "var(--primary)" }}>portfolio dashboard</a> without a session scope.
                </>
              ) : (
                <>
                  <strong style={{ color: "var(--foreground)" }}>Portfolio export:</strong>{" "}
                  This export includes <strong>all files ever uploaded to this portfolio</strong>, not just the current session.
                  Every batch previously added to this portfolio will be processed and merged into the output.
                </>
              )}
            </div>
          )}
          <div title={isPreviewOnly ? previewTooltip : undefined}>
            <button className="button" onClick={runExport} disabled={loading || isPreviewOnly} style={{ width: "100%" }}>
              {isPreviewOnly
                ? "Export Disabled (Preview Only)"
                : loading
                  ? "Generating ACTUS JSON..."
                  : "Generate JSON"}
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
              {exportResult.lightweight && (
                <p className="text-sm" style={{ margin: "4px 0 0 0" }}>
                  Lightweight mode enabled for faster portfolio response. Full JSON is available via Download.
                </p>
              )}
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
            <button className="button" onClick={() => void downloadJson()}>
              Download as JSON
            </button>
            <button
              className={`button secondary ${copyState === "copied" ? "copied-feedback" : ""}`}
              onClick={copyToClipboard}
              disabled={Boolean(exportResult.lightweight)}
            >
              {copyState === "copied" ? "Copied" : "Copy to Clipboard"}
            </button>
            {exportMode === "actus-native" && !exportResult.lightweight && (
              <button className="button" onClick={runSimulation} disabled={simulationLoading || loading}>
                {simulationLoading ? "Running Simulation..." : "Run Simulation"}
              </button>
            )}
          </div>
          {simulationLoading && (
            <WorkflowProgress
              activeStage="simulation"
              busy
              percent={simulationProgress}
              message={simulationStatus}
            />
          )}
          <p className="text-sm">This ACTUS-compliant JSON is ready for the ACTUS Service.</p>
        </div>
      )}

      {exportResult?.simulation?.requested && (
        <div
          className="card stack gap-md"
          style={{
            borderColor: exportResult.simulation.ok ? "var(--success)" : "var(--warning)",
            width: "1152px",
            maxWidth: "100%",
            height: isSimulationExpanded ? "750px" : "162.38px",
            maxHeight: isSimulationExpanded ? "750px" : "162.38px",
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <h3 style={{ margin: 0 }}>ACTUS Simulation Result</h3>
            <button
              className="button secondary"
              type="button"
              onClick={() => setIsSimulationExpanded((prev) => !prev)}
            >
              {isSimulationExpanded ? "Collapse" : "Expand"}
            </button>
          </div>
          <p className="text-sm" style={{ margin: 0 }}>
            This simulation is only valid for PAM Contracts.
          </p>
          {isSimulationExpanded && (
            <>
              <p className="text-sm" style={{ margin: 0 }}>
                Endpoint: <strong>{exportResult.simulation.endpoint}</strong>
              </p>
              <div className="field-grid" style={{ gap: "12px" }}>
                <div className="card" style={{ padding: "14px", boxShadow: "none", background: "#f8fafc" }}>
                  <div className="text-sm">Succeeded</div>
                  <strong>{exportResult.simulation.succeeded}</strong>
                </div>
                <div className="card" style={{ padding: "14px", boxShadow: "none", background: "#f8fafc" }}>
                  <div className="text-sm">Failed</div>
                  <strong>{exportResult.simulation.failed}</strong>
                </div>
              </div>
              {exportResult.simulation.error && (
                <p className="text-error" style={{ fontWeight: 600, margin: 0 }}>
                  {exportResult.simulation.error}
                </p>
              )}
              {simulationResults.length > 0 && (
                <>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                    <p className="text-sm" style={{ margin: 0 }}>
                      Showing {simulationPageStart + 1}-{Math.min(simulationPageStart + simulationRowsPerPage, simulationResults.length)} of {simulationResults.length}
                    </p>
                    <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span className="text-sm">Batch</span>
                      <select
                        value={simulationSafePage}
                        onChange={(e) => setSimulationPage(Number(e.target.value))}
                      >
                        {Array.from({ length: simulationTotalPages }, (_, idx) => {
                          const page = idx + 1;
                          const start = idx * simulationRowsPerPage + 1;
                          const end = Math.min((idx + 1) * simulationRowsPerPage, simulationResults.length);
                          return (
                            <option key={page} value={page}>
                              {start}-{end}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  </div>
                <div className="table-wrap" style={{ maxHeight: "520px", overflowY: "auto" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Contract ID</th>
                        <th>Status</th>
                        <th>Cashflow Events</th>
                        <th>Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {simulationPageResults.map((entry) => (
                        <tr key={entry.contractID}>
                          <td>{entry.contractID}</td>
                          <td>{entry.status}</td>
                          <td>
                            {entry.events.length === 0 ? (
                              <span style={{ color: "var(--muted)" }}>—</span>
                            ) : (
                              <pre style={{ margin: 0, fontFamily: "monospace", fontSize: "0.78rem", lineHeight: "1.7", background: "transparent", whiteSpace: "pre" }}>
                                {entry.events.map((ev) => `${ev.type.padEnd(4)} → ${ev.time.slice(0, 10)}`).join("\n")}
                              </pre>
                            )}
                          </td>
                          <td>{entry.message || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {exportResult && exportResult.validationErrors.length > 0 && (
        <div
          className="card stack gap-md"
          style={{
            borderColor: "var(--warning)",
            background: "rgba(234, 88, 12, 0.06)",
            ...(isSkippedRowsExpanded
              ? { height: "750px", maxHeight: "750px", overflow: "hidden" }
              : {}),
          }}
        >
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
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", overflowY: "auto", maxHeight: "570px", paddingRight: "4px" }}>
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

      {exportResult && !exportResult.lightweight && (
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

      {exportResult && (exportResult.defaultedRows?.length ?? 0) > 0 && (
        <div
          className="card stack gap-md"
          style={{
            borderColor: "var(--warning)",
            background: "rgba(234, 88, 12, 0.06)",
            ...(isDefaultedValuesExpanded
              ? { height: "750px", maxHeight: "750px", overflow: "hidden" }
              : {}),
          }}
        >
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
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", overflowY: "auto", maxHeight: "570px", paddingRight: "4px" }}>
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

      {exportResult && insightPanelCount > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: isInsightExpanded
              ? "1fr"
              : `repeat(${Math.max(insightPanelCount, 1)}, minmax(0, 1fr))`,
            gap: "12px",
          }}
        >
          {hasLineage && (
            <div className="card stack gap-md" style={{ borderColor: "var(--accent)", height: "100%" }}>
              <div className="section-title" style={{ marginBottom: 0, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                <div>
                  <h3 style={{ margin: 0 }}>ACTUS Contract Audit Trail (Data Lineage)</h3>
                  <p className="text-sm" style={{ margin: "6px 0 0 0" }}>
                    Every ACTUS attribute is traceable to its CSV source column and original value.
                  </p>
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexShrink: 0 }}>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={downloadLineageJSON}
                    title="Download full audit trail as JSON"
                  >
                    Download JSON
                  </button>
                  {isInsightExpanded && (
                    <button
                      className="button secondary"
                      type="button"
                      onClick={() => {
                        if (activeInsightPanel === "lineage") {
                          setActiveInsightPanel(null);
                          return;
                        }
                        setActiveInsightPanel("lineage");
                        if (!selectedLineageContractId) {
                          setSelectedLineageContractId(exportResult.contractLineage?.[0]?.contractIdentifier ?? "");
                        }
                      }}
                    >
                      {activeInsightPanel === "lineage" ? "Collapse" : "Expand"}
                    </button>
                  )}
                </div>
              </div>

              {activeInsightPanel === "lineage" && (exportResult.contractLineage?.length ?? 0) > 1 && (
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

              {activeInsightPanel === "lineage" && (() => {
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

              {!isInsightExpanded && (
                <div style={{ marginTop: "auto", display: "flex", justifyContent: "center", paddingTop: "6px" }}>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={() => {
                      setActiveInsightPanel("lineage");
                      if (!selectedLineageContractId) {
                        setSelectedLineageContractId(exportResult.contractLineage?.[0]?.contractIdentifier ?? "");
                      }
                    }}
                  >
                    Expand
                  </button>
                </div>
              )}

            </div>
          )}

          {hasCashflow && (
            <div className="card stack gap-md" style={{ height: "100%" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                <div>
                  <h3 style={{ marginBottom: "6px" }}>Projected Cashflows By Year</h3>
                  <p className="text-sm" style={{ margin: 0 }}>
                    Deterministic PAM projection from exported contracts: interest is aggregated by payment cycle, principal is recognized at maturity.
                  </p>
                </div>
                {isInsightExpanded && (
                  <button
                    className="button secondary"
                    type="button"
                    onClick={() => setActiveInsightPanel((prev) => (prev === "cashflow" ? null : "cashflow"))}
                  >
                    {activeInsightPanel === "cashflow" ? "Collapse" : "Expand"}
                  </button>
                )}
              </div>
              {activeInsightPanel === "cashflow" && (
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
              {!isInsightExpanded && (
                <div style={{ marginTop: "auto", display: "flex", justifyContent: "center", paddingTop: "6px" }}>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={() => setActiveInsightPanel("cashflow")}
                  >
                    Expand
                  </button>
                </div>
              )}
            </div>
          )}

          {hasNativeVerification && (
            <div className="card stack gap-md" style={{ borderColor: "var(--success)", height: "100%" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
                <h3 style={{ margin: 0 }}>ACTUS Native Verification</h3>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                  <span className="badge">Verified</span>
                  {isInsightExpanded && (
                    <button
                      className="button secondary"
                      type="button"
                      onClick={() => setActiveInsightPanel((prev) => (prev === "native" ? null : "native"))}
                    >
                      {activeInsightPanel === "native" ? "Collapse" : "Expand"}
                    </button>
                  )}
                </div>
              </div>
              {activeInsightPanel !== "native" && (
                <p className="text-sm" style={{ margin: 0 }}>
                  Verification is based on strict ACTUS-native validation at export time. The generated JSON shown above is already in ACTUS-native format.
                </p>
              )}
              {activeInsightPanel === "native" && (
                <>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, color: "var(--success)", display: "grid", gap: "8px" }}>
                    <li>✓ Enums converted to ACTUS native format</li>
                    <li>✓ Numeric values serialized as JSON numbers</li>
                    <li>✓ Dates serialized as full ISO 8601 timestamps</li>
                    <li>✓ Required PAM fields present</li>
                  </ul>
                  <p className="text-sm" style={{ margin: 0 }}>
                    Verification is based on strict ACTUS-native validation at export time. The generated JSON shown above is already in ACTUS-native format.
                  </p>
                </>
              )}
              {!isInsightExpanded && (
                <div style={{ marginTop: "auto", display: "flex", justifyContent: "center", paddingTop: "6px" }}>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={() => setActiveInsightPanel("native")}
                  >
                    Expand
                  </button>
                </div>
              )}
            </div>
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
