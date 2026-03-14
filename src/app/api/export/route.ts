import { NextRequest, NextResponse } from "next/server";

import { PamAttributeKey, mapRowToPamAttributes, normalizePamAttributes } from "@/lib/actus/pam";
import { mapOptionalPamAttributes, normalizeOptionalPamAttributes } from "@/lib/actus/optionalAttributes";
import { ValidationIssue, validatePam, validatePamForActusNative, validatePamOptionalAttributes } from "@/lib/validation";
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

  const rows = upload.sampleRows ?? [];
  const exportTimestamp = Date.now();
  const contracts: Record<string, unknown>[] = [];
  const validationErrors: PortfolioValidationError[] = [];

  for (const [index, row] of rows.entries()) {
    const mapped = mapRowToPamAttributes(row, mapping.attributeMappings);
    const mappedOptional = mapOptionalPamAttributes(row, mapping.optionalMappings);
    const normalized = normalizePamAttributes(mapped, {
      actusNativeDates: exportMode === "actus-native",
    });
    const normalizedOptional = normalizeOptionalPamAttributes(mappedOptional, {
      actusNativeDates: exportMode === "actus-native",
    });

    const issues = exportMode === "actus-native"
      ? validatePamForActusNative(normalized)
      : validatePam(normalized);
    const optionalWarnings = validatePamOptionalAttributes(normalizedOptional);

    if (issues.length > 0) {
      validationErrors.push({
        rowIndex: index + 1,
        contractIdentifier: buildPortfolioContractIdentifier(
          normalized.contractType ?? "PAM",
          normalized.contractRole ?? "UNKNOWN",
          exportTimestamp,
          index + 1
        ),
        errors: issues,
        warnings: optionalWarnings,
      });
      continue;
    }

    try {
      const contractIdentifier = buildPortfolioContractIdentifier(
        normalized.contractType ?? "PAM",
        normalized.contractRole ?? "UNKNOWN",
        exportTimestamp,
        index + 1
      );
      const payload = exportPamContract(
        normalized as Record<PamAttributeKey, string>,
        exportMode,
        contractIdentifier
      );
      const payloadWithOptional = {
        ...payload,
        ...normalizedOptional,
      };

      await createActusContract({
        id: crypto.randomUUID(),
        uploadId,
        mappingId,
        contractType: "PAM",
        payload: payloadWithOptional as Record<string, unknown>,
      });

      contracts.push(payloadWithOptional);
    } catch (err) {
      validationErrors.push({
        rowIndex: index + 1,
        contractIdentifier: buildPortfolioContractIdentifier(
          normalized.contractType ?? "PAM",
          normalized.contractRole ?? "UNKNOWN",
          exportTimestamp,
          index + 1
        ),
        errors: [{
          field: "contractType",
          message: err instanceof Error ? err.message : "Unknown export error",
        }],
        warnings: optionalWarnings,
      });
    }
  }

  return NextResponse.json({
    contractsGenerated: contracts.length,
    validationErrors,
    contracts,
    exportMode,
    message:
      exportMode === "actus-native"
        ? "Portfolio exported in ACTUS native format (ACTUS Service compatible)"
        : "Portfolio exported in simple human-readable format",
  });
}

type PortfolioValidationError = {
  rowIndex: number;
  contractIdentifier: string;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
};

function buildPortfolioContractIdentifier(
  contractType: string,
  contractRole: string,
  exportTimestamp: number,
  rowIndex: number
): string {
  return `${contractType}_${contractRole}_${exportTimestamp}_${rowIndex}`;
}
