"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { pamRequiredAttributes } from "@/lib/actus/pam";
import { PamOptionalMappings } from "@/lib/actus/optionalAttributes";

// Skip static generation for this page since it uses query parameters
export const dynamic = "force-dynamic";

type ValidationResponse = {
  ok: boolean;
  errors: { field: string; message: string }[];
  warnings?: { field: string; message: string }[];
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
  const contractType = searchParams.get("contractType") ?? "PAM";

  const [upload, setUpload] = useState<UploadPayload | null>(null);
  const [mapping, setMapping] = useState<MappingPayload | null>(null);
  const [result, setResult] = useState<ValidationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    const data = (await res.json()) as ValidationResponse;
    setResult(data);
    setLoading(false);
  };

  const errors = result?.errors ?? [];
  const warnings = result?.warnings ?? [];
  const portfolioSuffix = portfolioId ? `&portfolioId=${portfolioId}` : "";

  return (
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 4: Validate Mapping</h2>
            <p className="text-sm">Validate that all required PAM attributes are present and properly mapped.</p>
          </div>
          {result?.ok && mappingId && uploadId && (
            <Link className="button" href={`/export?uploadId=${uploadId}&mappingId=${mappingId}&contractType=${contractType}${portfolioSuffix}`}>
              Next: Export →
            </Link>
          )}
        </div>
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
                <p className="text-sm" style={{ margin: "4px 0 0 0" }}>Your data is ready for export.</p>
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
            </>
          )}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="card stack gap-md" style={{ borderColor: "var(--warning)", background: "rgba(234, 88, 12, 0.06)" }}>
          <h3 style={{ color: "var(--warning)", margin: 0 }}>Optional Attribute Warnings</h3>
          <p className="text-sm" style={{ margin: 0 }}>
            These warnings do not block export. Only explicitly mapped values are exported.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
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
