import { 
  PamAttributeKey, 
  pamRequiredAttributes, 
  validDayCountConventions,
  normalizeInterestCycle,
  normalizeInterestRate,
  normalizeDate,
} from "./actus/pam";

const roleAllowList = ["RPA", "RPL", "LRC", "LRA", "BOTH", "BUY", "SELL"];

function isValidDate(value: string): boolean {
  if (!value) return false;
  // Try to normalize and see if we get a valid ISO date
  const normalized = normalizeDate(value);
  return normalized.length > 0;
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

export type ValidationIssue = { field: PamAttributeKey; message: string };

export function validatePam(attributes: Partial<Record<PamAttributeKey, string>>): ValidationIssue[] {
  const errors: ValidationIssue[] = [];

  // Check required fields (excluding dayCountConvention which has a default)
  pamRequiredAttributes.forEach((attr) => {
    if (attr.key === "dayCountConvention" || attr.key === "cycleOfInterestPayment") {
      // These can be optional; dayCountConvention defaults to A_365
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
    errors.push({ field: "initialExchangeDate", message: "initialExchangeDate must be a valid date (e.g., 2025-01-01 or 01-01-25)." });
  }

  if (attributes.maturityDate && !isValidDate(attributes.maturityDate)) {
    errors.push({ field: "maturityDate", message: "maturityDate must be a valid date (e.g., 2028-01-01 or 01-01-28)." });
  }

  if (attributes.notionalPrincipal) {
    const cleaned = cleanNumeric(attributes.notionalPrincipal);
    if (!isNumber(cleaned)) {
      errors.push({ field: "notionalPrincipal", message: "notionalPrincipal must be numeric." });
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
