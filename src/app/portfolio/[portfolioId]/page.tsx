"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { ExportMode } from "@/lib/actus/export";

function getInitialPortfolioId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  const path = window.location.pathname.split("/");
  return path[path.length - 1] ?? null;
}

type PortfolioDashboardResponse = {
  id: string;
  portfolioIdentifier: string;
  name: string;
  description?: string | null;
  createdAt: string;
  totalUploads: number;
  totalContracts: number;
  totalPrincipal: number;
  currencyMix: Array<{
    currency: string;
    contractCount: number;
    principal: number;
    share: number;
  }>;
  uploads: Array<{
    id: string;
    filename: string;
    fileType: string;
    rowCount: number;
    createdAt: string;
    hasMapping: boolean;
    latestMappingId: string | null;
    contractCount: number;
  }>;
};

type ExportResponse = {
  portfolioId?: string | null;
  portfolioIdentifier: string;
  generatedBy: string;
  generatedAt: string;
  exportMode?: ExportMode;
  contractsGenerated: number;
  sourceUploads?: number;
  contracts: Record<string, unknown>[];
  validationErrors: Array<{
    rowIndex: number;
    contractIdentifier: string;
    filename?: string;
    errors: { field: string; message: string }[];
  }>;
};

export default function PortfolioPage() {
  const [portfolioId] = useState<string | null>(getInitialPortfolioId());
  const [portfolio, setPortfolio] = useState<PortfolioDashboardResponse | null>(null);
  const [exportMode, setExportMode] = useState<ExportMode>("actus-native");
  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");

  useEffect(() => {
    if (!portfolioId) {
      return;
    }

    const fetchPortfolio = async () => {
      setLoading(true);
      const res = await fetch(`/api/portfolio/${portfolioId}`);
      if (!res.ok) {
        const failure = await res.json().catch(() => null);
        setError(failure?.error ?? "Could not load portfolio.");
        setLoading(false);
        return;
      }

      const data = (await res.json()) as PortfolioDashboardResponse;
      setPortfolio(data);
      setLoading(false);
    };

    fetchPortfolio();
  }, [portfolioId]);

  const exportPortfolio = async () => {
    if (!portfolioId) {
      return;
    }

    setExporting(true);
    setError(null);

    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portfolioId, mode: exportMode }),
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setError(payload?.error ?? "Portfolio export failed.");
      setExporting(false);
      return;
    }

    setExportResult(payload as ExportResponse);
    setExporting(false);
  };

  const downloadJson = () => {
    if (!exportResult) {
      return;
    }

    const blob = new Blob([JSON.stringify(buildPortfolioPayload(exportResult), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${exportResult.portfolioIdentifier.toLowerCase()}-${exportMode}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = async () => {
    if (!exportResult) {
      return;
    }

    await navigator.clipboard.writeText(JSON.stringify(buildPortfolioPayload(exportResult), null, 2));
    setCopyState("copied");
    window.setTimeout(() => setCopyState("idle"), 1500);
  };

  if (loading) {
    return <div className="card">Loading portfolio...</div>;
  }

  if (!portfolio) {
    return <div className="card">{error ?? "Portfolio not found."}</div>;
  }

  return (
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h1>{portfolio.name}</h1>
            <p className="text-sm" style={{ marginBottom: 0 }}>
              {portfolio.description || "Portfolio workspace for uploads, mappings, and ACTUS exports."}
            </p>
          </div>
          <span className="badge">{portfolio.portfolioIdentifier}</span>
        </div>

        <div className="field-grid">
          <DashboardMetric label="Contracts" value={String(portfolio.totalContracts)} />
          <DashboardMetric label="Uploads" value={String(portfolio.totalUploads)} />
          <DashboardMetric label="Total Principal" value={formatCurrencyValue(primaryCurrency(portfolio), portfolio.totalPrincipal)} />
          <DashboardMetric label="Created" value={new Date(portfolio.createdAt).toLocaleDateString()} />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
          <Link className="button" href={`/upload?mode=portfolio&portfolioId=${portfolio.id}`}>
            Upload More Contracts
          </Link>
          <button className="button secondary" onClick={exportPortfolio} disabled={exporting}>
            {exporting ? "Exporting Portfolio..." : "Export ACTUS Portfolio"}
          </button>
        </div>

        <div className="radio-group export-mode-grid">
          <label className="radio-option">
            <input
              type="radio"
              name="portfolioExportMode"
              value="actus-native"
              checked={exportMode === "actus-native"}
              onChange={() => setExportMode("actus-native")}
            />
            <div>
              <div style={{ fontWeight: 600, marginBottom: "2px" }}>ACTUS Native</div>
              <div className="text-sm">Institution-ready export with ACTUS-native serialization.</div>
            </div>
          </label>
          <label className="radio-option">
            <input
              type="radio"
              name="portfolioExportMode"
              value="simple"
              checked={exportMode === "simple"}
              onChange={() => setExportMode("simple")}
            />
            <div>
              <div style={{ fontWeight: 600, marginBottom: "2px" }}>Simple</div>
              <div className="text-sm">Readable export for review and QA.</div>
            </div>
          </label>
        </div>

        {portfolio.currencyMix.length > 0 && (
          <div className="stack gap-sm">
            <h3 style={{ marginBottom: 0 }}>Currency Mix</h3>
            <div className="pill-list">
              {portfolio.currencyMix.map((entry) => (
                <span key={entry.currency} className="pill">
                  {entry.currency} {entry.share}%
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="card stack gap-md">
        <h3 style={{ marginBottom: 0 }}>Uploaded Contract Batches</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>File</th>
                <th>Type</th>
                <th>Rows</th>
                <th>Mapping</th>
                <th>Contracts Saved</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {portfolio.uploads.map((upload) => (
                <tr key={upload.id}>
                  <td>{upload.filename}</td>
                  <td>{upload.fileType.toUpperCase()}</td>
                  <td>{upload.rowCount}</td>
                  <td>{upload.hasMapping ? "Saved" : "Missing"}</td>
                  <td>{upload.contractCount}</td>
                  <td>
                    <Link className="button secondary" href={`/mapping?uploadId=${upload.id}&portfolioId=${portfolio.id}`}>
                      {upload.hasMapping ? "Review Mapping" : "Map Upload"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {exportResult && (
        <div className="card stack gap-md" style={{ borderColor: "var(--success)" }}>
          <div>
            <h3 style={{ color: "var(--success)", marginBottom: "4px" }}>Portfolio Export Ready</h3>
            <p className="text-sm" style={{ marginBottom: 0 }}>
              {exportResult.contractsGenerated} contracts across {exportResult.sourceUploads ?? 0} upload batch(es).
            </p>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
            <button className="button" onClick={downloadJson}>Download JSON</button>
            <button className={`button secondary ${copyState === "copied" ? "copied-feedback" : ""}`} onClick={copyToClipboard}>
              {copyState === "copied" ? "Copied" : "Copy to Clipboard"}
            </button>
          </div>
          <pre
            style={{
              background: "#0f172a",
              color: "#e2e8f0",
              padding: "16px",
              borderRadius: "12px",
              overflowX: "auto",
              fontSize: "12px",
              lineHeight: "1.5",
              maxHeight: "420px",
              overflowY: "auto",
            }}
          >
            {JSON.stringify(buildPortfolioPayload(exportResult), null, 2)}
          </pre>
        </div>
      )}

      {error && (
        <div className="card" style={{ borderColor: "var(--error)", color: "var(--error)" }}>
          {error}
        </div>
      )}
    </div>
  );
}

function DashboardMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="card" style={{ padding: "16px", background: "#f8fafc", boxShadow: "none" }}>
      <div className="text-sm">{label}</div>
      <strong>{value}</strong>
    </div>
  );
}

function buildPortfolioPayload(exportResult: ExportResponse) {
  return {
    portfolioIdentifier: exportResult.portfolioIdentifier,
    generatedBy: exportResult.generatedBy,
    generatedAt: exportResult.generatedAt,
    exportMode: exportResult.exportMode,
    contracts: exportResult.contracts,
  };
}

function primaryCurrency(portfolio: PortfolioDashboardResponse): string {
  return portfolio.currencyMix[0]?.currency ?? "USD";
}

function formatCurrencyValue(currency: string, amount: number): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
      notation: amount >= 1000000 ? "compact" : "standard",
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
