"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PamMapping, pamRequiredAttributes, suggestPamMapping } from "@/lib/actus/pam";

// Skip static generation for this page since it uses query parameters
export const dynamic = "force-dynamic";

const contractOptions = [
  { id: "PAM", label: "PAM - Principal at Maturity", status: "Supported", isPreview: false },
  { id: "ANN", label: "ANN - Annuity", status: "Preview", isPreview: true },
  { id: "LAM", label: "LAM - Linear Amortizer", status: "Preview", isPreview: true },
];

const previewTooltip =
  "Schema visible for education and planning. Validation/export intentionally disabled.";

type UploadPayload = {
  uploadId: string;
  columns: string[];
  sampleRows: Record<string, string>[];
};

type MappingResponse = {
  mappingId: string;
};

export default function MappingPage() {
  const [uploadId, setUploadId] = useState<string | null>(null);

  const [upload, setUpload] = useState<UploadPayload | null>(null);
  const [contractType, setContractType] = useState("PAM");
  const [mapping, setMapping] = useState<PamMapping>({ contractType: "PAM" });
  const [mappingId, setMappingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleContractTypeChange = (type: string) => {
    setContractType(type);
    setMapping((prev) => ({ ...prev, contractType: type }));
  };

  // Get query params from URL after hydration
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      setUploadId(params.get("uploadId"));
    } catch (err) {
      console.error("Failed to parse query params:", err);
    }
  }, []);

  useEffect(() => {
    if (!uploadId) return;
    const fetchUpload = async () => {
      const res = await fetch(`/api/csv?uploadId=${uploadId}`);
      if (!res.ok) {
        setError("Could not load upload metadata.");
        return;
      }
      const data = (await res.json()) as UploadPayload;
      setUpload(data);
      setMapping((prev) => ({ ...suggestPamMapping(data.columns), contractType: prev.contractType }));
    };
    fetchUpload();
  }, [uploadId]);

  const sampleRow = useMemo(() => upload?.sampleRows?.[0] ?? null, [upload]);

  const availableColumns = useMemo(() => {
    if (!upload) return {};
    const selectedValues = Object.values(mapping).filter((v) => v && v !== "PAM");
    const result: Record<string, string[]> = {};
    pamRequiredAttributes.forEach((attr) => {
      const currentValue = mapping[attr.key];
      result[attr.key] = upload.columns.filter(
        (col) => col === currentValue || !selectedValues.includes(col)
      );
    });
    return result;
  }, [upload, mapping]);

  const handleSelectChange = (key: string, value: string) => {
    setMapping((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!uploadId) {
      setError("Upload ID missing in query string.");
      return;
    }
    setSaving(true);
    setError(null);

    const res = await fetch("/api/mapping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uploadId,
        contractType,
        attributeMappings: mapping,
      }),
    });

    if (!res.ok) {
      setSaving(false);
      setError("Could not save mapping.");
      return;
    }

    const data = (await res.json()) as MappingResponse;
    setMappingId(data.mappingId);
    setSaving(false);
  };

  return (
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 2: Select Contract Type</h2>
            <p className="text-sm">Choose which type of ACTUS contract you're working with. Currently, PAM (Principal at Maturity) is fully supported with mapping, validation, and export.</p>
          </div>
          {mappingId && (
            <Link className="button" href={`/validate?uploadId=${uploadId}&mappingId=${mappingId}&contractType=${contractType}`}>
              Next: Mapping →
            </Link>
          )}
        </div>
        <div className="radio-group">
          {contractOptions.map((option) => (
            <label key={option.id} className="radio-option">
              <input
                type="radio"
                name="contractType"
                value={option.id}
                checked={contractType === option.id}
                onChange={() => handleContractTypeChange(option.id)}
              />
              <div>
                <div style={{ fontWeight: 600, marginBottom: "2px", display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  <span>{option.label}</span>
                  {option.isPreview && (
                    <span className="badge draft" title={previewTooltip}>
                      Preview Only
                    </span>
                  )}
                </div>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                  Status: <span style={{ fontWeight: "600", color: option.id === "PAM" ? "var(--success)" : "var(--warning)" }}>{option.status}</span>
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {contractType === "PAM" && (
        <div className="card stack gap-md">
          <div className="section-title">
            <div>
              <h2>Step 3: Map Columns to ACTUS Attributes</h2>
              <p className="text-sm">Select which columns from your CSV correspond to each required ACTUS attribute.</p>
            </div>
            <button className="button" onClick={handleSave} disabled={saving || !upload}>
              {saving ? "Saving Mapping..." : "Save Mapping"}
            </button>
          </div>
          {upload ? (
            <>
              <div className="field-grid">
                {pamRequiredAttributes
                  .filter((attr) => attr.key !== "contractType")
                  .map((attr) => (
                    <div key={attr.key} className="stack">
                      <label htmlFor={attr.key} style={{ fontWeight: "600", fontSize: "14px", marginBottom: "8px" }}>
                        {attr.label}
                        {attr.key !== "cycleOfInterestPayment" && (
                          <span style={{ color: "var(--error)", marginLeft: "2px" }}>*</span>
                        )}
                      </label>
                      {attr.key === "dayCountConvention" ? (
                        <input
                          id={attr.key}
                          type="text"
                          value={mapping[attr.key] ?? ""}
                          onChange={(e) => handleSelectChange(attr.key, e.target.value)}
                          placeholder="e.g., A_365, A_360, 30E_360"
                        />
                      ) : (
                        <select
                          id={attr.key}
                          value={mapping[attr.key] ?? ""}
                          onChange={(e) => handleSelectChange(attr.key, e.target.value)}
                        >
                          <option value="">Select column</option>
                          {(availableColumns[attr.key] || []).map((col) => (
                            <option key={col} value={col}>
                              {col}
                            </option>
                          ))}
                        </select>
                      )}
                      {attr.key === "cycleOfInterestPayment" && (
                        <p className="text-sm" style={{ margin: "4px 0 0 0" }}>
                          Hint: Use ACTUS cycles like P1Y, P6M, P3M (avoid labels like "Annual").
                        </p>
                      )}
                    </div>
                  ))}
              </div>
              {sampleRow && (
                <div className="card stack" style={{ background: "#f8fafc" }}>
                  <h4>Preview</h4>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Attribute</th>
                          <th>Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pamRequiredAttributes
                          .filter((attr) => attr.key !== "contractType")
                          .map((attr) => (
                            <tr key={attr.key}>
                              <td>{attr.label}</td>
                              <td>{sampleRow[mapping[attr.key] ?? ""] ?? ""}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="muted">Upload metadata will load once a valid uploadId is provided.</p>
          )}
          {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
          {mappingId && (
            <Link className="button" href={`/validate?uploadId=${uploadId}&mappingId=${mappingId}&contractType=${contractType}`}>
              Next
            </Link>
          )}
        </div>
      )}

      {contractType !== "PAM" && (
        <div className="card stack">
          <p className="muted">Preview only. Validation and export available for PAM only.</p>
        </div>
      )}
    </div>
  );
}
