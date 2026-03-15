/**
 * Export Mode Dispatcher
 * 
 * Routes export requests to the appropriate formatter based on mode:
 * - "simple": Human-readable format (existing behavior)
 * - "actus-native": ACTUS GitHub-compatible format (strict, production-ready)
 */

import { PamAttributeKey } from "./pam";
import { buildPamContract } from "./pam";
import { buildActusNativePamContract, ActusNativePamContract } from "./pam-native";

export type ExportMode = "simple" | "actus-native";

/**
 * Simple (human-friendly) export format
 * 
 * - Numbers as numbers
 * - Dates as YYYY-MM-DD
 * - Internal enum format (A_365, P1Y, etc.)
 * - Easier to read and debug
 */
export interface SimpleExportContract {
  contractIdentifier: string;
  contractType: string;
  contractRole: string;
  currency: string;
  initialExchangeDate: string;
  maturityDate: string;
  notionalPrincipal: number;
  nominalInterestRate: number;
  dayCountConvention: string;
  cycleOfInterestPayment: string;
}

/**
 * Export a PAM contract in the specified mode.
 * 
 * @param attributes - Normalized PAM attributes
 * @param mode - Export mode ("simple" | "actus-native")
 * @param contractId - Optional contract ID
 * @returns Exported contract in requested format
 * @throws Error if export fails or validation fails
 */
export function exportPamContract(
  attributes: Record<PamAttributeKey, string>,
  mode: ExportMode = "simple",
  contractId?: string
): SimpleExportContract | ActusNativePamContract {
  if (mode === "simple") {
    return exportPamSimple(attributes, contractId);
  }
  
  if (mode === "actus-native") {
    return exportPamActusNative(attributes, contractId);
  }
  
  throw new Error(
    `Unknown export mode: "${mode}". Valid modes: "simple", "actus-native"`
  );
}

/**
 * Export to simple (human-friendly) format.
 * 
 * This is the existing behavior, preserved for backward compatibility.
 * 
 * @param attributes - Normalized PAM attributes
 * @param contractId - Optional contract ID
 * @returns Simple contract format
 */
export function exportPamSimple(
  attributes: Record<PamAttributeKey, string>,
  contractId?: string
): SimpleExportContract {
  const payload = buildPamContract(attributes as Record<PamAttributeKey, string>);
  
  // Convert to simple export format
  return {
    contractIdentifier: payload.contractIdentifier,
    contractType: payload.contractType,
    contractRole: payload.contractRole,
    currency: payload.currency,
    initialExchangeDate: payload.initialExchangeDate,
    maturityDate: payload.maturityDate,
    notionalPrincipal: payload.notionalPrincipal,
    nominalInterestRate: payload.nominalInterestRate,
    dayCountConvention: payload.dayCountConvention,
    cycleOfInterestPayment: payload.cycleOfInterestPayment,
  };
}

/**
 * Export to ACTUS native format.
 * 
 * This format is compatible with ACTUS Service and ACTUS GitHub test suite.
 * Values are strictly validated and converted.
 * 
 * @param attributes - Normalized PAM attributes
 * @param contractId - Optional contract ID
 * @returns ACTUS native contract format
 * @throws Error if validation fails or enum conversion fails
 */
export function exportPamActusNative(
  attributes: Record<PamAttributeKey, string>,
  contractId?: string
): ActusNativePamContract {
  return buildActusNativePamContract(attributes as Record<PamAttributeKey, string>, contractId);
}

/**
 * Describe export modes for UI/API documentation.
 */
export const exportModeDescriptions: Record<ExportMode, string> = {
  simple:
    "Human-readable format with numbers as numbers and dates as YYYY-MM-DD. " +
    "Easier to read and debug. Uses internal enum formats (A_365, P1Y, etc.).",
  
  "actus-native":
    "ACTUS GitHub-compatible format. Strict enum validation and conversion. " +
    "Numeric fields emitted as JSON numbers. Dates as full ISO 8601 timestamps. " +
    "Compatible with ACTUS Service Community Edition simulation.",
};

/**
 * Get all available export modes.
 */
export function getExportModes(): ExportMode[] {
  return ["simple", "actus-native"];
}
