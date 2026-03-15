import { 
  PamAttributeKey, 
  pamRequiredAttributes, 
  validDayCountConventions,
  normalizeInterestCycle,
} from "./actus/pam";
import {
  PamOptionalAttributeKey,
  PAM_OPTIONAL_BUSINESS_DAY_CONVENTIONS,
  PAM_OPTIONAL_CONTRACT_PERFORMANCES,
  PAM_OPTIONAL_DATE_ATTRIBUTES,
  PAM_OPTIONAL_NUMERIC_ATTRIBUTES,
} from "./actus/optionalAttributes";
import {
  convertDayCountConvention,
  convertInterestPaymentCycle,
  validateContractRole,
  validateContractType,
} from "./actus/enums";

const roleAllowList = ["RPA", "RPL", "LRC", "LRA", "BOTH", "BUY", "SELL"];
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const isoTimestampRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

function isValidDate(value: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  return isoDateRegex.test(trimmed) || isoTimestampRegex.test(trimmed);
}

function parseDateToMillis(value: string): number | null {
  if (!isValidDate(value)) return null;
  const parsed = Date.parse(value.trim());
  return Number.isNaN(parsed) ? null : parsed;
}

function isValidTimestamp(value: string): boolean {
  if (!value) return false;
  return isoTimestampRegex.test(value.trim());
}

function cleanNumeric(value: string): string {
  if (!value) return value;
  return value.replace(/,/g, "").replace(/%/g, "").trim();
}

function isNumber(value: string): boolean {
  if (value === undefined || value === null) return false;
  const cleaned = cleanNumeric(value);
  return !Number.isNaN(Number(cleaned));
}

export type ValidationIssue = { field: PamAttributeKey | PamOptionalAttributeKey; message: string };

export function validatePam(attributes: Partial<Record<PamAttributeKey, string>>): ValidationIssue[] {
  const errors: ValidationIssue[] = [];

  // Check required fields (cycleOfInterestPayment can be optional)
  pamRequiredAttributes.forEach((attr) => {
    if (attr.key === "cycleOfInterestPayment") {
      // This can be optional
      return;
    }
    const value = attributes[attr.key];
    if (!value) {
      errors.push({ field: attr.key, message: `${attr.label} is required for PAM.` });
    }
  });

  if (attributes.contractType && attributes.contractType !== "PAM") {
    errors.push({ field: "contractType", message: "contractType must be PAM for this path." });
  }

  if (attributes.contractRole && !roleAllowList.includes(attributes.contractRole)) {
    errors.push({ field: "contractRole", message: "contractRole is not a recognized ACTUS role code." });
  }

  if (attributes.currency && attributes.currency.length !== 3) {
    errors.push({ field: "currency", message: "currency must be a 3-letter ISO code." });
  }

  if (attributes.initialExchangeDate && !isValidDate(attributes.initialExchangeDate)) {
    errors.push({
      field: "initialExchangeDate",
      message: "initialExchangeDate must be ISO 8601 (YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS).",
    });
  }

  if (attributes.maturityDate && !isValidDate(attributes.maturityDate)) {
    errors.push({
      field: "maturityDate",
      message: "maturityDate must be ISO 8601 (YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS).",
    });
  }

  if (attributes.notionalPrincipal) {
    const cleaned = cleanNumeric(attributes.notionalPrincipal);
    if (!isNumber(cleaned)) {
      errors.push({ field: "notionalPrincipal", message: "notionalPrincipal must be numeric." });
    }
  }

  if (attributes.initialExchangeDate && attributes.maturityDate) {
    const initialMs = parseDateToMillis(attributes.initialExchangeDate);
    const maturityMs = parseDateToMillis(attributes.maturityDate);
    if (initialMs !== null && maturityMs !== null && initialMs > maturityMs) {
      errors.push({
        field: "maturityDate",
        message: "maturityDate must be on or after initialExchangeDate.",
      });
    }
  }

  if (attributes.nominalInterestRate) {
    const cleaned = cleanNumeric(attributes.nominalInterestRate);
    if (!isNumber(cleaned)) {
      errors.push({ field: "nominalInterestRate", message: "nominalInterestRate must be numeric." });
    }
  }

  // Validate dayCountConvention: must be one of the valid codes
  if (attributes.dayCountConvention) {
    if (!validDayCountConventions.includes(attributes.dayCountConvention.toUpperCase())) {
      errors.push({ 
        field: "dayCountConvention", 
        message: `dayCountConvention must be one of: ${validDayCountConventions.join(", ")}. Valid codes answer "How do we count days for interest accrual?"` 
      });

    }
  }

  // Validate cycleOfInterestPayment: must be normalizable to ISO 8601 period
  if (attributes.cycleOfInterestPayment) {
    const normalized = normalizeInterestCycle(attributes.cycleOfInterestPayment);
    if (!normalized) {
      errors.push({ 
        field: "cycleOfInterestPayment", 
        message: `cycleOfInterestPayment could not be normalized. Valid formats: "Annual"/"P1Y", "Semi-annual"/"P6M", "Quarterly"/"P3M", etc.` 
      });
    }
  }

  return errors;
}

