"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { pamRequiredAttributes } from "@/lib/actus/pam";
import { PamOptionalMappings } from "@/lib/actus/optionalAttributes";
import WorkflowProgress from "@/components/WorkflowProgress";

// Skip static generation for this page since it uses query parameters
export const dynamic = "force-dynamic";

type ValidationResponse = {
  ok: boolean;
  errors: { field: string; message: string }[];
  warnings?: { field: string; message: string }[];
  qualityReport?: {
    contractsProcessed: number;
    validContracts: number;
    invalidContracts: number;
    issueCounts: {
      maturityBeforeInitialDate: number;
      missingCalendar: number;
      invalidCycle: number;
      defaultedCycle: number;
      currencySettlementMismatch: number;
    };
  };
  mappedAttributes?: Record<string, string>;
};

type UploadPayload = {
  uploadId: string;
  columns: string[];
  sampleRows: Record<string, string>[];
};

type MappingPayload = {
  attributeMappings: Record<string, string>;
  optionalMappings?: PamOptionalMappings;
};

function ValidatePageContent() {
  const searchParams = useSearchParams();
  const uploadId = searchParams.get("uploadId");
  const mappingId = searchParams.get("mappingId");
  const portfolioId = searchParams.get("portfolioId");
  const queue = searchParams.get("queue");
  const contractType = searchParams.get("contractType") ?? "PAM";
  const uploadQueue = useMemo(
    () => (queue ? queue.split(",").map((entry) => entry.trim()).filter(Boolean) : []),
    [queue]
  );

  const [upload, setUpload] = useState<UploadPayload | null>(null);
  const [mapping, setMapping] = useState<MappingPayload | null>(null);
  const [result, setResult] = useState<ValidationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [validationProgress, setValidationProgress] = useState(0);
  const [validationStatus, setValidationStatus] = useState("Preparing validation...");
  const [error, setError] = useState<string | null>(null);
  const [isWarningsExpanded, setIsWarningsExpanded] = useState(false);

  const isPreviewOnly = contractType !== "PAM";
  const previewTooltip =
    "Schema visible for education and planning. Validation/export intentionally disabled.";

  useEffect(() => {
    const fetchData = async () => {
      if (!uploadId || !mappingId) return;
      const [uploadRes, mappingRes] = await Promise.all([
        fetch(`/api/csv?uploadId=${uploadId}`),
        fetch(`/api/mapping?mappingId=${mappingId}`),
      ]);
      if (uploadRes.ok) {
        setUpload((await uploadRes.json()) as UploadPayload);
      }
      if (mappingRes.ok) {
        setMapping((await mappingRes.json()) as MappingPayload);
      }
    };
    fetchData();
  }, [uploadId, mappingId]);

  const runValidation = async () => {
    if (!uploadId || !mappingId) {
      setError("Missing uploadId or mappingId in query string.");
      return;
    }
    setLoading(true);
    setValidationProgress(20);
    setValidationStatus("Sending validation request...");
    setError(null);
    const res = await fetch("/api/validation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uploadId, mappingId, contractType }),
    });

    if (!res.ok) {
      setLoading(false);
      setError("Validation failed to run.");
      return;
    }

    setValidationProgress(80);
    setValidationStatus("Validating required fields...");
    const data = (await res.json()) as ValidationResponse;
    setValidationProgress(100);
    setValidationStatus("Validation complete.");
    setResult(data);
    setLoading(false);
  };

  const errors = result?.errors ?? [];
  const warnings = result?.warnings ?? [];
  const qualityReport = result?.qualityReport;
  const portfolioSuffix = portfolioId ? `&portfolioId=${portfolioId}` : "";
  const queueSuffix = queue ? `&queue=${encodeURIComponent(queue)}` : "";
  const currentQueueIndex = uploadId ? uploadQueue.indexOf(uploadId) : -1;
  const nextUploadId = currentQueueIndex >= 0 ? uploadQueue[currentQueueIndex + 1] : null;
  const isLastFileInQueue = !nextUploadId;
  const nextMappingHref = nextUploadId
    ? `/mapping?uploadId=${nextUploadId}&contractType=${contractType}${portfolioSuffix}${queueSuffix}`
    : null;
  const exportHref = portfolioId
    ? `/export?portfolioId=${portfolioId}&contractType=${contractType}`
    : uploadId && mappingId
      ? `/export?uploadId=${uploadId}&mappingId=${mappingId}&contractType=${contractType}${portfolioSuffix}${queueSuffix}`
      : null;

  return (
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 4: Validate Mapping</h2>
            <p className="text-sm">Validate that all required PAM attributes are present and properly mapped.</p>
          </div>
          {result && (
            result.ok ? (
              nextMappingHref ? (
                <Link className="button" href={nextMappingHref}>
                  Next: Map File {currentQueueIndex + 2} →
                </Link>
              ) : null
            ) : (
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                {nextMappingHref && (
                  <Link className="button secondary" href={nextMappingHref}>
                    Exclude Invalid Rows, Continue to Next File →
                  </Link>
                )}
                {exportHref && isLastFileInQueue && (
                  <Link className="button" href={exportHref}>
                    Continue with Validated Rows →
                  </Link>
                )}
              </div>
            )
          )}
        </div>
        {result?.ok ? (
          nextMappingHref ? (
            <Link className="button" href={nextMappingHref} style={{ width: "100%", textAlign: "center" }}>
              Continue to Next File Mapping →
            </Link>
          ) : (
            exportHref && (
              <Link className="button" href={exportHref} style={{ width: "100%", textAlign: "center" }}>
                Continue to Export →
              </Link>
            )
          )
        ) : (
          <div title={isPreviewOnly ? previewTooltip : undefined}>
            <button
              className="button"
              onClick={runValidation}
              disabled={loading || isPreviewOnly}
              style={{ width: "100%" }}
            >
              {isPreviewOnly ? "Validation Disabled (Preview Only)" : loading ? "Running Validation..." : "Validate Data"}
            </button>
          </div>
        )}
        {loading && (
          <WorkflowProgress
            activeStage="validation"
            busy
            percent={validationProgress}
            message={validationStatus}
          />
        )}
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

      {result && (
        <div className={`card stack gap-md ${result.ok ? "valid" : "invalid"}`} style={{ borderColor: result.ok ? "var(--success)" : "var(--error)" }}>
          {result.ok ? (
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ fontSize: "24px" }}>✓</div>
              <div>
                <h3 style={{ color: "var(--success)", margin: 0 }}>All validations passed</h3>
                <p className="text-sm" style={{ margin: "4px 0 0 0" }}>
                  {nextUploadId
                    ? "This file passed. Continue with the next file mapping."
                    : "All mapped files are ready for export."}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                <div style={{ fontSize: "24px" }}>⚠️</div>
                <h3 style={{ color: "var(--error)", margin: 0 }}>{errors.length} validation issue{errors.length !== 1 ? "s" : ""}</h3>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {errors.map((err) => (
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
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "10px" }}>
                {nextMappingHref && (
                  <Link className="button secondary" href={nextMappingHref}>
                    Exclude Invalid Rows, Continue to Next File →
                  </Link>
                )}
                {exportHref && isLastFileInQueue && (
                  <Link className="button" href={exportHref}>
                    Continue with Validated Files →
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {qualityReport && (
        <div className="card stack gap-md" style={{ borderColor: "var(--accent)" }}>
          <div className="section-title" style={{ marginBottom: 0 }}>
            <div>
              <h3 style={{ margin: 0 }}>Portfolio Summary</h3>
              <p className="text-sm" style={{ margin: "6px 0 0 0" }}>
                Data quality report generated from all uploaded rows.
              </p>
            </div>
          </div>

          <div className="field-grid" style={{ gap: "12px" }}>
            <div className="card" style={{ padding: "16px", background: "#f8fafc", boxShadow: "none" }}>
              <div className="text-sm">Contracts Processed</div>
              <strong>{qualityReport.contractsProcessed}</strong>
            </div>
            <div className="card" style={{ padding: "16px", background: "#f8fafc", boxShadow: "none" }}>
              <div className="text-sm">Valid</div>
              <strong style={{ color: "var(--success)" }}>{qualityReport.validContracts}</strong>
            </div>
            <div className="card" style={{ padding: "16px", background: "#f8fafc", boxShadow: "none" }}>
              <div className="text-sm">Invalid</div>
              <strong style={{ color: "var(--error)" }}>{qualityReport.invalidContracts}</strong>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Count</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>maturityDate before initialExchangeDate</td>
                  <td>{qualityReport.issueCounts.maturityBeforeInitialDate}</td>
                </tr>
                <tr>
                  <td>Missing calendar (defaulted to TARGET)</td>
                  <td>{qualityReport.issueCounts.missingCalendar}</td>
                </tr>
                <tr>
                  <td>Invalid cycle values (non-normalizable)</td>
                  <td>{qualityReport.issueCounts.invalidCycle}</td>
                </tr>
                <tr>
                  <td>Cycle defaulted to P1Y</td>
                  <td>{qualityReport.issueCounts.defaultedCycle}</td>
                </tr>
                <tr>
                  <td>currency != settlementCurrency (FX candidates)</td>
                  <td>{qualityReport.issueCounts.currencySettlementMismatch}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {warnings.length > 0 && (
        <div
          className="card stack gap-md"
          style={{
            borderColor: "var(--warning)",
            background: "rgba(234, 88, 12, 0.06)",
            ...(isWarningsExpanded
              ? { height: "750px", maxHeight: "750px", overflow: "hidden" }
              : {}),
          }}
        >
          <div className="section-title" style={{ marginBottom: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <h3 style={{ color: "var(--warning)", margin: 0 }}>Warnings ({warnings.length})</h3>
            <button
              className="button secondary"
              type="button"
              onClick={() => setIsWarningsExpanded((prev) => !prev)}
            >
              {isWarningsExpanded ? "Collapse" : "Expand"}
            </button>
          </div>
          <p className="text-sm" style={{ margin: 0 }}>
            These warnings do not block export. They highlight defaulted or optional values.
          </p>
          {isWarningsExpanded && (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", overflowY: "auto", maxHeight: "570px", paddingRight: "4px" }}>
              {warnings.map((warning, index) => (
                <div
                  key={`${warning.field}-${index}`}
                  style={{
                    padding: "10px 12px",
                    background: "rgba(234, 88, 12, 0.08)",
                    border: "1px solid rgba(234, 88, 12, 0.25)",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                >
                  <strong>{warning.field}:</strong> {warning.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {upload && mapping && result && (
        <div className="card stack gap-md">
          <h3>Data Preview</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Attribute</th>
                  <th>Mapped Column</th>
                  <th>Sample Value</th>
                </tr>
              </thead>
              <tbody>
                {pamRequiredAttributes
                  .filter((attr) => attr.key !== "contractType")
                  .map((attr) => (
                    <tr key={attr.key}>
                      <td><strong>{attr.label}</strong></td>
                      <td><code style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: "4px" }}>{mapping.attributeMappings[attr.key] ?? "—"}</code></td>
                      <td>{upload.sampleRows?.[0]?.[mapping.attributeMappings[attr.key] ?? ""] ?? "—"}</td>
                    </tr>
                  ))}
                {Object.entries(mapping.optionalMappings ?? {}).map(([optionalKey, optionalEntry]) => {
                  if (!optionalEntry) {
                    return null;
                  }

                  const mappedColumn = optionalEntry.source === "column"
                    ? optionalEntry.value
                    : `Manual (${optionalEntry.value})`;
                  const sampleValue = optionalEntry.source === "column"
                    ? upload.sampleRows?.[0]?.[optionalEntry.value] ?? "—"
                    : optionalEntry.value;

                  return (
                    <tr key={`optional-${optionalKey}`}>
                      <td><strong>{optionalKey}</strong></td>
                      <td><code style={{ background: "#f1f5f9", padding: "2px 6px", borderRadius: "4px" }}>{mappedColumn}</code></td>
                      <td>{sampleValue}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ValidatePage() {
  return (
    <Suspense fallback={<div className="card">Loading validation page...</div>}>
      <ValidatePageContent />
    </Suspense>
  );
}
