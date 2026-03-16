"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import WorkflowProgress from "@/components/WorkflowProgress";

type UploadResponse = {
  uploadId: string;
  portfolioId?: string | null;
  fileType: string;
  filename?: string;
  columns: string[];
  sampleRows: Record<string, string>[];
  totalRows: number;
  uploads?: Array<{
    uploadId: string;
    fileType: string;
    filename: string;
    columns: string[];
    sampleRows: Record<string, string>[];
    totalRows: number;
  }>;
  totalFiles?: number;
};

type PortfolioSummary = {
  id: string;
  name: string;
  description?: string | null;
};

type PortfolioResponse = {
  portfolios: PortfolioSummary[];
};

type DemoInput = {
  fileName: string;
  label: string;
  description: string;
};

type DemoPreview = {
  fileName: string;
  columns: string[];
  sampleRows: Record<string, string>[];
  totalRows: number;
};

const DEMO_INPUTS: DemoInput[] = [
  {
    fileName: "actus_dataset_50_rows.csv",
    label: "Use Demo (50 rows)",
    description:
      "Compact sample file for quick end-to-end walkthroughs of upload, mapping, validation, and export.",
  },
  {
    fileName: "actus_dataset_1200_rows.csv",
    label: "Use Demo (1,200 rows)",
    description:
      "Balanced PAM dataset with optional ACTUS attributes for fast trial runs and validation walkthroughs.",
  },
  {
    fileName: "actus_dataset_8000_rows.csv",
    label: "Use Demo (8,000 rows)",
    description:
      "Large-scale portfolio-style input to test mapping consistency and simulation throughput.",
  },
];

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
  const [files, setFiles] = useState<File[]>([]);
  const [portfolios, setPortfolios] = useState<PortfolioSummary[]>([]);
  const [selectedPortfolioId, setSelectedPortfolioId] = useState<string>(initialContext.portfolioId);
  const [portfolioMode, setPortfolioMode] = useState<"new" | "existing">(initialContext.portfolioMode);
  const [portfolioName, setPortfolioName] = useState("");
  const [portfolioDescription, setPortfolioDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState("Preparing upload...");
  const [result, setResult] = useState<UploadResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedDemoFiles, setSelectedDemoFiles] = useState<string[]>([]);
  const [demoPreview, setDemoPreview] = useState<DemoPreview | null>(null);
  const [loadingDemoPreview, setLoadingDemoPreview] = useState<string | null>(null);

  const handleDemoSelect = async (demo: DemoInput) => {
    setError(null);

    try {
      const response = await fetch(`/api/demo-files/${encodeURIComponent(demo.fileName)}`);
      if (!response.ok) {
        throw new Error(`Unable to load ${demo.fileName}`);
      }

      const blob = await response.blob();
      const demoFile = new File([blob], demo.fileName, {
        type: "text/csv",
      });

      if (mode === "portfolio") {
        setFiles((current) => {
          if (current.some((file) => file.name === demoFile.name)) {
            return current;
          }
          return [...current, demoFile];
        });
      } else {
        setFiles([demoFile]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load demo file.");
    }
  };

  const handleDemoToggle = (fileName: string) => {
    setSelectedDemoFiles((current) =>
      current.includes(fileName)
        ? current.filter((item) => item !== fileName)
        : [...current, fileName]
    );
  };

  const handleAddSelectedDemoFiles = async () => {
    const demosToAdd = DEMO_INPUTS.filter((demo) => selectedDemoFiles.includes(demo.fileName));
    if (demosToAdd.length === 0) {
      return;
    }

    for (const demo of demosToAdd) {
      // Reuse single-file loader so both individual and portfolio handling remain consistent.
      await handleDemoSelect(demo);
    }
  };

  const handleOpenDemoPreview = async (demo: DemoInput) => {
    setError(null);
    setLoadingDemoPreview(demo.fileName);

    try {
      const response = await fetch(
        `/api/demo-files/${encodeURIComponent(demo.fileName)}?view=preview`
      );
      if (!response.ok) {
        throw new Error(`Unable to preview ${demo.fileName}`);
      }

      const preview = (await response.json()) as DemoPreview;
      setDemoPreview(preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not preview demo file.");
    } finally {
      setLoadingDemoPreview(null);
    }
  };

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
    if (files.length === 0) return;
    setLoading(true);
    setUploadProgress(5);
    setUploadStatus("Preparing upload...");
    setError(null);
    setResult(null);

    const body = new FormData();
    if (mode === "portfolio") {
      files.forEach((file) => body.append("files", file));
    } else {
      body.append("file", files[0]);
    }

    if (mode === "portfolio") {
      let portfolioId = selectedPortfolioId;

      if (portfolioMode === "new") {
        setUploadProgress(12);
        setUploadStatus("Creating portfolio...");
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

    try {
      setUploadProgress((prev) => Math.max(prev, 20));
      setUploadStatus("Uploading files...");
      const data = await uploadWithLiveProgress(body, setUploadProgress, setUploadStatus);
      setUploadProgress(100);
      setUploadStatus("Preview ready.");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Please confirm the file is well-formed.");
    } finally {
      setLoading(false);
    }
  };

  const resolvedUploads = result
    ? result.uploads && result.uploads.length > 0
      ? result.uploads
      : [{
          uploadId: result.uploadId,
          fileType: result.fileType,
          filename: result.filename ?? "Uploaded file",
          columns: result.columns,
          sampleRows: result.sampleRows,
          totalRows: result.totalRows,
        }]
    : [];

  const primaryUpload = resolvedUploads[0];
  const uploadQueue = resolvedUploads.map((upload) => upload.uploadId).join(",");
  const queueSuffix = uploadQueue ? `&queue=${encodeURIComponent(uploadQueue)}` : "";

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
              multiple={mode === "portfolio"}
              accept=".csv,.xlsx,.json,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                const selected = Array.from(e.target.files ?? []);
                setFiles(mode === "portfolio" ? selected : selected.slice(0, 1));
              }}
              style={{ padding: "16px", borderRadius: "10px", border: "2px dashed var(--border)", cursor: "pointer" }}
            />
            <div className="stack" style={{ gap: "8px", marginTop: "10px" }}>
              <p className="text-sm" style={{ margin: 0 }}>Or use demo input:</p>
              {mode === "portfolio" ? (
                <>
                  <div className="stack" style={{ gap: "8px" }}>
                    {DEMO_INPUTS.map((demo) => (
                      <label
                        key={`${demo.fileName}-checkbox`}
                        style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedDemoFiles.includes(demo.fileName)}
                          onChange={() => handleDemoToggle(demo.fileName)}
                        />
                        <span>
                          <strong>{demo.label}</strong> <span className="text-sm">({demo.fileName})</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => void handleAddSelectedDemoFiles()}
                    disabled={selectedDemoFiles.length === 0}
                    style={{ alignSelf: "flex-start" }}
                  >
                    Add Selected Demo Files
                  </button>
                </>
              ) : (
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {DEMO_INPUTS.map((demo) => (
                    <button
                      key={demo.fileName}
                      type="button"
                      className="button secondary"
                      onClick={() => void handleDemoSelect(demo)}
                    >
                      {demo.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="stack" style={{ gap: "4px" }}>
                {DEMO_INPUTS.map((demo) => (
                  <div
                    key={`${demo.fileName}-desc`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "12px",
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <p className="text-sm" style={{ margin: 0 }}>
                      <strong>{demo.fileName}</strong>: {demo.description}
                    </p>
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() => void handleOpenDemoPreview(demo)}
                      disabled={loadingDemoPreview === demo.fileName}
                    >
                      {loadingDemoPreview === demo.fileName ? "Loading Preview..." : "Preview"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            {files.length > 0 && (
              <p className="text-sm" style={{ marginTop: "6px", color: "var(--success)" }}>
                ✓ Selected {files.length} file{files.length === 1 ? "" : "s"}: {files.map((file) => file.name).join(", ")}
              </p>
            )}
          </div>
          <button className="button" type="submit" disabled={files.length === 0 || loading} style={{ width: "100%" }}>
            {loading
              ? "Parsing File(s)..."
              : mode === "portfolio"
                ? `Create Portfolio & Upload ${files.length || ""} File${files.length === 1 ? "" : "s"}`.trim()
                : "Upload & Preview"}
          </button>
          {loading && (
            <WorkflowProgress
              activeStage="upload"
              busy
              percent={uploadProgress}
              message={uploadStatus}
            />
          )}
        </form>
        {error && <p className="text-error" style={{ fontWeight: "600", marginTop: "12px" }}>⚠️ {error}</p>}
      </div>

      {demoPreview && (
        <div className="card stack gap-md">
          <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
            <div>
              <h3 style={{ marginBottom: "4px" }}>Demo File Preview</h3>
              <p className="text-sm" style={{ margin: 0 }}>
                {demoPreview.fileName} · {demoPreview.totalRows} total rows · showing first {demoPreview.sampleRows.length}
              </p>
            </div>
            <button type="button" className="button secondary" onClick={() => setDemoPreview(null)}>
              Close Preview
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {demoPreview.columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {demoPreview.sampleRows.map((row, idx) => (
                  <tr key={`${demoPreview.fileName}-row-${idx}`}>
                    {demoPreview.columns.map((col) => (
                      <td key={`${demoPreview.fileName}-${idx}-${col}`}>{row[col]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {result && (
        <div className="card stack gap-md">
          <div>
            <h3>Data Preview</h3>
            <p className="text-sm">
              {resolvedUploads.length} upload batch{resolvedUploads.length === 1 ? "" : "es"} accepted
              {primaryUpload ? ` · ${primaryUpload.columns.length} columns in first file` : ""}
            </p>
            {result.portfolioId && (
              <p className="text-sm" style={{ marginTop: "6px" }}>
                Attached to portfolio. You can keep uploading more batches into the same dashboard later.
              </p>
            )}
          </div>

          {mode === "portfolio" && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Type</th>
                    <th>Rows</th>
                    <th>Columns</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {resolvedUploads.map((upload) => (
                    <tr key={upload.uploadId}>
                      <td>{upload.filename}</td>
                      <td>{upload.fileType.toUpperCase()}</td>
                      <td>{upload.totalRows}</td>
                      <td>{upload.columns.length}</td>
                      <td>
                        <Link
                          className="button secondary"
                          href={`/mapping?uploadId=${upload.uploadId}${result.portfolioId ? `&portfolioId=${result.portfolioId}` : ""}${queueSuffix}`}
                        >
                          Map This File
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {primaryUpload && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {primaryUpload.columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {primaryUpload.sampleRows.map((row, idx) => (
                  <tr key={idx}>
                    {primaryUpload.columns.map((col) => (
                      <td key={col}>{row[col]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
          <div style={{ display: "flex", gap: "12px", justifyContent: "space-between" }}>
            <Link className="button secondary" href="/upload">
              Choose Different File(s)
            </Link>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "flex-end" }}>
              {result.portfolioId && (
                <Link className="button secondary" href={`/portfolio/${result.portfolioId}`}>
                  View Portfolio
                </Link>
              )}
              {primaryUpload && (
                <Link
                  className="button"
                  href={`/mapping?uploadId=${primaryUpload.uploadId}${result.portfolioId ? `&portfolioId=${result.portfolioId}` : ""}${queueSuffix}`}
                >
                  {mode === "portfolio" ? "Continue with First File →" : "Continue to Mapping"}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function uploadWithLiveProgress(
  formData: FormData,
  setProgress: (value: number) => void,
  setStatus: (value: string) => void
): Promise<UploadResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/csv");

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) {
        return;
      }

      // Reserve the final 10% for server-side parsing and preview generation.
      const uploadPercent = Math.round((event.loaded / event.total) * 90);
      setProgress(Math.max(20, uploadPercent));
      setStatus("Uploading files...");
    };

    xhr.onload = () => {
      setProgress(95);
      setStatus("Parsing and generating preview...");

      const payload = safeParseJson(xhr.responseText);
      const errorMessage = extractErrorMessage(payload);

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload as UploadResponse);
        return;
      }

      reject(new Error(errorMessage ?? "Upload failed. Please confirm the file is well-formed."));
    };

    xhr.onerror = () => {
      reject(new Error("Network error during upload."));
    };

    xhr.send(formData);
  });
}

function safeParseJson(raw: string | null | undefined): unknown {
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function extractErrorMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const maybeError = (payload as { error?: unknown }).error;
  return typeof maybeError === "string" ? maybeError : null;
}