export function validatePamOptionalAttributes(
  attributes: Partial<Record<PamOptionalAttributeKey, string>>
): ValidationIssue[] {
  const warnings: ValidationIssue[] = [];

  Object.entries(attributes).forEach(([rawField, rawValue]) => {
    const value = (rawValue ?? "").toString().trim();
    if (!value) {
      return;
    }

    const field = rawField as PamOptionalAttributeKey;
    if (PAM_OPTIONAL_NUMERIC_ATTRIBUTES.has(field) && !isNumber(value)) {
      warnings.push({ field, message: `${field} should be numeric when provided.` });
    }

    if (PAM_OPTIONAL_DATE_ATTRIBUTES.has(field) && !isValidDate(value)) {
      warnings.push({ field, message: `${field} should be ISO 8601 when provided.` });
    }

    if (
      field === "businessDayConvention" &&
      !PAM_OPTIONAL_BUSINESS_DAY_CONVENTIONS.has(value.toUpperCase())
    ) {
      warnings.push({
        field,
        message:
          "businessDayConvention should be one of: NOS, SCF, SCMF, CSF, CSMF, SCP, SCMP, CSP, CSMP.",
      });
    }

    if (
      field === "contractPerformance" &&
      !PAM_OPTIONAL_CONTRACT_PERFORMANCES.has(value.toUpperCase())
    ) {
      warnings.push({
        field,
        message: "contractPerformance should be one of: PERFORMING, DELINQUENT, DEFAULT, MATURED.",
      });
    }
  });

  return warnings;
}

/**
 * Validate PAM attributes for ACTUS native export mode.
 * 
 * This is stricter than simple validation - it validates enum compatibility
 * and conversion. All values must be convertible to ACTUS native format.
 * 
 * @param attributes - Normalized PAM attributes
 * @returns Array of validation issues (empty if valid)
 */
export function validatePamForActusNative(
  attributes: Partial<Record<PamAttributeKey, string>>
): ValidationIssue[] {
  const errors: ValidationIssue[] = [];

  // First, run basic validation
  const basicErrors = validatePam(attributes);
  errors.push(...basicErrors);

  // If basic validation failed, return early
  if (basicErrors.length > 0) {
    return errors;
  }

  // Validate strict ACTUS enum conversions
  
  // Contract type must be convertible
  try {
    validateContractType(attributes.contractType || "PAM");
  } catch (err) {
    errors.push({
      field: "contractType",
      message: `Cannot convert to ACTUS native: ${err instanceof Error ? err.message : "Unknown error"}`,
    });
  }

  // Contract role must be convertible
  try {
    validateContractRole(attributes.contractRole!);
  } catch (err) {
    errors.push({
      field: "contractRole",
      message: `Cannot convert to ACTUS native: ${err instanceof Error ? err.message : "Unknown error"}`,
    });
  }

  // Day count convention must be convertible to ACTUS native format
  if (attributes.dayCountConvention) {
    try {
      convertDayCountConvention(attributes.dayCountConvention);
    } catch (err) {
      errors.push({
        field: "dayCountConvention",
        message: `Cannot convert to ACTUS native: ${err instanceof Error ? err.message : "Unknown error"}`,
      });
    }
  } else {
    // Default should also be valid
    try {
      convertDayCountConvention("A_365");
    } catch (err) {
      errors.push({
        field: "dayCountConvention",
        message: `Default A_365 cannot convert: ${err instanceof Error ? err.message : "Unknown error"}`,
      });
    }
  }

  // Interest payment cycle must be convertible to ACTUS native format
  if (attributes.cycleOfInterestPayment) {
    try {
      convertInterestPaymentCycle(attributes.cycleOfInterestPayment);
    } catch (err) {
      errors.push({
        field: "cycleOfInterestPayment",
        message: `Cannot convert to ACTUS native: ${err instanceof Error ? err.message : "Unknown error"}`,
      });
    }
  } else {
    // Default should also be valid
    try {
      convertInterestPaymentCycle("P1Y");
    } catch (err) {
      errors.push({
        field: "cycleOfInterestPayment",
        message: `Default P1Y cannot convert: ${err instanceof Error ? err.message : "Unknown error"}`,
      });
    }
  }

  if (attributes.initialExchangeDate && !isValidTimestamp(attributes.initialExchangeDate)) {
    errors.push({
      field: "initialExchangeDate",
      message: "initialExchangeDate must be ISO 8601 timestamp (YYYY-MM-DDTHH:MM:SS).",
    });
  }

  if (attributes.maturityDate && !isValidTimestamp(attributes.maturityDate)) {
    errors.push({
      field: "maturityDate",
      message: "maturityDate must be ISO 8601 timestamp (YYYY-MM-DDTHH:MM:SS).",
    });
  }

  if (attributes.nominalInterestRate) {
    const cleaned = cleanNumeric(attributes.nominalInterestRate);
    const rateValue = parseFloat(cleaned);
    if (!Number.isNaN(rateValue) && rateValue >= 1) {
      errors.push({
        field: "nominalInterestRate",
        message: "nominalInterestRate must be a decimal rate less than 1 (e.g., 0.06).",
      });
    }
  }

  return errors;
}
