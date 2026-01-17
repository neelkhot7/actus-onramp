import { PamAttributeKey, pamRequiredAttributes } from "./actus/pam";

const roleAllowList = ["RPA", "RPL", "LRC", "LRA", "BOTH", "BUY", "SELL"];
const dayCountAllowList = ["ACT/360", "30E/360", "ACT/365", "30/360"];

function isIsoDate(value: string): boolean {
  if (!value) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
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

  pamRequiredAttributes.forEach((attr) => {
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

  if (attributes.initialExchangeDate && !isIsoDate(attributes.initialExchangeDate)) {
    errors.push({ field: "initialExchangeDate", message: "initialExchangeDate must be a valid date." });
  }

  if (attributes.maturityDate && !isIsoDate(attributes.maturityDate)) {
    errors.push({ field: "maturityDate", message: "maturityDate must be a valid date." });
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

  if (
    attributes.dayCountConvention &&
    !dayCountAllowList.includes(attributes.dayCountConvention.toUpperCase())
  ) {
    errors.push({ field: "dayCountConvention", message: "dayCountConvention should be a known ACTUS code." });
  }

  return errors;
}
