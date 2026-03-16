import { NextRequest, NextResponse } from "next/server";

import { mapRowToPamAttributes, normalizeInterestCycle, normalizePamAttributes } from "@/lib/actus/pam";
import { mapOptionalPamAttributes, normalizeOptionalPamAttributes } from "@/lib/actus/optionalAttributes";
import { type ValidationIssue, validatePam, validatePamOptionalAttributes } from "@/lib/validation";
import { getMappingById, getUpload } from "@/lib/persistence";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { uploadId, mappingId, contractType } = body ?? {};

  if (!uploadId || !mappingId) {
    return NextResponse.json({ error: "uploadId and mappingId are required" }, { status: 400 });
  }

  if (contractType && contractType !== "PAM") {
    return NextResponse.json(
      { ok: false, errors: [{ field: "contractType", message: "Only PAM validation is implemented." }] },
      { status: 200 }
    );
  }

  const upload = await getUpload(uploadId);
  const mapping = await getMappingById(mappingId);

  if (!upload || !mapping) {
    return NextResponse.json({ error: "Upload or mapping not found" }, { status: 404 });
  }

  const sampleRow = upload.sampleRows[0];
  const mapped = mapRowToPamAttributes(sampleRow ?? {}, mapping.attributeMappings);
  const normalizedMapped = normalizePamAttributes(mapped);
  const mappedOptional = mapOptionalPamAttributes(sampleRow ?? {}, mapping.optionalMappings);
  const normalizedOptional = normalizeOptionalPamAttributes(mappedOptional);
  const errors = validatePam(normalizedMapped);
  const warnings = validatePamOptionalAttributes(normalizedOptional);

  const issueCounters = {
    maturityBeforeInitialDate: 0,
    missingCalendar: 0,
    invalidCycle: 0,
    defaultedCycle: 0,
    currencySettlementMismatch: 0,
  };

  const errorBreakdown = new Map<string, { field: ValidationIssue["field"]; message: string; count: number }>();
  let validContracts = 0;
  let invalidContracts = 0;

  const cycleSource = mapping.attributeMappings?.cycleOfInterestPayment;

  const parseMillis = (value: string): number | null => {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  };

  const invalidDateRows: number[] = [];
  const fxMismatchRows: number[] = [];
  const calendarDefaultRows: number[] = [];
  const invalidCycleRows: number[] = [];
  const defaultedCycleRows: number[] = [];

  upload.sampleRows.forEach((row, index) => {
    const rowIndex = index + 1;
    const mappedRow = mapRowToPamAttributes(row, mapping.attributeMappings);
    const mappedOptionalRow = mapOptionalPamAttributes(row, mapping.optionalMappings);
    const normalizedRow = normalizePamAttributes(mappedRow);
    const normalizedOptionalRow = normalizeOptionalPamAttributes(mappedOptionalRow);
    const rowErrors = validatePam(normalizedRow);

    if (rowErrors.length > 0) {
      invalidContracts += 1;
      rowErrors.forEach((err) => {
        const key = `${err.field}::${err.message}`;
        const current = errorBreakdown.get(key);
        if (current) {
          current.count += 1;
        } else {
          errorBreakdown.set(key, { field: err.field, message: err.message, count: 1 });
        }
      });
    } else {
      validContracts += 1;
    }

    const initialMs = parseMillis(normalizedRow.initialExchangeDate ?? "");
    const maturityMs = parseMillis(normalizedRow.maturityDate ?? "");
    if (initialMs !== null && maturityMs !== null && initialMs > maturityMs) {
      issueCounters.maturityBeforeInitialDate += 1;
      invalidDateRows.push(rowIndex);
    }

    const rowCurrency = (normalizedRow.currency ?? "").trim().toUpperCase();
    const rowSettlement = (normalizedOptionalRow.settlementCurrency ?? "").trim().toUpperCase();
    if (rowCurrency && rowSettlement && rowCurrency !== rowSettlement) {
      issueCounters.currencySettlementMismatch += 1;
      fxMismatchRows.push(rowIndex);
    }

    const rawCalendar = (mappedOptionalRow.calendar ?? "").toString().trim();
    if (!rawCalendar) {
      issueCounters.missingCalendar += 1;
      calendarDefaultRows.push(rowIndex);
    }

    const rawCycle = cycleSource ? String(row[cycleSource] ?? "").trim() : "";
    const normalizedCycle = normalizeInterestCycle(rawCycle);
    if (!normalizedCycle) {
      issueCounters.defaultedCycle += 1;
      defaultedCycleRows.push(rowIndex);
      if (rawCycle) {
        issueCounters.invalidCycle += 1;
        invalidCycleRows.push(rowIndex);
      }
    }
  });

  errors.splice(
    0,
    errors.length,
    ...Array.from(errorBreakdown.values())
      .sort((a, b) => b.count - a.count)
      .map((entry) => ({
        field: entry.field,
        message: `${entry.message} (rows affected: ${entry.count})`,
      }))
  );

  const normalizedCurrency = (normalizedMapped.currency ?? "").trim().toUpperCase();
  const normalizedSettlementCurrency = (normalizedOptional.settlementCurrency ?? "").trim().toUpperCase();
  if (normalizedCurrency && normalizedSettlementCurrency && normalizedCurrency !== normalizedSettlementCurrency) {
    warnings.push({
      field: "settlementCurrency",
      message:
        `currency (${normalizedCurrency}) and settlementCurrency (${normalizedSettlementCurrency}) differ. ` +
        "This is valid, but typically requires FX contract handling.",
    });
  }

  if (cycleSource) {
    const nonEmptyValues = upload.sampleRows
      .map((row) => String(row[cycleSource] ?? "").trim())
      .filter((value) => value.length > 0);
    const probeValues = nonEmptyValues.slice(0, 100);
    const numericLikeCount = probeValues.filter((value) => /^-?\d+(\.\d+)?$/.test(value)).length;
    const normalizableCount = probeValues.filter((value) => Boolean(normalizeInterestCycle(value))).length;

    if (probeValues.length > 0 && numericLikeCount / probeValues.length >= 0.8 && normalizableCount === 0) {
      warnings.push({
        field: "cycleOfInterestPayment",
        message:
          `Mapped column \"${cycleSource}\" appears numeric/rate-like and does not look like a payment cycle. ` +
          "Choose a cycle/frequency column (e.g., P1Y/P6M/P3M) or leave cycle unmapped to use default P1Y.",
      });
    }
  }

  if (defaultedCycleRows.length > 0) {
    const previewRows = defaultedCycleRows.slice(0, 20).join(", ");
    const moreCount = defaultedCycleRows.length - 20;
    warnings.push({
      field: "cycleOfInterestPayment",
      message:
        `cycleOfInterestPayment defaulted to P1Y for row(s): ${previewRows}` +
        (moreCount > 0 ? ` (+${moreCount} more)` : ""),
    });
  }

  if (invalidDateRows.length > 0) {
    const previewRows = invalidDateRows.slice(0, 20).join(", ");
    const moreCount = invalidDateRows.length - 20;
    warnings.push({
      field: "maturityDate",
      message:
        `initialExchangeDate is after maturityDate for row(s): ${previewRows}` +
        (moreCount > 0 ? ` (+${moreCount} more)` : ""),
    });
  }

  if (fxMismatchRows.length > 0) {
    const previewRows = fxMismatchRows.slice(0, 20).join(", ");
    const moreCount = fxMismatchRows.length - 20;
    warnings.push({
      field: "settlementCurrency",
      message:
        `currency != settlementCurrency for row(s): ${previewRows}` +
        (moreCount > 0 ? ` (+${moreCount} more)` : "") +
        ". These rows typically require FX contract logic.",
    });
  }

  if (calendarDefaultRows.length > 0) {
    const previewRows = calendarDefaultRows.slice(0, 20).join(", ");
    const moreCount = calendarDefaultRows.length - 20;
    warnings.push({
      field: "calendar",
      message:
        `calendar defaulted to TARGET for row(s): ${previewRows}` +
        (moreCount > 0 ? ` (+${moreCount} more)` : ""),
    });
  }

  if (invalidCycleRows.length > 0) {
    const previewRows = invalidCycleRows.slice(0, 20).join(", ");
    const moreCount = invalidCycleRows.length - 20;
    warnings.push({
      field: "cycleOfInterestPayment",
      message:
        `cycleOfInterestPayment contains non-normalizable values for row(s): ${previewRows}` +
        (moreCount > 0 ? ` (+${moreCount} more)` : ""),
    });
  }

  const qualityReport = {
    contractsProcessed: upload.sampleRows.length,
    validContracts,
    invalidContracts,
    issueCounts: {
      maturityBeforeInitialDate: issueCounters.maturityBeforeInitialDate,
      missingCalendar: issueCounters.missingCalendar,
      invalidCycle: issueCounters.invalidCycle,
      defaultedCycle: issueCounters.defaultedCycle,
      currencySettlementMismatch: issueCounters.currencySettlementMismatch,
    },
  };

  return NextResponse.json({
    ok: errors.length === 0,
    errors,
    warnings,
    qualityReport,
    mappedAttributes: {
      ...normalizedMapped,
      ...normalizedOptional,
    },
  });
}
