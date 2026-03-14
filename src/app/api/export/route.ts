import { NextRequest, NextResponse } from "next/server";

import {
  PamAttributeKey,
  mapRowToPamAttributes,
  normalizeInterestCycle,
  normalizePamAttributes,
  pamRequiredAttributes,
} from "@/lib/actus/pam";
import {
  DEFAULT_CALENDAR,
  mapOptionalPamAttributes,
  normalizeOptionalPamAttributes,
} from "@/lib/actus/optionalAttributes";
import { ValidationIssue, validatePam, validatePamForActusNative, validatePamOptionalAttributes } from "@/lib/validation";
import { exportPamContract, ExportMode } from "@/lib/actus/export";
import { buildPortfolioCashflowSummary } from "@/lib/portfolioCashflows";
import {
  createActusContracts,
  getLatestMappingForUpload,
  getMappingById,
  getPortfolio,
  getUpload,
  getUploadsForPortfolio,
  type MappingRecord,
  type UploadRecord,
} from "@/lib/persistence";
import { buildPortfolioIdentifier } from "@/lib/portfolio";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { uploadId, mappingId, portfolioId, contractType, mode = "simple" } = body ?? {};

  if (!portfolioId && (!uploadId || !mappingId)) {
    return NextResponse.json(
      { error: "Provide portfolioId or both uploadId and mappingId" },
      { status: 400 }
    );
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

  const generatedAt = new Date().toISOString();
  const exportTimestamp = Date.now();
  const contracts: Record<string, unknown>[] = [];
  const contractLineage: ContractLineageRecord[] = [];
  const cashflowContracts: CashflowSummaryInput[] = [];
  const validationErrors: PortfolioValidationError[] = [];
  const defaultedRows: DefaultedValueRecord[] = [];

  let portfolioIdentifier = "";
  let resolvedPortfolioId: string | null = null;
  let sourceUploads = 0;

  if (portfolioId) {
    const portfolio = await getPortfolio(portfolioId);
    if (!portfolio) {
      return NextResponse.json({ error: "Portfolio not found" }, { status: 404 });
    }

    const uploads = await getUploadsForPortfolio(portfolioId);
    if (uploads.length === 0) {
      return NextResponse.json({ error: "Portfolio has no uploads" }, { status: 400 });
    }

    portfolioIdentifier = buildPortfolioIdentifier(portfolio.name, portfolio.id);
    resolvedPortfolioId = portfolio.id;
    sourceUploads = uploads.length;

    const uploadResults = await Promise.all(
      uploads.map(async (upload) => {
        const mapping = await getLatestMappingForUpload(upload.id);

        if (!mapping) {
          const skippedUploadError: PortfolioValidationError = {
            rowIndex: 0,
            contractIdentifier: `UPLOAD_${upload.id.slice(0, 8).toUpperCase()}`,
            uploadId: upload.id,
            filename: upload.filename,
            errors: [
              {
                field: "contractType",
                message: "Upload has no saved mapping and was skipped during portfolio export.",
              },
            ],
            warnings: [],
          };

          return {
            contracts: [],
            contractLineage: [],
            cashflowContracts: [],
            validationErrors: [skippedUploadError],
            defaultedRows: [],
          };
        }

        return exportMappedUpload(upload, mapping, exportMode, exportTimestamp);
      })
    );

    uploadResults.forEach((result) => {
      contracts.push(...result.contracts);
      contractLineage.push(...result.contractLineage);
      cashflowContracts.push(...result.cashflowContracts);
      validationErrors.push(...result.validationErrors);
      defaultedRows.push(...result.defaultedRows);
    });
  } else {
    const upload = await getUpload(uploadId);
    const mapping = await getMappingById(mappingId);

    if (!upload || !mapping) {
      return NextResponse.json({ error: "Upload or mapping not found" }, { status: 404 });
    }

    const portfolio = upload.portfolioId ? await getPortfolio(upload.portfolioId) : null;

    portfolioIdentifier = portfolio
      ? buildPortfolioIdentifier(portfolio.name, portfolio.id)
      : buildPortfolioIdentifier(upload.filename, upload.id);
    resolvedPortfolioId = portfolio?.id ?? null;
    sourceUploads = 1;

    const result = await exportMappedUpload(upload, mapping, exportMode, exportTimestamp);
    contracts.push(...result.contracts);
    contractLineage.push(...result.contractLineage);
    cashflowContracts.push(...result.cashflowContracts);
    validationErrors.push(...result.validationErrors);
    defaultedRows.push(...result.defaultedRows);
  }

  const portfolioCashflowSummary = buildPortfolioCashflowSummary(cashflowContracts);

  return NextResponse.json({
    portfolioId: resolvedPortfolioId,
    portfolioIdentifier,
    generatedBy: "actus-onramp",
    generatedAt,
    sourceUploads,
    contractsGenerated: contracts.length,
    validationErrors,
    contracts,
    contractLineage,
    portfolioCashflowSummary,
    defaultedRows,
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
  uploadId?: string;
  filename?: string;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
};

type CashflowSummaryInput = {
  contractIdentifier: string;
  contractType: string;
  currency: string;
  initialExchangeDate: string;
  maturityDate: string;
  notionalPrincipal: string;
  nominalInterestRate: string;
  cycleOfInterestPayment: string;
};

type LineageField = {
  actusField: PamAttributeKey;
  csvColumn: string;
  sourceValue: string;
};

type ContractLineageRecord = {
  contractIdentifier: string;
  rowIndex: number;
  uploadId: string;
  filename: string;
  fields: LineageField[];
};

type DefaultedValueRecord = {
  rowIndex: number;
  contractIdentifier: string;
  uploadId: string;
  filename: string;
  field: string;
  defaultedTo: string;
  sourceValue: string;
};

function buildPortfolioContractIdentifier(
  contractType: string,
  contractRole: string,
  uploadId: string,
  exportTimestamp: number,
  rowIndex: number
): string {
  return `${contractType}_${contractRole}_${uploadId.slice(0, 8)}_${exportTimestamp}_${rowIndex}`;
}

async function exportMappedUpload(
  upload: UploadRecord,
  mapping: MappingRecord,
  exportMode: ExportMode,
  exportTimestamp: number
): Promise<{
  contracts: Record<string, unknown>[];
  contractLineage: ContractLineageRecord[];
  cashflowContracts: CashflowSummaryInput[];
  validationErrors: PortfolioValidationError[];
  defaultedRows: DefaultedValueRecord[];
}> {
  const contracts: Record<string, unknown>[] = [];
  const contractLineage: ContractLineageRecord[] = [];
  const cashflowContracts: CashflowSummaryInput[] = [];
  const validationErrors: PortfolioValidationError[] = [];
  const defaultedRows: DefaultedValueRecord[] = [];
  const contractsToPersist: Array<{
    id: string;
    uploadId: string;
    mappingId: string;
    contractType: string;
    payload: Record<string, unknown>;
    currency?: string | null;
    notionalPrincipal?: number | null;
  }> = [];
  const rows = upload.sampleRows ?? [];
  const cycleColumnName = mapping.attributeMappings?.cycleOfInterestPayment;

  for (const [index, row] of rows.entries()) {
    const mapped = mapRowToPamAttributes(row, mapping.attributeMappings);
    const mappedOptional = mapOptionalPamAttributes(row, mapping.optionalMappings);
    const normalized = normalizePamAttributes(mapped, {
      actusNativeDates: exportMode === "actus-native",
    });
    const normalizedOptional = normalizeOptionalPamAttributes(mappedOptional, {
      actusNativeDates: exportMode === "actus-native",
    });

    const contractIdentifier = buildPortfolioContractIdentifier(
      normalized.contractType ?? "PAM",
      normalized.contractRole ?? "UNKNOWN",
      upload.id,
      exportTimestamp,
      index + 1
    );
    const issues = exportMode === "actus-native"
      ? validatePamForActusNative(normalized)
      : validatePam(normalized);
    const optionalWarnings = validatePamOptionalAttributes(normalizedOptional);

    const normalizedCurrency = (normalized.currency ?? "").trim().toUpperCase();
    const normalizedSettlementCurrency = (normalizedOptional.settlementCurrency ?? "").trim().toUpperCase();
    if (normalizedCurrency && normalizedSettlementCurrency && normalizedCurrency !== normalizedSettlementCurrency) {
      optionalWarnings.push({
        field: "settlementCurrency",
        message:
          `currency (${normalizedCurrency}) and settlementCurrency (${normalizedSettlementCurrency}) differ. ` +
          "This is valid, but typically requires FX contract handling.",
      });
    }

    const cycleSourceValue = cycleColumnName ? String(row[cycleColumnName] ?? "") : "";
    const cycleWasDefaulted = !normalizeInterestCycle(cycleSourceValue);
    const calendarSourceValue = (mappedOptional.calendar ?? "").toString().trim();
    const calendarWasDefaulted = !calendarSourceValue;

    if (issues.length > 0) {
      validationErrors.push({
        rowIndex: index + 1,
        contractIdentifier,
        uploadId: upload.id,
        filename: upload.filename,
        errors: issues,
        warnings: optionalWarnings,
      });
      continue;
    }

    try {
      const payload = exportPamContract(
        normalized as Record<PamAttributeKey, string>,
        exportMode,
        contractIdentifier
      );
      const payloadWithOptional = {
        ...payload,
        ...normalizedOptional,
      };

      // Extract denormalized columns from the built payload for efficient aggregation
      const pwoCurrency = String(
        (payloadWithOptional as { currency?: unknown }).currency ?? normalized.currency ?? ""
      ).trim().toUpperCase();
      const pwoNP = (payloadWithOptional as { notionalPrincipal?: unknown }).notionalPrincipal;
      const derivedPrincipal = typeof pwoNP === "number" ? pwoNP : typeof pwoNP === "string" ? parseFloat(pwoNP) : NaN;

      contractsToPersist.push({
        id: crypto.randomUUID(),
        uploadId: upload.id,
        mappingId: mapping.id,
        contractType: "PAM",
        payload: payloadWithOptional as Record<string, unknown>,
        currency: pwoCurrency || null,
        notionalPrincipal: Number.isFinite(derivedPrincipal) ? derivedPrincipal : null,
      });

      contracts.push(payloadWithOptional);
      contractLineage.push(
        buildContractLineageRecord({
          contractIdentifier,
          rowIndex: index + 1,
          uploadId: upload.id,
          filename: upload.filename,
          row,
          attributeMappings: mapping.attributeMappings,
        })
      );
      cashflowContracts.push({
        contractIdentifier,
        contractType: normalized.contractType ?? "PAM",
        currency: normalized.currency ?? "",
        initialExchangeDate: normalized.initialExchangeDate ?? "",
        maturityDate: normalized.maturityDate ?? "",
        notionalPrincipal: normalized.notionalPrincipal ?? "",
        nominalInterestRate: normalized.nominalInterestRate ?? "",
        cycleOfInterestPayment: normalized.cycleOfInterestPayment ?? "P1Y",
      });

      if (cycleWasDefaulted) {
        defaultedRows.push({
          rowIndex: index + 1,
          contractIdentifier,
          uploadId: upload.id,
          filename: upload.filename,
          field: "cycleOfInterestPayment",
          defaultedTo: "P1Y",
          sourceValue: cycleSourceValue,
        });
      }

      if (calendarWasDefaulted) {
        defaultedRows.push({
          rowIndex: index + 1,
          contractIdentifier,
          uploadId: upload.id,
          filename: upload.filename,
          field: "calendar",
          defaultedTo: DEFAULT_CALENDAR,
          sourceValue: calendarSourceValue,
        });
      }
    } catch (err) {
      validationErrors.push({
        rowIndex: index + 1,
        contractIdentifier,
        uploadId: upload.id,
        filename: upload.filename,
        errors: [{
          field: "contractType",
          message: err instanceof Error ? err.message : "Unknown export error",
        }],
        warnings: optionalWarnings,
      });
    }
  }

  await createActusContracts(contractsToPersist);

  return {
    contracts,
    contractLineage,
    cashflowContracts,
    validationErrors,
    defaultedRows,
  };
}

function buildContractLineageRecord(params: {
  contractIdentifier: string;
  rowIndex: number;
  uploadId: string;
  filename: string;
  row: Record<string, string>;
  attributeMappings: Record<string, string>;
}): ContractLineageRecord {
  const fields: LineageField[] = pamRequiredAttributes.map((attribute) => {
    const mapped = params.attributeMappings[attribute.key] ?? "";
    const hasCsvColumn = mapped in params.row;

    if (!mapped) {
      return {
        actusField: attribute.key,
        csvColumn: "(unmapped)",
        sourceValue: "",
      };
    }

    if (hasCsvColumn) {
      return {
        actusField: attribute.key,
        csvColumn: mapped,
        sourceValue: String(params.row[mapped] ?? ""),
      };
    }

    return {
      actusField: attribute.key,
      csvColumn: "(constant/default)",
      sourceValue: mapped,
    };
  });

  return {
    contractIdentifier: params.contractIdentifier,
    rowIndex: params.rowIndex,
    uploadId: params.uploadId,
    filename: params.filename,
    fields,
  };
}
