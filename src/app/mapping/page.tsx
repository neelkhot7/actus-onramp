"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Skip static generation for this page since it uses query parameters
export const dynamic = "force-dynamic";

const contractOptions = [
  {
    id: "PAM",
    label: "PAM - Principal at Maturity",
    status: "Supported",
    isPreview: false,
  },
  {
    id: "ANN",
    label: "ANN - Annuity",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "CLM",
    label: "CLM - Call Money",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "CAPFL",
    label: "CAPFL - Cap Floors",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "CSH",
    label: "CSH - Cash",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "COM",
    label: "COM - Commodity",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "LAX",
    label: "LAX - Exotic Linear Amortizer",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "FXOUT",
    label: "FXOUT - Foreign Exchange Outright",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "LAM",
    label: "LAM - Linear Amortizer",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "NAM",
    label: "NAM - Negative Amortizer",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "SWPPV",
    label: "SWPPV - Plain Vanilla Swap",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "STK",
    label: "STK - Stock",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "SWAPS",
    label: "SWAPS - Swap",
    status: "Preview",
    isPreview: true,
  },
  {
    id: "UMP",
    label: "UMP - Undefined Maturity Profile",
    status: "Preview",
    isPreview: true,
  },
];

const previewTooltip =
  "Schema visible for education and planning. Validation/export intentionally disabled.";

export default function MappingPage() {
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [contractType, setContractType] = useState("PAM");

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      setUploadId(params.get("uploadId"));
      setContractType(params.get("contractType") ?? "PAM");
    } catch (err) {
      console.error("Failed to parse query params:", err);
    }
  }, []);

  const nextHref = `/mapping/configure?uploadId=${uploadId ?? ""}&contractType=${contractType}`;

  return (
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 2: Select Contract Type</h2>
            <p className="text-sm">
              Choose which type of ACTUS contract you&apos;re working with. Currently, PAM (Principal at Maturity)
              is fully supported with mapping, validation, and export.
            </p>
          </div>
        </div>

        <div className="radio-group contract-type-grid">
          {contractOptions.map((option) => (
            <label key={option.id} className="radio-option">
              <input
                type="radio"
                name="contractType"
                value={option.id}
                checked={contractType === option.id}
                onChange={() => setContractType(option.id)}
              />
              <div>
                <div
                  style={{
                    fontWeight: 600,
                    marginBottom: "2px",
                    display: "flex",
                    gap: "8px",
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <span>{option.label}</span>
                  {option.isPreview && (
                    <span className="badge draft" title={previewTooltip}>
                      Preview Only
                    </span>
                  )}
                </div>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                  Status:{" "}
                  <span
                    style={{
                      fontWeight: "600",
                      color: option.id === "PAM" ? "var(--success)" : "var(--warning)",
                    }}
                  >
                    {option.status}
                  </span>
                </div>
              </div>
            </label>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
          <Link className="button secondary" href="/upload">
            Previous
          </Link>
          {uploadId && (
            <Link className="button" href={nextHref}>
              Continue to Mapping
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
