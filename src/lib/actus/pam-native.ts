/**
 * PAM Native Export Formatter
 * 
 * Converts normalized PAM contract data to ACTUS GitHub-compatible JSON format.
 * This formatter aligns with official ACTUS test suite structure and strictness.
 */

import { PamAttributeKey } from "./pam";
import {
  convertDayCountConvention,
  convertInterestPaymentCycle,
  validateContractRole,
  validateContractType,
} from "./enums";

/**
 * ACTUS Native PAM Contract JSON
 * 
 * This structure matches ACTUS GitHub test files and is compatible with
 * ACTUS Service Community Edition simulation.
 */
export interface ActusNativePamContract {
  // Mandatory fields in ACTUS
  contractID: string;
  contractType: string;
  contractRole: string;
  currency: string;
  
  // Dates as ISO 8601 full timestamps
  initialExchangeDate: string;
  maturityDate: string;
  
  // Numeric values as strings
  notionalPrincipal: string;
  nominalInterestRate: string;
  
  // ACTUS-native enums
  dayCountConvention: string;
  cycleOfInterestPayment: string;
  
  // Optional anchor date for cycles
  cycleAnchorDateOfInterestPayment?: string;
  
  // Metadata
  metadata?: {
    exportMode: "actus-native";
    exportedAt: string;
    source: "actus-onramp";
  };
}

/**
 * Format a date as ACTUS native ISO 8601 full timestamp.
 * 
 * ACTUS requires full ISO 8601 format with time component.
 * 
 * @param dateStr - ISO date (YYYY-MM-DD)
 * @returns Full timestamp (YYYY-MM-DDTHH:mm:ss)
 */
export function formatActusDate(dateStr: string): string {
  if (!dateStr) return "";
  
  // If already has time component, return as-is
  if (dateStr.includes("T")) {
    return dateStr;
  }
  
  // Append midnight UTC time
  return `${dateStr}T00:00:00`;
}

/**
 * Format a numeric value as string, preserving decimal precision.
 * 
 * ACTUS requires numeric values serialized as strings to avoid
 * floating-point precision issues in JSON.
 * 
 * @param value - Numeric value
 * @returns String representation
 */
export function formatActusNumber(value: string | number): string {
  if (typeof value === "string") {
    // Remove commas, percentage signs
    let cleaned = value.replace(/,/g, "").replace(/%/g, "").trim();
    
    // Validate it's actually numeric
    if (Number.isNaN(parseFloat(cleaned))) {
      throw new Error(`Invalid numeric value: "${value}"`);
    }
    
    return cleaned;
  }
  
  if (typeof value === "number") {
    return value.toString();
  }
  
  throw new Error(`Cannot format value: ${value}`);
}

/**
 * Build ACTUS native PAM contract JSON from normalized attributes.
 * 
 * Performs strict validation and enum conversion. All values are
 * converted to ACTUS native format.
 * 
 * @param attributes - Normalized PAM attributes
 * @param contractId - Contract ID (generated if not provided)
 * @returns ACTUS native contract JSON
 * @throws Error if validation fails
 */
export function buildActusNativePamContract(
  attributes: Record<PamAttributeKey, string>,
  contractId?: string
): ActusNativePamContract {
  // Validate and normalize required fields
  
  const contractType = validateContractType(attributes.contractType || "PAM");
  const contractRole = validateContractRole(attributes.contractRole);
  const currency = (attributes.currency || "").toUpperCase().trim();
  
  if (!currency || currency.length !== 3) {
    throw new Error(`Invalid currency: "${attributes.currency}". Must be 3-letter ISO code.`);
  }
  
  // Dates as full ISO 8601 timestamps
  const initialExchangeDate = formatActusDate(attributes.initialExchangeDate);
  const maturityDate = formatActusDate(attributes.maturityDate);
  
  if (!initialExchangeDate) {
    throw new Error("initialExchangeDate is required and must be valid");
  }
  
  if (!maturityDate) {
    throw new Error("maturityDate is required and must be valid");
  }
  
  // Numeric values as strings
  const notionalPrincipal = formatActusNumber(attributes.notionalPrincipal);
  const nominalInterestRate = formatActusNumber(attributes.nominalInterestRate);
  
  // Enum conversions
  const dayCountConvention = convertDayCountConvention(
    attributes.dayCountConvention || "A_365"
  );
  
  const cycleOfInterestPayment = convertInterestPaymentCycle(
    attributes.cycleOfInterestPayment || "P1Y"
  );
  
  // Generate contract ID if not provided
  const id = contractId || `PAM_${attributes.contractRole}_${Date.now()}`;
  
  // Build contract object
  const contract: ActusNativePamContract = {
    contractID: id,
    contractType,
    contractRole,
    currency,
    initialExchangeDate,
    maturityDate,
    notionalPrincipal,
    nominalInterestRate,
    dayCountConvention,
    cycleOfInterestPayment,
    
    // Cycle anchor date defaults to initial exchange date
    cycleAnchorDateOfInterestPayment: initialExchangeDate,
    
    // Metadata
    metadata: {
      exportMode: "actus-native",
      exportedAt: new Date().toISOString(),
      source: "actus-onramp",
    },
  };
  
  return contract;
}

/**
 * Validate that a contract JSON matches ACTUS native schema.
 * 
 * @param contract - Contract object to validate
 * @throws Error if validation fails
 */
export function validateActusNativePamContract(
  contract: unknown
): asserts contract is ActusNativePamContract {
  if (!contract || typeof contract !== "object") {
    throw new Error("Contract must be an object");
  }
  
  const obj = contract as Record<string, unknown>;
  
  // Check mandatory fields
  const mandatoryFields = [
    "contractID",
    "contractType",
    "contractRole",
    "currency",
    "initialExchangeDate",
    "maturityDate",
    "notionalPrincipal",
    "nominalInterestRate",
    "dayCountConvention",
    "cycleOfInterestPayment",
  ];
  
  for (const field of mandatoryFields) {
    if (!obj[field]) {
      throw new Error(`Missing mandatory field: ${field}`);
    }
  }
  
  // Validate field types
  if (typeof obj.contractID !== "string") {
    throw new Error("contractID must be a string");
  }
  
  if (typeof obj.contractType !== "string") {
    throw new Error("contractType must be a string");
  }
  
  if (typeof obj.contractRole !== "string") {
    throw new Error("contractRole must be a string");
  }
  
  if (typeof obj.currency !== "string" || obj.currency.length !== 3) {
    throw new Error("currency must be a 3-letter ISO code");
  }
  
  if (typeof obj.initialExchangeDate !== "string") {
    throw new Error("initialExchangeDate must be a string");
  }
  
  if (typeof obj.maturityDate !== "string") {
    throw new Error("maturityDate must be a string");
  }
  
  if (typeof obj.notionalPrincipal !== "string") {
    throw new Error("notionalPrincipal must be a string (numeric value serialized as string)");
  }
  
  if (typeof obj.nominalInterestRate !== "string") {
    throw new Error("nominalInterestRate must be a string (numeric value serialized as string)");
  }
}
