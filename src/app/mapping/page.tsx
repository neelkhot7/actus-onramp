"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PamMapping, pamRequiredAttributes, suggestPamMapping } from "@/lib/actus/pam";

const contractOptions = [
  { id: "PAM", label: "PAM - Principal at Maturity", status: "Supported" },
  { id: "ANN", label: "ANN - Annuity", status: "Preview" },
  { id: "LAM", label: "LAM - Linear Amortizer", status: "Preview" },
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

  const handleContractTypeChange = (type: string) => {
    setContractType(type);
    setMapping((prev) => ({ ...prev, contractType: type }));
  };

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
    <div className="stack">
      <div className="card stack">
        <div className="section-title">
          <h2>Contract Type</h2>
          {mappingId && (
            <Link className="button" href={`/validate?uploadId=${uploadId}&mappingId=${mappingId}`}>
              Next
            </Link>
          )}
        </div>
        <div className="stack" style={{ gap: 16 }}>
          {contractOptions.map((option) => (
            <label key={option.id} style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
              <input
                type="radio"
                name="contractType"
                value={option.id}
                checked={contractType === option.id}
                onChange={() => handleContractTypeChange(option.id)}
                style={{ margin: 0, flexShrink: 0 }}
              />
              <span style={{ fontWeight: 600 }}>{option.label}</span>
            </label>
          ))}
        </div>
      </div>

      {contractType === "PAM" && (
        <div className="card stack">
          <div className="section-title">
            <h3>Mapping</h3>
            <button className="button" onClick={handleSave} disabled={saving || !upload}>
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
          {upload ? (
            <>
              <div className="field-grid">
                {pamRequiredAttributes.map((attr) => (
                  <div key={attr.key} className="stack">
                    <label htmlFor={attr.key}>{attr.label}</label>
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
            <Link className="button" href={`/validate?uploadId=${uploadId}&mappingId=${mappingId}`}>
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
