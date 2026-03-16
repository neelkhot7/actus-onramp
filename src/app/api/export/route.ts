import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  PamAttributeKey,
  mapRowToPamAttributes,
  normalizeDate,
  normalizeInterestCycle,
  normalizeInterestRate,
  normalizePamAttributes,
  pamRequiredAttributes,
} from "@/lib/actus/pam";
import {
  DEFAULT_CALENDAR,
  PAM_OPTIONAL_NUMERIC_ATTRIBUTES,
  mapOptionalPamAttributes,
  normalizeOptionalPamAttributes,
  PamOptionalAttributeKey,
} from "@/lib/actus/optionalAttributes";
import { ActusNativePamContract } from "@/lib/actus/pam-native";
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
const EXPORT_DOWNLOAD_DIR = join(tmpdir(), "actus-onramp-exports");

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { uploadId, mappingId, portfolioId, uploadIds, contractType, mode = "simple", simulate = false, lightweight = false } = body ?? {};
  const useLightweightResponse = Boolean(lightweight) && Boolean(portfolioId);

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

    // If the caller scoped this export to a specific set of upload IDs (i.e. the
    // current session's queue), respect that instead of pulling every historical
    // upload associated with the portfolio.
    const scopedUploads =
      Array.isArray(uploadIds) && uploadIds.length > 0
        ? uploads.filter((u) => (uploadIds as string[]).includes(u.id))
        : uploads;

    sourceUploads = scopedUploads.length;

    const uploadResults = await Promise.all(
      scopedUploads.map(async (upload) => {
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

        return exportMappedUpload(upload, mapping, exportMode, exportTimestamp, {
          includeContractLineage: !useLightweightResponse,
        });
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

    const result = await exportMappedUpload(upload, mapping, exportMode, exportTimestamp, {
      includeContractLineage: !useLightweightResponse,
    });
    contracts.push(...result.contracts);
    contractLineage.push(...result.contractLineage);
    cashflowContracts.push(...result.cashflowContracts);
    validationErrors.push(...result.validationErrors);
    defaultedRows.push(...result.defaultedRows);
  }

  const portfolioCashflowSummary = buildPortfolioCashflowSummary(cashflowContracts);
  const shouldSimulate = Boolean(simulate) && exportMode === "actus-native" && !useLightweightResponse;
  const simulation = shouldSimulate
    ? await runActusNativeSimulation(contracts)
    : null;

  if (useLightweightResponse) {
    const downloadToken = crypto.randomUUID();
    await persistExportDownloadPayload(
      downloadToken,
      buildPortfolioDownloadPayload({
        portfolioIdentifier,
        generatedBy: "actus-onramp",
        generatedAt,
        exportMode,
        contracts,
      })
    );

    return NextResponse.json({
      portfolioId: resolvedPortfolioId,
      portfolioIdentifier,
      generatedBy: "actus-onramp",
      generatedAt,
      sourceUploads,
      contractsGenerated: contracts.length,
      validationErrors,
      contracts: [],
      contractLineage: [],
      portfolioCashflowSummary,
      defaultedRows: [],
      defaultedRowsCount: defaultedRows.length,
      simulation: null,
      exportMode,
      lightweight: true,
      downloadUrl: `/api/export/download/${downloadToken}`,
      message:
        "Portfolio exported in lightweight mode. Download full JSON via download endpoint.",
    });
  }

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
    simulation,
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
  normalizedValue: string | number;
  transformation: string;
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

type ActusSimulationEvent = {
  type: string;
  time: string;
  payoff: number;
  currency: string;
  nominalValue: number;
  nominalRate: number;
  nominalAccrued: number;
};

type ActusSimulationStream = {
  contractID: string;
  status: string;
  message: string;
  events: ActusSimulationEvent[];
};

type ActusSimulationResult = {
  requested: boolean;
  endpoint: string;
  ok: boolean;
  succeeded: number;
  failed: number;
  results: ActusSimulationStream[];
  error?: string;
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
  exportTimestamp: number,
  options?: {
    includeContractLineage?: boolean;
  }
): Promise<{
  contracts: Record<string, unknown>[];
  contractLineage: ContractLineageRecord[];
  cashflowContracts: CashflowSummaryInput[];
  validationErrors: PortfolioValidationError[];
  defaultedRows: DefaultedValueRecord[];
}> {
  const includeContractLineage = options?.includeContractLineage ?? true;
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
      const optionalForExport =
        exportMode === "actus-native"
          ? coerceOptionalNumericAttributes(normalizedOptional)
          : normalizedOptional;
      const payloadWithOptional =
        exportMode === "actus-native"
          ? buildActusCeSafePayload(payload as ActusNativePamContract, optionalForExport)
          : {
              ...payload,
              ...optionalForExport,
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
      if (includeContractLineage) {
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
      }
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
        normalizedValue: "",
        transformation: "none",
      };
    }

    if (hasCsvColumn) {
      const rawValue = String(params.row[mapped] ?? "");
      const { normalizedValue, transformation } = computeLineageNormalization(attribute.key, rawValue);
      return {
        actusField: attribute.key,
        csvColumn: mapped,
        sourceValue: rawValue,
        normalizedValue,
        transformation,
      };
    }

    return {
      actusField: attribute.key,
      csvColumn: "(constant/default)",
      sourceValue: mapped,
      normalizedValue: mapped,
      transformation: "none",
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

function computeLineageNormalization(
  actusField: PamAttributeKey,
  rawValue: string
): { normalizedValue: string | number; transformation: string } {
  if (!rawValue) return { normalizedValue: "", transformation: "none" };

  if (actusField === "initialExchangeDate" || actusField === "maturityDate") {
    const normalized = normalizeDate(rawValue);
    const changed = normalized && normalized !== rawValue.trim();
    return {
      normalizedValue: normalized || rawValue,
      transformation: changed ? "date_format_normalization" : "none",
    };
  }

  if (actusField === "nominalInterestRate") {
    const hasPercent = rawValue.includes("%");
    const cleanedNum = parseFloat(rawValue.replace(/%/g, "").replace(/,/g, "").trim());
    const isPercentForm = hasPercent || (!Number.isNaN(cleanedNum) && cleanedNum >= 1);
    const normalized = normalizeInterestRate(rawValue);
    const normalizedNum = normalized ? parseFloat(normalized) : NaN;
    return {
      normalizedValue: !Number.isNaN(normalizedNum) ? normalizedNum : rawValue,
      transformation: isPercentForm && !Number.isNaN(normalizedNum) ? "percentage_to_decimal" : "none",
    };
  }

  if (actusField === "notionalPrincipal") {
    const cleaned = rawValue.replace(/,/g, "").trim();
    const num = parseFloat(cleaned);
    return {
      normalizedValue: !Number.isNaN(num) ? num : rawValue,
      transformation: cleaned !== rawValue.trim() ? "comma_normalization" : "none",
    };
  }

  if (actusField === "cycleOfInterestPayment") {
    const normalized = normalizeInterestCycle(rawValue);
    const changed = normalized && normalized !== rawValue.trim();
    return {
      normalizedValue: normalized || rawValue,
      transformation: changed ? "cycle_normalization" : "none",
    };
  }

  return { normalizedValue: rawValue, transformation: "none" };
}

function coerceOptionalNumericAttributes(
  attributes: Partial<Record<PamOptionalAttributeKey, string>>
): Partial<Record<PamOptionalAttributeKey, string | number>> {
  const result: Partial<Record<PamOptionalAttributeKey, string | number>> = {
    ...attributes,
  };

  for (const key of PAM_OPTIONAL_NUMERIC_ATTRIBUTES) {
    const raw = attributes[key];
    if (!raw) {
      continue;
    }

    const numeric = parseActusNumber(raw);
    if (numeric !== null) {
      result[key] = numeric;
    }
  }

  return result;
}

function parseActusNumber(value: string): number | null {
  const cleaned = value.replace(/,/g, "").replace(/%/g, "").trim();
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildActusCeSafePayload(
  payload: ActusNativePamContract,
  optional: Partial<Record<PamOptionalAttributeKey, string | number>>
): Record<string, unknown> {
  const ACTUS_NATIVE_OPTIONAL_PAM_KEYS: PamOptionalAttributeKey[] = [
    "statusDate",
    "lifeCap",
    "lifeFloor",
    "periodCap",
    "periodFloor",
    "rateSpread",
    "rateMultiplier",
    "accruedInterest",
    "marketObjectCode",
    "calendar",
    "businessDayConvention",
    "contractPerformance",
    "counterpartyIdentifier",
    "creatorIdentifier",
    "seniority",
    "cycleAnchorDateOfFee",
    "cycleOfFee",
    "feeBasis",
    "feeRate",
    "feeAccrued",
    "capitalizationEndDate",
    "cyclePointOfInterestPayment",
    "contractDealDate",
    "premiumDiscountAtIED",
    "purchaseDate",
    "priceAtPurchaseDate",
    "terminationDate",
    "priceAtTerminationDate",
    "creditLineAmount",
    "optionExerciseEndDate",
    "cycleAnchorDateOfOptionality",
    "cycleOfOptionality",
    "penaltyType",
    "penaltyRate",
    "prepaymentEffect",
    "cycleAnchorDateOfRateReset",
    "cycleOfRateReset",
    "marketObjectCodeOfRateReset",
    "cyclePointOfRateReset",
    "fixingPeriod",
    "nextResetRate",
    "settlementCurrency",
  ];

  const cePayload: Record<string, unknown> = {
    contractID: payload.contractID,
    contractType: payload.contractType,
    contractRole: payload.contractRole,
    currency: payload.currency,
    initialExchangeDate: payload.initialExchangeDate,
    maturityDate: payload.maturityDate,
    notionalPrincipal: payload.notionalPrincipal,
    nominalInterestRate: payload.nominalInterestRate,
    dayCountConvention: payload.dayCountConvention,
    cycleOfInterestPayment: payload.cycleOfInterestPayment,
    cycleAnchorDateOfInterestPayment: payload.cycleAnchorDateOfInterestPayment,
  };

  for (const key of ACTUS_NATIVE_OPTIONAL_PAM_KEYS) {
    const value = optional[key];
    if (value === undefined || value === null) {
      continue;
    }

    if (typeof value === "string" && value.trim() === "") {
      continue;
    }

    cePayload[key] = value;
  }

  // ACTUS RF20 batch simulation expects statusDate to be present for reliable attribute conversion.
  const statusDate = optional.statusDate;
  if (typeof statusDate === "string" && statusDate.trim()) {
    cePayload.statusDate = statusDate;
  } else if (typeof payload.initialExchangeDate === "string" && payload.initialExchangeDate.trim()) {
    cePayload.statusDate = payload.initialExchangeDate;
  }

  // Guard: cycleAnchorDateOfRateReset must not be in the past relative to statusDate.
  // The ACTUS RF20 engine throws NoSuchElementException when it cannot find a future
  // reset date from a stale anchor (Optional.get() on empty).
  // Fix: advance the anchor to the next cycle occurrence >= statusDate, or strip it if
  // no cycle is available.
  const effectiveStatusDate = cePayload.statusDate as string | undefined;
  const anchorStr = cePayload.cycleAnchorDateOfRateReset as string | undefined;
  if (anchorStr && effectiveStatusDate && anchorStr < effectiveStatusDate) {
    const cycleStr = cePayload.cycleOfRateReset as string | undefined;
    const advanced = advancePastRateResetAnchor(anchorStr, effectiveStatusDate, cycleStr);
    if (advanced) {
      cePayload.cycleAnchorDateOfRateReset = advanced;
    } else {
      delete cePayload.cycleAnchorDateOfRateReset;
    }
  }

  // Fix 1: contractPerformance "DFLT" without the required default-event attributes
  // (terminationDate / settlementAmount) causes the RF20 engine to fail.
  // Coerce to "PF" (performing) when those fields are absent.
  const perf = cePayload.contractPerformance as string | undefined;
  if (perf === "DFLT" && !cePayload.terminationDate) {
    cePayload.contractPerformance = "PF";
  }

  // Fix 2: Rate reset group requires cycleOfRateReset to be present.
  // Without it the engine cannot compute future reset dates and throws.
  // If cycleOfRateReset is absent, strip the entire floating-rate group so the
  // contract is treated as fixed-rate (nominalInterestRate is already set).
  if (!cePayload.cycleOfRateReset) {
    for (const k of [
      "cycleAnchorDateOfRateReset", "rateSpread", "rateMultiplier",
      "lifeCap", "lifeFloor", "periodCap", "periodFloor",
      "nextResetRate", "marketObjectCodeOfRateReset",
      "cyclePointOfRateReset", "fixingPeriod",
    ] as const) {
      delete cePayload[k];
    }
  }

  // Fix 3: cycleOfOptionality without a complete optionality setup causes RF20 failures.
  // For standard PAM contracts (no prepayment cycle or purchase/termination pricing),
  // strip the optionality cycle fields; penaltyRate and prepaymentEffect are fine alone.
  if (cePayload.cycleOfOptionality && !cePayload.purchaseDate && !cePayload.priceAtPurchaseDate) {
    delete cePayload.cycleOfOptionality;
    delete cePayload.cycleAnchorDateOfOptionality;
    delete cePayload.optionExerciseEndDate;
  }

  // Fix 4: feeBasis must be a recognised ACTUS RF20 enum value ("A" or "N").
  // Strip unrecognised values to avoid HttpMessageNotReadableException.
  const fb = cePayload.feeBasis as string | undefined;
  if (fb !== undefined && fb !== "A" && fb !== "N") {
    delete cePayload.feeBasis;
    delete cePayload.feeRate;
    delete cePayload.feeAccrued;
    delete cePayload.cycleOfFee;
    delete cePayload.cycleAnchorDateOfFee;
  }

  return cePayload;
}

/**
 * Advances a rate-reset anchor date to the next ISO 8601 cycle occurrence that is
 * >= the given statusDate.  Supports P{n}M and P{n}Y cycles.
 * Returns null if the cycle cannot be parsed (caller should strip the anchor).
 */
function advancePastRateResetAnchor(
  anchorIso: string,
  statusIso: string,
  cycleStr: string | undefined
): string | null {
  if (!cycleStr) return null;

  // Parse ISO partial durations: P1M, P3M, P6M, P1Y, P2Y …
  const monthMatch = cycleStr.match(/^P(\d+)M/i);
  const yearMatch = cycleStr.match(/^P(\d+)Y/i);
  const monthsPerStep = monthMatch ? parseInt(monthMatch[1], 10) : yearMatch ? parseInt(yearMatch[1], 10) * 12 : 0;
  if (monthsPerStep <= 0) return null;

  const anchor = new Date(anchorIso);
  const status = new Date(statusIso);
  if (isNaN(anchor.getTime()) || isNaN(status.getTime())) return null;

  // Step forward in cycle increments until anchor >= status
  let candidate = new Date(anchor);
  let iterations = 0;
  while (candidate < status && iterations < 6000) {
    candidate = new Date(candidate);
    candidate.setMonth(candidate.getMonth() + monthsPerStep);
    iterations++;
  }

  if (candidate < status) return null; // safety: shouldn't happen
  // Format back to ACTUS timestamp "YYYY-MM-DDTHH:MM:SS"
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${candidate.getFullYear()}-${pad(candidate.getMonth() + 1)}-${pad(candidate.getDate())}T00:00:00`;
}

async function runActusNativeSimulation(
  contracts: Record<string, unknown>[]
): Promise<ActusSimulationResult> {
  const baseUrl =
    process.env.ACTUS_RF20_BASE_URL ??
    "https://actus-onramp-server-rf20-production.up.railway.app";
  const endpoint = `${baseUrl.replace(/\/$/, "")}/eventsBatch`;

  if (contracts.length === 0) {
    return {
      requested: true,
      endpoint,
      ok: true,
      succeeded: 0,
      failed: 0,
      results: [],
    };
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contracts,
        riskFactors: [],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      return {
        requested: true,
        endpoint,
        ok: false,
        succeeded: 0,
        failed: contracts.length,
        results: [],
        error: `ACTUS simulation failed (${response.status}): ${body.slice(0, 240)}`,
      };
    }

    const parsed = (await response.json()) as unknown;
    const results = Array.isArray(parsed)
      ? parsed.filter(isActusSimulationStream)
      : [];

    const succeeded = results.filter((entry) => entry.status === "Success").length;
    const failed = Math.max(results.length - succeeded, 0);

    return {
      requested: true,
      endpoint,
      ok: failed === 0,
      succeeded,
      failed,
      results,
      ...(results.length === 0
        ? { error: "ACTUS simulation response did not include result streams." }
        : {}),
    };
  } catch (error) {
    return {
      requested: true,
      endpoint,
      ok: false,
      succeeded: 0,
      failed: contracts.length,
      results: [],
      error: error instanceof Error ? error.message : "Unknown simulation error",
    };
  }
}

function isActusSimulationStream(value: unknown): value is ActusSimulationStream {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.contractID === "string" &&
    typeof candidate.status === "string" &&
    typeof candidate.message === "string" &&
    Array.isArray(candidate.events)
  );
}

async function persistExportDownloadPayload(
  token: string,
  payload: Record<string, unknown>
): Promise<void> {
  await mkdir(EXPORT_DOWNLOAD_DIR, { recursive: true });
  const filePath = join(EXPORT_DOWNLOAD_DIR, `${token}.json`);
  await writeFile(filePath, JSON.stringify(payload), "utf8");
}

function buildPortfolioDownloadPayload(params: {
  portfolioIdentifier: string;
  generatedBy: string;
  generatedAt: string;
  exportMode: ExportMode;
  contracts: Record<string, unknown>[];
}): Record<string, unknown> {
  return {
    portfolioIdentifier: params.portfolioIdentifier,
    generatedBy: params.generatedBy,
    generatedAt: params.generatedAt,
    exportMode: params.exportMode,
    contracts: params.contracts,
  };
}
