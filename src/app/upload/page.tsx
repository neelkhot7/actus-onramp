"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";

type UploadResponse = {
  uploadId: string;
  portfolioId?: string | null;
  fileType: string;
  columns: string[];
  sampleRows: Record<string, string>[];
  totalRows: number;
};

type PortfolioSummary = {
  id: string;
  name: string;
  description?: string | null;
};

type PortfolioResponse = {
  portfolios: PortfolioSummary[];
};

function getInitialUploadContext(): {
  mode: "individual" | "portfolio";
  portfolioMode: "new" | "existing";
  portfolioId: string;
} {
  if (typeof window === "undefined") {
    return {
      mode: "individual",
      portfolioMode: "new",
      portfolioId: "",
    };
  }

  const params = new URLSearchParams(window.location.search);
  const queryPortfolioId = params.get("portfolioId") ?? "";
  const requestedMode = params.get("mode");

  if (queryPortfolioId) {
    return {
      mode: "portfolio",
      portfolioMode: "existing",
      portfolioId: queryPortfolioId,
    };
  }

  return {
    mode: requestedMode === "portfolio" ? "portfolio" : "individual",
    portfolioMode: "new",
    portfolioId: "",
  };
}

export default function UploadPage() {
  const initialContext = getInitialUploadContext();
  const [mode, setMode] = useState<"individual" | "portfolio">(initialContext.mode);
  const [file, setFile] = useState<File | null>(null);
  const [portfolios, setPortfolios] = useState<PortfolioSummary[]>([]);
  const [selectedPortfolioId, setSelectedPortfolioId] = useState<string>(initialContext.portfolioId);
  const [portfolioMode, setPortfolioMode] = useState<"new" | "existing">(initialContext.portfolioMode);
  const [portfolioName, setPortfolioName] = useState("");
  const [portfolioDescription, setPortfolioDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UploadResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPortfolios = async () => {
      const res = await fetch("/api/portfolio");
      if (!res.ok) {
        return;
      }

      const data = (await res.json()) as PortfolioResponse;
      setPortfolios(data.portfolios);
    };

    fetchPortfolios();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);

    const body = new FormData();
    body.append("file", file);

    if (mode === "portfolio") {
      let portfolioId = selectedPortfolioId;

      if (portfolioMode === "new") {
        const createPortfolioRes = await fetch("/api/portfolio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: portfolioName,
            description: portfolioDescription,
          }),
        });

        if (!createPortfolioRes.ok) {
          const failure = await createPortfolioRes.json().catch(() => null);
          setLoading(false);
          setError(failure?.error ?? "Could not create portfolio.");
          return;
        }

        const createdPortfolio = (await createPortfolioRes.json()) as PortfolioSummary;
        portfolioId = createdPortfolio.id;
        setSelectedPortfolioId(createdPortfolio.id);
        setPortfolios((prev) => [createdPortfolio, ...prev]);
      }

      if (!portfolioId) {
        setLoading(false);
        setError("Choose an existing portfolio or create a new one.");
        return;
      }

      body.append("portfolioId", portfolioId);
    }

    const res = await fetch("/api/csv", {
      method: "POST",
      body,
    });

    if (!res.ok) {
      const failure = await res.json().catch(() => null);
      setLoading(false);
      setError(failure?.error ?? "Upload failed. Please confirm the file is well-formed.");
      return;
    }

    const data = (await res.json()) as UploadResponse;
    setResult(data);
    setLoading(false);
  };

  return (
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 1: Start with a Portfolio or a Single File</h2>
            <p className="text-sm">Choose whether this upload belongs to a reusable portfolio or is a one-off analysis. CSV, XLSX, and JSON are all supported.</p>
          </div>
        </div>
        <form className="stack gap-md" onSubmit={handleSubmit}>
          <div className="radio-group contract-type-grid">
            <label className="radio-option">
              <input
                type="radio"
                name="workflowMode"
                value="individual"
                checked={mode === "individual"}
                onChange={() => setMode("individual")}
              />
              <div>
                <div style={{ fontWeight: 600, marginBottom: "4px" }}>Analyze Individual File</div>
                <div className="text-sm">Use the existing one-upload workflow for a single contract batch.</div>
              </div>
            </label>
            <label className="radio-option">
              <input
                type="radio"
                name="workflowMode"
                value="portfolio"
                checked={mode === "portfolio"}
                onChange={() => setMode("portfolio")}
              />
              <div>
                <div style={{ fontWeight: 600, marginBottom: "4px" }}>Create or Continue Portfolio</div>
                <div className="text-sm">Group multiple upload batches into one portfolio-level ACTUS export.</div>
              </div>
            </label>
          </div>

          {mode === "portfolio" && (
            <div className="card stack gap-md" style={{ background: "#f8fafc" }}>
              <div>
                <h3 style={{ marginBottom: "4px" }}>Portfolio Setup</h3>
                <p className="text-sm" style={{ marginBottom: 0 }}>Create a new portfolio or upload another batch into an existing one.</p>
              </div>

              <div className="radio-group" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                <label className="radio-option">
                  <input
                    type="radio"
                    name="portfolioMode"
                    value="new"
                    checked={portfolioMode === "new"}
                    onChange={() => setPortfolioMode("new")}
                  />
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: "4px" }}>Create Portfolio</div>
                    <div className="text-sm">Start a named portfolio and attach this upload to it.</div>
                  </div>
                </label>
                <label className="radio-option">
                  <input
                    type="radio"
                    name="portfolioMode"
                    value="existing"
                    checked={portfolioMode === "existing"}
                    onChange={() => setPortfolioMode("existing")}
                  />
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: "4px" }}>Use Existing Portfolio</div>
                    <div className="text-sm">Add another contract batch to a portfolio you already created.</div>
                  </div>
                </label>
              </div>

              {portfolioMode === "new" ? (
                <div className="field-grid">
                  <div>
                    <label htmlFor="portfolio-name">Portfolio Name</label>
                    <input
                      id="portfolio-name"
                      type="text"
                      value={portfolioName}
                      onChange={(e) => setPortfolioName(e.target.value)}
                      placeholder="Commercial Loan Book Q1"
                    />
                  </div>
                  <div>
                    <label htmlFor="portfolio-description">Description</label>
                    <textarea
                      id="portfolio-description"
                      rows={3}
                      value={portfolioDescription}
                      onChange={(e) => setPortfolioDescription(e.target.value)}
                      placeholder="Sample corporate lending portfolio"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="portfolio-select">Choose Portfolio</label>
                  <select
                    id="portfolio-select"
                    value={selectedPortfolioId}
                    onChange={(e) => setSelectedPortfolioId(e.target.value)}
                  >
                    <option value="">Select portfolio</option>
                    {portfolios.map((portfolio) => (
                      <option key={portfolio.id} value={portfolio.id}>
                        {portfolio.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="csv-file" style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>Select Data File</label>
            <input
              id="csv-file"
              type="file"
              accept=".csv,.xlsx,.json,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              style={{ padding: "16px", borderRadius: "10px", border: "2px dashed var(--border)", cursor: "pointer" }}
            />
            {file && <p className="text-sm" style={{ marginTop: "6px", color: "var(--success)" }}>✓ Selected: {file.name}</p>}
          </div>
          <button className="button" type="submit" disabled={!file || loading} style={{ width: "100%" }}>
            {loading ? "Parsing File..." : mode === "portfolio" ? "Create Portfolio & Upload" : "Upload & Preview"}
          </button>
        </form>
        {error && <p className="text-error" style={{ fontWeight: "600", marginTop: "12px" }}>⚠️ {error}</p>}
      </div>

      {result && (
        <div className="card stack gap-md">
          <div>
            <h3>Data Preview</h3>
            <p className="text-sm">{result.columns.length} columns · {result.totalRows} rows · {result.fileType.toUpperCase()} source</p>
            {result.portfolioId && (
              <p className="text-sm" style={{ marginTop: "6px" }}>
                Attached to portfolio. You can keep uploading more batches into the same dashboard later.
              </p>
            )}
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {result.columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.sampleRows.map((row, idx) => (
                  <tr key={idx}>
                    {result.columns.map((col) => (
                      <td key={col}>{row[col]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: "12px", justifyContent: "space-between" }}>
            <Link className="button secondary" href="/upload">
              Choose Different File
            </Link>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "flex-end" }}>
              {result.portfolioId && (
                <Link className="button secondary" href={`/portfolio/${result.portfolioId}`}>
                  View Portfolio
                </Link>
              )}
              <Link className="button" href={`/mapping?uploadId=${result.uploadId}${result.portfolioId ? `&portfolioId=${result.portfolioId}` : ""}`}>
              Continue to Select Contract Types →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}