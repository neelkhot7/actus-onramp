"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { PamAttributeKey, pamRequiredAttributes } from "@/lib/actus/pam";

type ValidationResponse = {
  ok: boolean;
  errors: { field: PamAttributeKey; message: string }[];
  mappedAttributes?: Record<string, string>;
};

type UploadPayload = {
  uploadId: string;
  columns: string[];
  sampleRows: Record<string, string>[];
};

type MappingPayload = {
  attributeMappings: Record<string, string>;
};

export default function ValidatePage() {
  const params = useSearchParams();
  const uploadId = params.get("uploadId");
  const mappingId = params.get("mappingId");
  const contractType = params.get("contractType") ?? "PAM";

  const [upload, setUpload] = useState<UploadPayload | null>(null);
  const [mapping, setMapping] = useState<MappingPayload | null>(null);
  const [result, setResult] = useState<ValidationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="stack">
      <div className="card stack">
        <div className="section-title">
          <div>
            <p className="muted">Step 4 · Validation</p>
            <h2>Check required PAM attributes</h2>
          </div>
          {result?.ok && mappingId && uploadId && (
            <Link className="button" href={`/export?uploadId=${uploadId}&mappingId=${mappingId}`}>
              Continue to export
            </Link>
          )}
        </div>
        <p className="muted">
          We validate only the ACTUS-required PAM attributes. No derived analytics, no synthetic defaults.
          Errors stay human-readable so audit trails remain clear.
        </p>
        <button className="button" onClick={runValidation} disabled={loading}>
          {loading ? "Validating..." : "Run validation"}
        </button>
        {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
      </div>

      {result && (
        <div className="card stack">
          <div className="section-title">
            <h3>Findings</h3>
            <span className={`badge ${result.ok ? "" : "draft"}`}>
              {result.ok ? "Ready" : "Needs fixes"}
            </span>
          </div>
          {result.ok ? (
            <p className="muted">All required PAM attributes are present and well-formed.</p>
          ) : (
            <ul className="stack" style={{ listStyle: "disc", paddingLeft: 20 }}>
              {errors.map((err) => (
                <li key={err.field} style={{ color: "#b91c1c" }}>
                  {err.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {upload && mapping && (
        <div className="card stack">
          <h4>Mapped preview</h4>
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
                    <td>{upload.sampleRows?.[0]?.[mapping.attributeMappings[attr.key] ?? ""] ?? ""}</td>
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
