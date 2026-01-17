/**
 * ACTUS Native Enum Mappings
 * 
 * This module provides strict enum conversion between ACTUS OnRamp's internal
 * format and official ACTUS GitHub test suite format.
 * 
 * References:
 * - ACTUS GitHub: https://github.com/actusfrf/actus-core
 * - ACTUS Specification: https://www.actusfrf.org/
 */

/**
 * Day Count Convention Mapping
 * 
 * Maps internal day count conventions to ACTUS native format.
 * ACTUS uses compact notation without underscores.
 */
export const dayCountConventionMap: Record<string, string> = {
  // Internal format -> ACTUS native format
  "A_365": "A365",
  "A_360": "A360",
  "30E_360": "30E360",
  "30_360": "30/360",
  
  // Reverse mapping for validation
  "A365": "A365",
  "A360": "A360",
  "30E360": "30E360",
  "30/360": "30/360",
};

/**
 * Interest Payment Cycle Mapping
 * 
 * Maps ISO 8601 period codes to ACTUS cycle notation.
 * 
 * ACTUS uses PxMLy format where:
 * - x = period count
 * - M = market convention (L for last day, S for start day)
 * - y = period unit (L for months (used in PAM tests), D for days, W for weeks, Y for years)
 * 
 * Examples from ACTUS GitHub tests:
 * - P1ML0 = 1 month, last day
 * - P6ML0 = 6 months, last day
 * - P1YL0 = 1 year, last day
 */
export const interestPaymentCycleMap: Record<string, string> = {
  // Internal ISO 8601 -> ACTUS cycle notation
  "P1Y": "P1YL0",    // Annual
  "P6M": "P6ML0",    // Semi-annual
  "P3M": "P3ML0",    // Quarterly
  "P1M": "P1ML0",    // Monthly
  "P1W": "P1WL0",    // Weekly
  "P1D": "P1DL0",    // Daily
  
  // Reverse mappings for validation
  "P1YL0": "P1YL0",
  "P6ML0": "P6ML0",
  "P3ML0": "P3ML0",
  "P1ML0": "P1ML0",
  "P1WL0": "P1WL0",
  "P1DL0": "P1DL0",
};

/**
 * Contract Role Mapping
 * 
 * ACTUS contract roles are fixed codes.
 */
export const contractRoleMap: Record<string, string> = {
  "RPA": "RPA",         // Real Position Asset
  "RPL": "RPL",         // Real Position Liability
  "LRC": "LRC",         // Long Receiver Credit
  "LRA": "LRA",         // Long Receiver Asset
  "BOTH": "BOTH",       // Both
  "BUY": "BUY",         // Buy
  "SELL": "SELL",       // Sell
};

/**
 * Contract Type Mapping
 * 
 * Currently only PAM is supported.
 */
export const contractTypeMap: Record<string, string> = {
  "PAM": "PAM",         // Principal at Maturity
  "ANN": "ANN",         // Annuity
  "LAM": "LAM",         // Linear Amortizer
};

/**
 * Validate and convert day count convention to ACTUS native format.
 * 
 * @param internalFormat - Internal format (e.g., "A_365")
 * @returns ACTUS native format (e.g., "A365")
 * @throws Error if format is unknown
 */
export function convertDayCountConvention(internalFormat: string): string {
  const normalized = internalFormat.toUpperCase().trim();
  
  if (!dayCountConventionMap[normalized]) {
    throw new Error(
      `Unknown day count convention: "${internalFormat}". ` +
      `Valid formats: ${Object.keys(dayCountConventionMap)
        .filter(k => k.includes("_") || k === "30/360")
        .join(", ")}`
    );
  }
  
  return dayCountConventionMap[normalized];
}

/**
 * Validate and convert interest payment cycle to ACTUS native format.
 * 
 * @param internalFormat - Internal ISO 8601 format (e.g., "P1Y")
 * @returns ACTUS cycle notation (e.g., "P1YL0")
 * @throws Error if format is unknown
 */
export function convertInterestPaymentCycle(internalFormat: string): string {
  const normalized = internalFormat.toUpperCase().trim();
  
  if (!interestPaymentCycleMap[normalized]) {
    throw new Error(
      `Unknown interest payment cycle: "${internalFormat}". ` +
      `Valid formats: P1Y, P6M, P3M, P1M, P1W, P1D ` +
      `(or ACTUS format: ${Object.keys(interestPaymentCycleMap)
        .filter(k => k.includes("L"))
        .join(", ")})`
    );
  }
  
  return interestPaymentCycleMap[normalized];
}

/**
 * Validate contract role.
 * 
 * @param role - Role to validate
 * @throws Error if role is unknown
 */
export function validateContractRole(role: string): string {
  const normalized = role.toUpperCase().trim();
  
  if (!contractRoleMap[normalized]) {
    throw new Error(
      `Unknown contract role: "${role}". ` +
      `Valid roles: ${Object.keys(contractRoleMap).join(", ")}`
    );
  }
  
  return contractRoleMap[normalized];
}

/**
 * Validate contract type.
 * 
 * @param type - Type to validate
 * @throws Error if type is unknown or unsupported
 */
export function validateContractType(type: string): string {
  const normalized = type.toUpperCase().trim();
  
  if (!contractTypeMap[normalized]) {
    throw new Error(
      `Unknown contract type: "${type}". ` +
      `Valid types: ${Object.keys(contractTypeMap).join(", ")}`
    );
  }
  
  return contractTypeMap[normalized];
}

/**
 * Get list of valid ACTUS native day count conventions.
 */
export function getValidDayCountConventions(): string[] {
  return Object.values(dayCountConventionMap)
    .filter((v, i, arr) => arr.indexOf(v) === i); // deduplicate
}

/**
 * Get list of valid ACTUS native cycles.
 */
export function getValidInterestPaymentCycles(): string[] {
  return Object.values(interestPaymentCycleMap)
    .filter(v => v.includes("L")) // only ACTUS format
    .filter((v, i, arr) => arr.indexOf(v) === i); // deduplicate
}
