import { NextRequest, NextResponse } from "next/server";

import { mapRowToPamAttributes, normalizeDate, normalizeInterestRate } from "@/lib/actus/pam";
import { validatePam, validatePamForActusNative } from "@/lib/validation";
import { exportPamContract, ExportMode } from "@/lib/actus/export";
import { createActusContract, getMappingById, getUpload } from "@/lib/persistence";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { uploadId, mappingId, contractType, mode = "simple" } = body ?? {};

  if (!uploadId || !mappingId) {
    return NextResponse.json({ error: "uploadId and mappingId are required" }, { status: 400 });
  }

  if (contractType && contractType !== "PAM") {
    return NextResponse.json({ error: "Only PAM export is supported" }, { status: 400 });
  }

  // Validate export mode
  const exportMode = mode as ExportMode;
  if (exportMode !== "simple" && exportMode !== "actus-native") {
    return NextResponse.json(
      { error: `Invalid export mode: "${mode}". Must be "simple" or "actus-native"` },
      { status: 400 }
    );
  }

  const upload = await getUpload(uploadId);
  const mapping = await getMappingById(mappingId);

  if (!upload || !mapping) {
    return NextResponse.json({ error: "Upload or mapping not found" }, { status: 404 });
  }

  const sampleRow = upload.sampleRows[0] ?? {};
  const mapped = mapRowToPamAttributes(sampleRow, mapping.attributeMappings);
  const normalized = normalizeMappedAttributes(mapped, exportMode);

  // Choose validation based on export mode
  let issues;
  if (exportMode === "actus-native") {
    issues = validatePamForActusNative(normalized);
  } else {
    issues = validatePam(normalized);
  }

  if (issues.length > 0) {
    return NextResponse.json(
      { error: "Validation errors", validation: { ok: false, errors: issues } },
      { status: 422 }
    );
  }

  try {
    // Export in requested mode
    const payload = exportPamContract(normalized as Record<string, string>, exportMode);
    const contractId = crypto.randomUUID();

    await createActusContract({
      id: contractId,
      uploadId,
      mappingId,
      contractType: "PAM",
      payload: payload as unknown as Record<string, unknown>,
    });

    return NextResponse.json({ 
      contractId, 
      payload,
      exportMode,
      message: exportMode === "actus-native" 
        ? "Contract exported in ACTUS native format (ACTUS Service compatible)"
        : "Contract exported in simple human-readable format",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Export failed: ${message}` },
      { status: 400 }
    );
  }
}

function normalizeMappedAttributes(
  attributes: Partial<Record<string, string>>,
  exportMode: ExportMode
): Partial<Record<string, string>> {
  const normalized: Partial<Record<string, string>> = { ...attributes };

  if (attributes.initialExchangeDate) {
    const normalizedDate = normalizeDate(attributes.initialExchangeDate);
    normalized.initialExchangeDate = exportMode === "actus-native"
      ? toActusTimestamp(normalizedDate)
      : normalizedDate;
  }

  if (attributes.maturityDate) {
    const normalizedDate = normalizeDate(attributes.maturityDate);
    normalized.maturityDate = exportMode === "actus-native"
      ? toActusTimestamp(normalizedDate)
      : normalizedDate;
  }

  if (attributes.nominalInterestRate) {
    const normalizedRate = normalizeInterestRate(attributes.nominalInterestRate);
    if (normalizedRate) {
      normalized.nominalInterestRate = normalizedRate;
    }
  }

  return normalized;
}

function toActusTimestamp(dateStr: string): string {
  if (!dateStr) return "";
  return dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`;
}
