"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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

function MappingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const uploadId = searchParams.get("uploadId");
  const portfolioId = searchParams.get("portfolioId");
  const queue = searchParams.get("queue");
  const contractTypeParam = searchParams.get("contractType");
  const [contractType, setContractType] = useState(contractTypeParam ?? "PAM");

  const portfolioSuffix = portfolioId ? `&portfolioId=${portfolioId}` : "";
  const queueSuffix = queue ? `&queue=${encodeURIComponent(queue)}` : "";
  const nextHref = `/mapping/configure?uploadId=${uploadId ?? ""}&contractType=${contractType}${portfolioSuffix}${queueSuffix}`;
  const continueWithPamHref = `/mapping/configure?uploadId=${uploadId ?? ""}&contractType=PAM${portfolioSuffix}${queueSuffix}`;
  const isPreviewOnlySelection = contractType !== "PAM";

  // In portfolio mode, once a contract type has been chosen for the first file,
  // subsequent files skip this selection step entirely — the portfolio-level type is locked.
  useEffect(() => {
    if (portfolioId && contractTypeParam && uploadId) {
      router.replace(
        `/mapping/configure?uploadId=${uploadId}&contractType=${contractTypeParam}${portfolioSuffix}${queueSuffix}`
      );
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Suppress flash while the redirect is in flight
  if (portfolioId && contractTypeParam) {
    return <div className="card" style={{ padding: "24px" }}>Loading next file mapping…</div>;
  }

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

        {isPreviewOnlySelection && (
          <div className="card stack" style={{ borderColor: "var(--warning)", background: "rgba(234, 88, 12, 0.06)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="badge draft" title={previewTooltip}>Preview Only</span>
              <p className="text-sm" style={{ margin: 0, color: "var(--muted)" }}>
                Mapping is available for PAM only. Continue with PAM to configure mappings, or return home.
              </p>
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
          <Link className="button secondary" href={portfolioId ? `/upload?mode=portfolio&portfolioId=${portfolioId}` : "/upload"}>
            Previous
          </Link>
          {uploadId && !isPreviewOnlySelection && (
            <Link className="button" href={nextHref}>
              Continue to Mapping
            </Link>
          )}
          {uploadId && isPreviewOnlySelection && (
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "flex-end" }}>
              <Link className="button" href={continueWithPamHref}>
                Continue with PAM
              </Link>
              <Link className="button secondary" href="/">
                Return to Home
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MappingPage() {
  return (
    <Suspense fallback={<div className="card">Loading mapping page...</div>}>
      <MappingPageContent />
    </Suspense>
  );
}
