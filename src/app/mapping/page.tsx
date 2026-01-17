"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PamMapping, pamRequiredAttributes, suggestPamMapping } from "@/lib/actus/pam";

const contractOptions = [
  { id: "PAM", label: "PAM · Principal at Maturity", status: "Supported" },
  { id: "ANN", label: "ANN · Annuity", status: "Preview" },
  { id: "LAM", label: "LAM · Linear Amortizer", status: "Preview" },
];

type UploadPayload = {
  uploadId: string;
  columns: string[];
  sampleRows: Record<string, string>[];
};

type MappingResponse = {
  mappingId: string;
};

export default function MappingPage() {
  const searchParams = useSearchParams();
  const uploadId = searchParams.get("uploadId");

  const [upload, setUpload] = useState<UploadPayload | null>(null);
  const [contractType, setContractType] = useState("PAM");
  const [mapping, setMapping] = useState<PamMapping>({ contractType: "PAM" });
  const [mappingId, setMappingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div className="stack">
      <div className="card stack">
        <div className="section-title">
          <div>
            <p className="muted">Step 2 · Contract type</p>
            <h2>Declare how you want to map</h2>
          </div>
          {mappingId && (
            <Link className="button" href={`/validate?uploadId=${uploadId}&mappingId=${mappingId}`}>
              Run validation
            </Link>
          )}
        </div>
        <p className="muted">
          PAM is fully supported end-to-end. ANN and LAM are preview-only to keep the focus on ACTUS
          onboarding, not analytics. Selection stays explicit—no silent guessing.
        </p>
        <div className="stack">
          {contractOptions.map((option) => (
            <label key={option.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <input
                type="radio"
                name="contractType"
                value={option.id}
                checked={contractType === option.id}
                onChange={() => setContractType(option.id)}
              />
              <div>
                <strong>{option.label}</strong>
                <div className="muted" style={{ fontSize: 13 }}>
                  {option.status === "Supported" ? "Full mapping + validation + export" : "Preview only"}
                </div>
              </div>
              <span className={`badge ${option.status === "Supported" ? "" : "draft"}`}>
                {option.status}
              </span>
            </label>
          ))}
        </div>
      </div>

      {contractType === "PAM" && (
        <div className="card stack">
          <div className="section-title">
            <div>
              <p className="muted">Step 3 · Mapping</p>
              <h3>Map CSV columns to ACTUS PAM attributes</h3>
            </div>
            <button className="button" onClick={handleSave} disabled={saving || !upload}>
              {saving ? "Saving..." : "Save mapping"}
            </button>
          </div>
          {upload ? (
            <>
              <div className="field-grid">
                {pamRequiredAttributes.map((attr) => (
                  <div key={attr.key} className="stack">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label htmlFor={attr.key}>{attr.label}</label>
                      <span className="badge">Required</span>
                    </div>
                    <select
                      id={attr.key}
                      value={mapping[attr.key] ?? ""}
                      onChange={(e) => handleSelectChange(attr.key, e.target.value)}
                    >
                      <option value="">Select a column</option>
                      {upload.columns.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                    <p className="muted" style={{ fontSize: 13 }}>
                      {attr.description}
                    </p>
                  </div>
                ))}
              </div>
              {sampleRow && (
                <div className="card stack" style={{ background: "#f8fafc" }}>
                  <div className="section-title">
                    <h4>Preview with first row</h4>
                    <span className="muted" style={{ fontSize: 13 }}>
                      No data transformations applied—values are shown exactly as provided.
                    </span>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Attribute</th>
                          <th>Mapped value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pamRequiredAttributes.map((attr) => (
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
            <div className="stack" style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <span className="badge">Saved</span>
              <Link className="button secondary" href={`/validate?uploadId=${uploadId}&mappingId=${mappingId}`}>
                Proceed to validation
              </Link>
            </div>
          )}
        </div>
      )}

      {contractType !== "PAM" && (
        <div className="card stack">
          <h3>Preview only</h3>
          <p className="muted">
            ANN and LAM are shown for schema visibility. Validation and ACTUS JSON export remain disabled
            to keep this reference focused and deterministic.
          </p>
        </div>
      )}
    </div>
  );
}
