"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { PamMapping, pamRequiredAttributes, suggestPamMapping } from "@/lib/actus/pam";
import {
  PAM_OPTIONAL_GROUP_LABELS,
  PAM_OPTIONAL_GROUPS,
  PamOptionalAttributeKey,
  PamOptionalGroupKey,
  PamOptionalMappings,
  suggestPamOptionalMappings,
} from "@/lib/actus/optionalAttributes";
import WorkflowProgress from "@/components/WorkflowProgress";

// Skip static generation for this page since it uses query parameters
export const dynamic = "force-dynamic";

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

const MANUAL_OPTION_VALUE = "__manual__";
const optionalGroupKeys = Object.keys(PAM_OPTIONAL_GROUPS) as PamOptionalGroupKey[];

function toLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (match) => match.toUpperCase())
    .trim();
}

function MappingConfigurePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const uploadId = searchParams.get("uploadId");
  const portfolioId = searchParams.get("portfolioId");
  const queue = searchParams.get("queue");
  const contractType = searchParams.get("contractType") ?? "PAM";

  const [upload, setUpload] = useState<UploadPayload | null>(null);
  const [mapping, setMapping] = useState<PamMapping>({ contractType: searchParams.get("contractType") ?? "PAM" });
  const [optionalMappings, setOptionalMappings] = useState<PamOptionalMappings>({});
  const [enabledOptionalAttributes, setEnabledOptionalAttributes] = useState<
    Partial<Record<PamOptionalAttributeKey, boolean>>
  >({});
  const [showOptionalAttributes, setShowOptionalAttributes] = useState(false);
  const [expandedOptionalGroups, setExpandedOptionalGroups] = useState<Record<PamOptionalGroupKey, boolean>>(
    () =>
      optionalGroupKeys.reduce(
        (acc, key) => ({ ...acc, [key]: false }),
        {} as Record<PamOptionalGroupKey, boolean>
      )
  );
  const [mappingId, setMappingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const [saveStatus, setSaveStatus] = useState("Saving mapping...");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uploadId) return;

    const fetchUpload = async () => {
      // Reset per-upload state so navigating between files in the same session
      // cannot reuse a stale mapping from a previous upload.
      setMappingId(null);
      setError(null);

      const res = await fetch(`/api/csv?uploadId=${uploadId}`);
      if (!res.ok) {
        setError("Could not load upload metadata.");
        return;
      }
      const data = (await res.json()) as UploadPayload;
      setUpload(data);
      setMapping((prev) => {
        const nextRequired = { ...suggestPamMapping(data.columns), contractType: prev.contractType };
        const reservedColumns = Object.entries(nextRequired)
          .filter(([key, value]) => key !== "contractType" && key !== "dayCountConvention" && Boolean(value))
          .map(([, value]) => value as string);
        const suggestedOptional = suggestPamOptionalMappings(data.columns, reservedColumns);

        setOptionalMappings(suggestedOptional);
        setEnabledOptionalAttributes(
          Object.fromEntries(
            Object.keys(suggestedOptional).map((optionalKey) => [optionalKey, true])
          ) as Partial<Record<PamOptionalAttributeKey, boolean>>
        );

        setExpandedOptionalGroups((current) => {
          const next = { ...current };
          Object.entries(PAM_OPTIONAL_GROUPS).forEach(([groupKey, attrs]) => {
            if (attrs.some((attr) => Boolean(suggestedOptional[attr]))) {
              next[groupKey as PamOptionalGroupKey] = true;
            }
          });
          return next;
        });

        return nextRequired;
      });
    };
    fetchUpload();
  }, [uploadId]);

  const sampleRow = useMemo(() => upload?.sampleRows?.[0] ?? null, [upload]);
  const portfolioSuffix = portfolioId ? `&portfolioId=${portfolioId}` : "";
  const queueSuffix = queue ? `&queue=${encodeURIComponent(queue)}` : "";

  const availableColumns = useMemo(() => {
    if (!upload) return {};
    const selectedRequiredValues = Object.values(mapping).filter((v) => v && v !== "PAM");
    const selectedOptionalValues = Object.values(optionalMappings)
      .filter((entry): entry is { source: "column"; value: string } => entry?.source === "column")
      .map((entry) => entry.value);
    const selectedValues = [...selectedRequiredValues, ...selectedOptionalValues];

    const result: Record<string, string[]> = {};

    pamRequiredAttributes.forEach((attr) => {
      const currentValue = mapping[attr.key];
      result[attr.key] = upload.columns.filter(
        (col) => col === currentValue || !selectedValues.includes(col)
      );
    });

    Object.values(PAM_OPTIONAL_GROUPS)
      .flat()
      .forEach((attrKey) => {
        const currentValue = optionalMappings[attrKey]?.source === "column" ? optionalMappings[attrKey]?.value : "";
        result[attrKey] = upload.columns.filter((col) => col === currentValue || !selectedValues.includes(col));
      });

    return result;
  }, [upload, mapping, optionalMappings]);

  const handleSelectChange = (key: string, value: string) => {
    setMapping((prev) => ({ ...prev, [key]: value }));
  };

  const handleOptionalToggle = (key: PamOptionalAttributeKey, enabled: boolean) => {
    setEnabledOptionalAttributes((prev) => ({ ...prev, [key]: enabled }));
    if (!enabled) {
      setOptionalMappings((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleOptionalMappingChange = (key: PamOptionalAttributeKey, value: string) => {
    if (!value) {
      setOptionalMappings((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }

    if (value === MANUAL_OPTION_VALUE) {
      setOptionalMappings((prev) => ({
        ...prev,
        [key]: {
          source: "manual",
          value: prev[key]?.source === "manual" ? prev[key].value : "",
        },
      }));
      return;
    }

    setOptionalMappings((prev) => ({
      ...prev,
      [key]: { source: "column", value },
    }));
  };

  const handleOptionalManualValueChange = (key: PamOptionalAttributeKey, value: string) => {
    setOptionalMappings((prev) => ({
      ...prev,
      [key]: {
        source: "manual",
        value,
      },
    }));
  };

  const handleOptionalGroupToggle = (key: PamOptionalGroupKey, open: boolean) => {
    setExpandedOptionalGroups((prev) => ({ ...prev, [key]: open }));
  };

  const handleSave = async () => {
    if (!uploadId) {
      setError("Upload ID missing in query string.");
      return;
    }
    setSaving(true);
    setSaveProgress(15);
    setSaveStatus("Submitting mapping...");
    setError(null);

    const res = await fetch("/api/mapping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uploadId,
        contractType,
        attributeMappings: mapping,
        optionalMappings: Object.fromEntries(
          Object.entries(optionalMappings).filter(([key, entry]) => {
            const optionalKey = key as PamOptionalAttributeKey;
            if (!enabledOptionalAttributes[optionalKey] || !entry) {
              return false;
            }
            return entry.value.trim() !== "";
          })
        ),
      }),
    });

    if (!res.ok) {
      const failure = await res.json().catch(() => null);
      setSaving(false);
      setError(failure?.error ?? "Could not save mapping.");
      return;
    }

    setSaveProgress(75);
    setSaveStatus("Finalizing mapping...");
    const data = (await res.json()) as MappingResponse;
    setSaveProgress(100);
    setSaveStatus("Mapping saved.");
    setMappingId(data.mappingId);
    router.push(`/validate?uploadId=${uploadId}&mappingId=${data.mappingId}&contractType=${contractType}${portfolioSuffix}${queueSuffix}`);
  };

  return (
    <div className="stack gap-md">
      <div className="card stack gap-md">
        <div className="section-title">
          <div>
            <h2>Step 3: Map Columns to ACTUS Attributes</h2>
            <p className="text-sm">Select which columns from your CSV correspond to each required ACTUS attribute.</p>
          </div>
          {mappingId && (
            <Link className="button" href={`/validate?uploadId=${uploadId}&mappingId=${mappingId}&contractType=${contractType}${portfolioSuffix}${queueSuffix}`}>
              Next: Validate →
            </Link>
          )}
        </div>

        {contractType !== "PAM" && (
          <div className="card stack" style={{ borderColor: "var(--warning)", background: "rgba(234, 88, 12, 0.06)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="badge draft" title={previewTooltip}>Preview Only</span>
              <p className="text-sm" style={{ margin: 0, color: "var(--muted)" }}>
                Mapping, validation, and export are currently enabled for PAM only.
              </p>
            </div>
          </div>
        )}

        {contractType === "PAM" && upload ? (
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
                  </div>
                ))}
            </div>

            <div className="stack" style={{ marginTop: "8px", gap: "12px" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "6px" }}>
                  <h3 style={{ margin: 0 }}>Optional ACTUS Attributes</h3>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={() => setShowOptionalAttributes((prev) => !prev)}
                  >
                    {showOptionalAttributes ? "Collapse" : "Expand"}
                  </button>
                </div>
                <p className="text-sm" style={{ margin: 0 }}>
                  Optional attributes are hidden by default. Enable only the fields you explicitly want to map.
                </p>
              </div>

              {showOptionalAttributes &&
                Object.entries(PAM_OPTIONAL_GROUPS).map(([groupKey, attributes]) => (
                  <details
                    key={groupKey}
                    className="card"
                    open={expandedOptionalGroups[groupKey as PamOptionalGroupKey]}
                    onToggle={(e) =>
                      handleOptionalGroupToggle(
                        groupKey as PamOptionalGroupKey,
                        (e.currentTarget as HTMLDetailsElement).open
                      )
                    }
                    style={{ padding: "12px", background: "#f8fafc" }}
                  >
                    <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                      {PAM_OPTIONAL_GROUP_LABELS[groupKey as keyof typeof PAM_OPTIONAL_GROUP_LABELS]}
                    </summary>
                    <div className="stack" style={{ marginTop: "12px", gap: "12px" }}>
                      {attributes.map((optionalKey) => {
                        const enabled = enabledOptionalAttributes[optionalKey] ?? false;
                        const currentMapping = optionalMappings[optionalKey];
                        const selectValue =
                          currentMapping?.source === "column"
                            ? currentMapping.value
                            : currentMapping?.source === "manual"
                              ? MANUAL_OPTION_VALUE
                              : "";

                        return (
                          <div key={optionalKey} className="stack" style={{ gap: "8px", paddingBottom: "6px" }}>
                            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={(e) => handleOptionalToggle(optionalKey, e.target.checked)}
                              />
                              <span>{toLabel(optionalKey)}</span>
                            </label>

                            {enabled && (
                              <div className="stack" style={{ gap: "8px", paddingLeft: "24px" }}>
                                <select
                                  value={selectValue}
                                  onChange={(e) => handleOptionalMappingChange(optionalKey, e.target.value)}
                                >
                                  <option value="">Select column</option>
                                  {(availableColumns[optionalKey] || []).map((col) => (
                                    <option key={col} value={col}>
                                      {col}
                                    </option>
                                  ))}
                                  <option value={MANUAL_OPTION_VALUE}>Manual override</option>
                                </select>

                                {currentMapping?.source === "manual" && (
                                  <input
                                    type="text"
                                    value={currentMapping.value}
                                    placeholder="Enter explicit ACTUS value"
                                    onChange={(e) => handleOptionalManualValueChange(optionalKey, e.target.value)}
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </details>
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
                      {Object.values(PAM_OPTIONAL_GROUPS)
                        .flat()
                        .filter((optionalKey) => enabledOptionalAttributes[optionalKey])
                        .map((optionalKey) => {
                          const configured = optionalMappings[optionalKey];
                          const previewValue =
                            configured?.source === "manual"
                              ? configured.value
                              : configured?.source === "column"
                                ? sampleRow[configured.value] ?? ""
                                : "";
                          return (
                            <tr key={optionalKey}>
                              <td>{toLabel(optionalKey)}</td>
                              <td>{previewValue}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
              <Link className="button secondary" href={`/mapping?uploadId=${uploadId}&contractType=${contractType}${portfolioSuffix}${queueSuffix}`}>
                Previous
              </Link>
              <button className="button" onClick={handleSave} disabled={saving || !upload}>
                {saving ? "Saving Mapping..." : "Save Mapping"}
              </button>
            </div>
            {saving && (
              <WorkflowProgress
                activeStage="mapping"
                busy
                percent={saveProgress}
                message={saveStatus}
              />
            )}
          </>
        ) : null}

        {!upload && <p className="muted">Upload metadata will load once a valid uploadId is provided.</p>}

        {error && <p style={{ color: "#b91c1c" }}>{error}</p>}

        {mappingId && (
          <Link className="button" href={`/validate?uploadId=${uploadId}&mappingId=${mappingId}&contractType=${contractType}${portfolioSuffix}${queueSuffix}`}>
            Next
          </Link>
        )}
      </div>
    </div>
  );
}

export default function MappingConfigurePage() {
  return (
    <Suspense fallback={<div className="card">Loading mapping configuration...</div>}>
      <MappingConfigurePageContent />
    </Suspense>
  );
}
